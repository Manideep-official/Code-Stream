import pytest
from django.contrib.auth import get_user_model

User = get_user_model()


@pytest.mark.django_db
class TestUserModel:
    def test_create_user(self):
        user = User.objects.create_user(
            email='student@test.com',
            password='TestPassword123!',
            role=User.Role.STUDENT
        )
        assert user.email == 'student@test.com'
        assert user.is_student
        assert not user.is_instructor
        assert not user.is_staff
        assert not user.has_active_subscription()

    def test_create_instructor(self):
        instructor = User.objects.create_user(
            email='instructor@test.com',
            password='TestPassword123!',
            role=User.Role.INSTRUCTOR
        )
        assert instructor.is_instructor
        assert not instructor.is_student

    def test_create_superuser(self):
        admin = User.objects.create_superuser(
            email='admin@test.com',
            password='AdminPassword123!'
        )
        assert admin.is_superuser
        assert admin.is_staff
        assert admin.role == User.Role.ADMIN


@pytest.mark.django_db
class TestEmailOtpFlows:
    def setup_method(self):
        from django.core.cache import cache
        cache.clear()

    def test_signup_requires_pre_registration_email_otp(self, client, monkeypatch):
        captured = {}

        def fake_send_otp(email, purpose, otp, ttl_seconds):
            captured['email'] = email
            captured['purpose'] = purpose
            captured['otp'] = otp
            captured['ttl'] = ttl_seconds
            return True

        monkeypatch.setattr('users.views.send_otp_email', fake_send_otp)

        # Registering without OTP verification token fails
        unverified_res = client.post(
            '/api/v1/auth/register/',
            {
                'email': 'newlearner@test.com',
                'first_name': 'New',
                'last_name': 'Learner',
                'phone': '+919876543210',
                'password': 'StrongPassword123!',
                'password_confirm': 'StrongPassword123!',
            },
            content_type='application/json',
        )
        assert unverified_res.status_code == 400
        assert not User.objects.filter(email='newlearner@test.com').exists()

        # Request signup OTP before creating account
        send_res = client.post(
            '/api/v1/auth/otp/send/',
            {'email': 'newlearner@test.com', 'purpose': 'signup_verify'},
            content_type='application/json',
        )
        assert send_res.status_code == 200
        assert captured['purpose'] == 'signup_verify'
        assert len(captured['otp']) == 6 and captured['otp'].isdigit()

        # Verify OTP to obtain single-use email_verification_token
        verify_res = client.post(
            '/api/v1/auth/otp/verify/',
            {'email': 'newlearner@test.com', 'purpose': 'signup_verify', 'otp': captured['otp']},
            content_type='application/json',
        )
        assert verify_res.status_code == 200
        token = verify_res.json()['data']['email_verification_token']
        assert token

        # Token cannot be used for a different email
        mismatch_res = client.post(
            '/api/v1/auth/register/',
            {
                'email': 'other@test.com',
                'first_name': 'Other',
                'last_name': 'User',
                'phone': '+919876543211',
                'password': 'StrongPassword123!',
                'password_confirm': 'StrongPassword123!',
                'email_verification_token': token,
            },
            content_type='application/json',
        )
        assert mismatch_res.status_code == 400

        # Valid registration succeeds with email already verified
        reg_res = client.post(
            '/api/v1/auth/register/',
            {
                'email': 'newlearner@test.com',
                'first_name': 'New',
                'last_name': 'Learner',
                'phone': '+919876543210',
                'password': 'StrongPassword123!',
                'password_confirm': 'StrongPassword123!',
                'email_verification_token': token,
            },
            content_type='application/json',
        )
        assert reg_res.status_code == 201
        assert reg_res.json()['data']['user']['is_email_verified'] is True

        # Sending signup_verify OTP for already-registered email is rejected
        dup_res = client.post(
            '/api/v1/auth/otp/send/',
            {'email': 'newlearner@test.com', 'purpose': 'signup_verify'},
            content_type='application/json',
        )
        assert dup_res.status_code == 400
        assert dup_res.json()['error']['code'] == 'email_exists'

    def test_otp_send_checks_account_for_login_and_cooldown_rate_limited(self, client, monkeypatch):
        sent = []

        def fake_send(email, purpose, otp, ttl_seconds):
            sent.append((email, purpose))
            return True

        monkeypatch.setattr('users.views.send_otp_email', fake_send)
        User.objects.create_user(
            email='otpuser@test.com',
            password='TestPassword123!',
            role=User.Role.STUDENT,
        )

        # Unknown email for login_otp is strictly rejected with 404 and sends no OTP
        unknown_login_res = client.post(
            '/api/v1/auth/otp/send/',
            {'email': 'nobody@test.com', 'purpose': 'login_otp'},
            content_type='application/json',
        )
        assert unknown_login_res.status_code == 404
        assert unknown_login_res.json()['error']['code'] == 'account_not_found'
        assert sent == []

        # Password reset remains generic 200 (enumeration-safe)
        unknown_reset_res = client.post(
            '/api/v1/auth/otp/send/',
            {'email': 'nobody@test.com', 'purpose': 'password_reset'},
            content_type='application/json',
        )
        assert unknown_reset_res.status_code == 200
        assert sent == []

        # Existing email sends OTP and activates 60s cooldown
        first_res = client.post(
            '/api/v1/auth/otp/send/',
            {'email': 'otpuser@test.com', 'purpose': 'login_otp'},
            content_type='application/json',
        )
        assert first_res.status_code == 200
        assert first_res.json()['data']['cooldown_seconds'] == 60
        assert sent == [('otpuser@test.com', 'login_otp')]

        # Immediate resend is blocked with 429
        second_res = client.post(
            '/api/v1/auth/otp/send/',
            {'email': 'otpuser@test.com', 'purpose': 'login_otp'},
            content_type='application/json',
        )
        assert second_res.status_code == 429
        assert second_res.json()['error']['code'] == 'rate_limited'

    def test_verify_email_otp_single_use_and_replay_rejected(self, client):
        from users.otp import issue_otp

        user = User.objects.create_user(
            email='verify@test.com',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            is_email_verified=False,
        )
        otp, _ = issue_otp(user.email, 'verify_email')

        res = client.post(
            '/api/v1/auth/otp/verify/',
            {'email': user.email, 'purpose': 'verify_email', 'otp': otp},
            content_type='application/json',
        )
        assert res.status_code == 200
        assert res.json()['data']['verified'] is True
        user.refresh_from_db()
        assert user.is_email_verified is True

        # Replay of same code fails (single-use)
        replay = client.post(
            '/api/v1/auth/otp/verify/',
            {'email': user.email, 'purpose': 'verify_email', 'otp': otp},
            content_type='application/json',
        )
        assert replay.status_code == 400
        assert replay.json()['error']['code'] == 'expired'

    def test_otp_lockout_after_five_wrong_attempts(self, client):
        from users.otp import issue_otp

        user = User.objects.create_user(
            email='lockout@test.com',
            password='TestPassword123!',
            role=User.Role.STUDENT,
        )
        otp, _ = issue_otp(user.email, 'verify_email')
        wrong_otp = '000000' if otp != '000000' else '999999'

        for attempt in range(4):
            res = client.post(
                '/api/v1/auth/otp/verify/',
                {'email': user.email, 'purpose': 'verify_email', 'otp': wrong_otp},
                content_type='application/json',
            )
            assert res.status_code == 400
            assert res.json()['error']['code'] == 'invalid'
            assert res.json()['error']['remaining_attempts'] == 4 - attempt

        fifth = client.post(
            '/api/v1/auth/otp/verify/',
            {'email': user.email, 'purpose': 'verify_email', 'otp': wrong_otp},
            content_type='application/json',
        )
        assert fifth.status_code == 400
        assert fifth.json()['error']['code'] == 'max_attempts'

        # Correct OTP no longer works after lockout
        after = client.post(
            '/api/v1/auth/otp/verify/',
            {'email': user.email, 'purpose': 'verify_email', 'otp': otp},
            content_type='application/json',
        )
        assert after.status_code == 400
        assert after.json()['error']['code'] == 'expired'

    def test_password_reset_otp_issues_reset_token_and_resets_password(self, client):
        from users.otp import issue_otp

        user = User.objects.create_user(
            email='reset@test.com',
            password='OldPassword123!',
            role=User.Role.STUDENT,
        )
        otp, _ = issue_otp(user.email, 'password_reset')

        verify_res = client.post(
            '/api/v1/auth/otp/verify/',
            {'email': user.email, 'purpose': 'password_reset', 'otp': otp},
            content_type='application/json',
        )
        assert verify_res.status_code == 200
        reset_token = verify_res.json()['data']['reset_token']
        assert reset_token

        confirm_res = client.post(
            '/api/v1/auth/confirm_password_reset/',
            {
                'token': reset_token,
                'new_password': 'NewStrongPassword123!',
                'new_password_confirm': 'NewStrongPassword123!',
            },
            content_type='application/json',
        )
        assert confirm_res.status_code == 200
        user.refresh_from_db()
        assert user.check_password('NewStrongPassword123!')

    def test_login_otp_returns_jwt_and_marks_email_verified(self, client):
        from users.otp import issue_otp

        user = User.objects.create_user(
            email='loginotp@test.com',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            is_email_verified=False,
        )
        otp, _ = issue_otp(user.email, 'login_otp')

        res = client.post(
            '/api/v1/auth/otp/verify/',
            {'email': user.email, 'purpose': 'login_otp', 'otp': otp},
            content_type='application/json',
        )
        assert res.status_code == 200
        data = res.json()['data']
        assert data['access']
        assert data['refresh']
        assert data['user']['email'] == user.email
        user.refresh_from_db()
        assert user.is_email_verified is True

    def test_otp_email_sends_simple_plain_text_only(self, mailoutbox):
        from users.otp import send_otp_email

        ok = send_otp_email('student@test.com', 'login_otp', '793101', 300)
        assert ok is True
        assert len(mailoutbox) == 1
        msg = mailoutbox[0]
        assert len(msg.attachments) == 0
        assert not getattr(msg, 'alternatives', None)
        assert '793101' in msg.body
        assert 'http' not in msg.body
        assert 'copy-otp' not in msg.body

    def test_firebase_google_login_creates_verified_user_and_returns_jwt(self, client, monkeypatch):
        monkeypatch.setattr(
            'users.firebase_auth.verify_firebase_id_token',
            lambda _tok: {
                'email': 'googlelearner@test.com',
                'email_verified': True,
                'name': 'Priya Sharma',
            },
        )

        res = client.post(
            '/api/v1/auth/social/firebase/',
            {'id_token': 'x' * 40},
            content_type='application/json',
        )
        assert res.status_code == 200
        data = res.json()['data']
        assert data['access']
        assert data['refresh']
        assert data['user']['email'] == 'googlelearner@test.com'
        assert data['user']['first_name'] == 'Priya'
        assert data['user']['last_name'] == 'Sharma'
        assert data['user']['is_email_verified'] is True

    def test_firebase_google_login_returns_503_when_unconfigured(self, client, monkeypatch):
        def raise_unconfigured(_tok):
            raise RuntimeError('Firebase Authentication is not configured on the server.')

        monkeypatch.setattr('users.firebase_auth.verify_firebase_id_token', raise_unconfigured)

        res = client.post(
            '/api/v1/auth/social/firebase/',
            {'id_token': 'x' * 40},
            content_type='application/json',
        )
        assert res.status_code == 503
        assert res.json()['error']['code'] == 'firebase_not_configured'

    def test_firebase_password_provider_allows_otp_verified_user_and_blocks_unverified(self, client, monkeypatch):
        User.objects.create_user(
            email='otpverified@test.com',
            password='StrongPassword123!',
            role=User.Role.STUDENT,
            is_email_verified=True,
        )

        # Existing OTP-verified Django user can sign in with Firebase password token even if email_verified=False
        monkeypatch.setattr(
            'users.firebase_auth.verify_firebase_id_token',
            lambda _tok: {
                'email': 'otpverified@test.com',
                'email_verified': False,
                'firebase': {'sign_in_provider': 'password'},
            },
        )
        ok_res = client.post(
            '/api/v1/auth/social/firebase/',
            {'id_token': 'y' * 40},
            content_type='application/json',
        )
        assert ok_res.status_code == 200
        assert ok_res.json()['data']['access']

        # Unknown unverified Firebase password user is rejected
        monkeypatch.setattr(
            'users.firebase_auth.verify_firebase_id_token',
            lambda _tok: {
                'email': 'unverified@test.com',
                'email_verified': False,
                'firebase': {'sign_in_provider': 'password'},
            },
        )
        blocked_res = client.post(
            '/api/v1/auth/social/firebase/',
            {'id_token': 'z' * 40},
            content_type='application/json',
        )
        assert blocked_res.status_code == 400
        assert blocked_res.json()['error']['code'] == 'email_not_verified'

    def test_refresh_token_for_deleted_user_returns_401(self, client):
        from rest_framework_simplejwt.tokens import RefreshToken

        user = User.objects.create_user(
            email='deletedsoon@test.com',
            password='StrongPassword123!',
            role=User.Role.STUDENT,
        )
        refresh = str(RefreshToken.for_user(user))
        user.delete()

        res = client.post(
            '/api/v1/auth/token/refresh/',
            {'refresh': refresh},
            content_type='application/json',
        )
        assert res.status_code == 401
        assert res.json()['error']['code'] == 'token_not_valid'

    def test_otp_send_returns_503_and_clears_cooldown_when_smtp_fails(self, client, monkeypatch):
        monkeypatch.setattr('users.views.send_otp_email', lambda *args, **kwargs: False)

        first = client.post(
            '/api/v1/auth/otp/send/',
            {'email': 'retry@test.com', 'purpose': 'signup_verify'},
            content_type='application/json',
        )
        assert first.status_code == 503
        assert first.json()['error']['code'] == 'email_send_failed'

        # Cooldown was cleared so immediate retry is not blocked with 429
        second = client.post(
            '/api/v1/auth/otp/send/',
            {'email': 'retry@test.com', 'purpose': 'signup_verify'},
            content_type='application/json',
        )
        assert second.status_code == 503
