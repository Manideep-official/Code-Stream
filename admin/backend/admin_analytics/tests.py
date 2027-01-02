from datetime import timedelta
import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient

from courses.models import Course, CourseEnrollment, Lesson, Module, UserProgress
from subscriptions.models import Subscription, SubscriptionPlan

User = get_user_model()
OWNER_EMAIL = 'kallamadhu10@gmail.com'


@pytest.mark.django_db
class TestPrivateAdminAnalytics:
    def setup_method(self):
        cache.clear()
        self.client = APIClient()

    def _authenticate_owner(self, monkeypatch):
        captured = {}

        def fake_send(email, otp, ttl_seconds):
            captured['email'] = email
            captured['otp'] = otp
            return True

        monkeypatch.setattr('admin_analytics.views.send_admin_otp_email', fake_send)
        req_res = self.client.post(
            '/api/v1/private-analytics/auth/request-otp/',
            {'email': OWNER_EMAIL},
            format='json',
        )
        assert req_res.status_code == 200
        verify_res = self.client.post(
            '/api/v1/private-analytics/auth/verify-otp/',
            {'email': OWNER_EMAIL, 'otp': captured['otp']},
            format='json',
        )
        assert verify_res.status_code == 200
        return verify_res.json()['data']['session_token'], captured['otp']

    def test_blocks_unauthenticated_and_regular_admin_jwt(self):
        assert self.client.get('/api/v1/private-analytics/overview/').status_code in (401, 403)
        assert self.client.get('/api/v1/private-analytics/members/').status_code in (401, 403)

        # Even a regular superuser JWT cannot access the private 2FA analytics endpoint
        admin_user = User.objects.create_superuser(email='otheradmin@test.com', password='AdminPassword123!')
        self.client.force_authenticate(user=admin_user)
        assert self.client.get('/api/v1/private-analytics/overview/').status_code in (401, 403)

    def test_rejects_any_email_other_than_kallamadhu10(self, monkeypatch):
        monkeypatch.setattr('admin_analytics.views.send_admin_otp_email', lambda *a, **k: True)

        res = self.client.post(
            '/api/v1/private-analytics/auth/request-otp/',
            {'email': 'intruder@gmail.com'},
            format='json',
        )
        assert res.status_code == 403
        assert res.json()['error']['code'] == 'forbidden'

        res2 = self.client.post(
            '/api/v1/private-analytics/auth/verify-otp/',
            {'email': 'intruder@gmail.com', 'otp': '123456'},
            format='json',
        )
        assert res2.status_code == 403

    def test_2fa_lockout_after_five_wrong_attempts_and_cooldown(self, monkeypatch):
        captured = {}
        monkeypatch.setattr(
            'admin_analytics.views.send_admin_otp_email',
            lambda email, otp, ttl: (captured.update({'otp': otp}) or True),
        )

        first = self.client.post(
            '/api/v1/private-analytics/auth/request-otp/',
            {'email': OWNER_EMAIL},
            format='json',
        )
        assert first.status_code == 200
        # Immediate second request hits cooldown
        second = self.client.post(
            '/api/v1/private-analytics/auth/request-otp/',
            {'email': OWNER_EMAIL},
            format='json',
        )
        assert second.status_code == 429

        wrong = '000000' if captured['otp'] != '000000' else '999999'
        for _ in range(4):
            r = self.client.post(
                '/api/v1/private-analytics/auth/verify-otp/',
                {'email': OWNER_EMAIL, 'otp': wrong},
                format='json',
            )
            assert r.status_code == 400
            assert r.json()['error']['code'] == 'invalid'

        fifth = self.client.post(
            '/api/v1/private-analytics/auth/verify-otp/',
            {'email': OWNER_EMAIL, 'otp': wrong},
            format='json',
        )
        assert fifth.status_code == 400
        assert fifth.json()['error']['code'] == 'max_attempts'

        # Valid code is invalidated after lockout
        after = self.client.post(
            '/api/v1/private-analytics/auth/verify-otp/',
            {'email': OWNER_EMAIL, 'otp': captured['otp']},
            format='json',
        )
        assert after.status_code == 400

    def test_overview_members_and_logout(self, monkeypatch):
        now = timezone.now()
        s_active = User.objects.create_user(
            email='active@test.com', password='StrongPassword123!', first_name='Active', last_name='Learner', is_email_verified=True
        )
        s_inactive = User.objects.create_user(
            email='inactive@test.com', password='StrongPassword123!', first_name='Free', last_name='Learner', is_email_verified=False
        )
        s_disabled = User.objects.create_user(
            email='disabled@test.com', password='StrongPassword123!', is_active=False
        )
        plan = SubscriptionPlan.objects.create(
            name='Monthly All-Access',
            stripe_price_id='price_analytics_test',
            interval='month',
            price=99,
            currency='INR',
        )
        Subscription.objects.create(
            user=s_active,
            plan=plan,
            stripe_subscription_id='sub_analytics_1',
            stripe_customer_id='cus_analytics_1',
            status='active',
            current_period_start=now - timedelta(days=1),
            current_period_end=now + timedelta(days=29),
        )
        course = Course.objects.create(
            title='Playwright Automation',
            slug='playwright-automation',
            language='JavaScript',
            description='Test automation',
            is_published=True,
        )
        mod = Module.objects.create(course=course, title='Module 1', slug='mod-1', order=1)
        lesson = Lesson.objects.create(module=mod, title='Intro', slug='intro', order=1, duration_seconds=600, is_published=True)
        CourseEnrollment.objects.create(user=s_active, course=course, completion_percentage=100, completed_at=now)
        UserProgress.objects.create(user=s_active, lesson=lesson, watch_time_seconds=3600, completed=True, completion_percentage=100)

        token, otp = self._authenticate_owner(monkeypatch)

        # Replay of used OTP is rejected
        replay = self.client.post(
            '/api/v1/private-analytics/auth/verify-otp/',
            {'email': OWNER_EMAIL, 'otp': otp},
            format='json',
        )
        assert replay.status_code == 400

        # Fetch overview with header token
        ov_res = self.client.get('/api/v1/private-analytics/overview/', HTTP_X_ANALYTICS_TOKEN=token)
        assert ov_res.status_code == 200
        data = ov_res.json()['data']
        assert data['summary']['total_students'] == 3
        assert data['summary']['active_members'] == 1
        assert data['summary']['inactive_members'] == 2
        assert data['summary']['estimated_mrr_inr'] == 99.0
        assert data['summary']['estimated_arr_inr'] == 1188.0
        assert data['summary']['total_watch_hours'] == 1.0
        assert data['users']['active_accounts'] == 2
        assert data['users']['inactive_accounts'] == 1
        assert data['users']['verified_emails'] == 1
        assert data['users']['unverified_emails'] == 2
        assert data['courses']['course_breakdown'][0]['completion_rate_pct'] == 100.0

        # Filter members endpoint
        active_members = self.client.get('/api/v1/private-analytics/members/?status=active', HTTP_X_ANALYTICS_TOKEN=token)
        assert active_members.status_code == 200
        assert active_members.json()['data']['count'] == 1
        assert active_members.json()['data']['results'][0]['email'] == 'active@test.com'

        inactive_members = self.client.get('/api/v1/private-analytics/members/?status=inactive', HTTP_X_ANALYTICS_TOKEN=token)
        assert inactive_members.json()['data']['count'] == 2

        # Logout revokes session immediately
        out = self.client.post('/api/v1/private-analytics/auth/logout/', HTTP_X_ANALYTICS_TOKEN=token)
        assert out.status_code == 200
        assert self.client.get('/api/v1/private-analytics/overview/', HTTP_X_ANALYTICS_TOKEN=token).status_code in (401, 403)

    def test_export_excel_requires_2fa_and_returns_valid_workbook(self, monkeypatch):
        from io import BytesIO
        from openpyxl import load_workbook

        # Unauthenticated blocked
        assert self.client.get('/api/v1/private-analytics/export/excel/').status_code in (401, 403)

        User.objects.create_user(
            email='excelstudent@test.com',
            password='StrongPassword123!',
            first_name='Excel',
            last_name='Student',
            is_email_verified=True,
        )
        token, _ = self._authenticate_owner(monkeypatch)

        res = self.client.get('/api/v1/private-analytics/export/excel/', HTTP_X_ANALYTICS_TOKEN=token)
        assert res.status_code == 200
        assert 'spreadsheetml.sheet' in res['Content-Type']
        assert '.xlsx' in res['Content-Disposition']

        wb = load_workbook(BytesIO(res.content))
        assert wb.sheetnames == ['Summary', 'Students & Members', 'Courses', 'Subscriptions']
        mem_sheet = wb['Students & Members']
        emails = [mem_sheet.cell(row=r, column=3).value for r in range(2, mem_sheet.max_row + 1)]
        assert 'excelstudent@test.com' in emails

    def test_account_deletion_survey_and_admin_approval_workflow(self, monkeypatch):
        from rest_framework.test import APIClient

        student = User.objects.create_user(
            email='leaving@test.com',
            password='StrongPassword123!',
            first_name='Leaving',
            last_name='Learner',
            phone='+919999900000',
            is_email_verified=True,
        )
        api = APIClient()
        api.force_authenticate(user=student)

        # Direct instant delete is blocked
        legacy = api.post('/api/v1/auth/delete_account/', {'password': 'StrongPassword123!'})
        assert legacy.status_code == 400
        assert legacy.data['error']['code'] == 'deletion_survey_required'
        student.refresh_from_db()
        assert student.is_active is True

        # Submit deletion survey
        submitted = api.post('/api/v1/auth/deletion-request/', {
            'reason': 'not_using',
            'experience_rating': 'satisfied',
            'would_return': 'maybe',
            'additional_feedback': 'Taking a short break.',
        })
        assert submitted.status_code == 201
        req_id = submitted.data['data']['id']

        # Duplicate pending request blocked
        dup = api.post('/api/v1/auth/deletion-request/', {'reason': 'other'})
        assert dup.status_code == 409

        # Owner authenticates and sees pending request
        token, _ = self._authenticate_owner(monkeypatch)
        listed = self.client.get('/api/v1/private-analytics/deletion-requests/', HTTP_X_ANALYTICS_TOKEN=token)
        assert listed.status_code == 200
        assert listed.json()['data']['counts']['pending'] == 1
        assert listed.json()['data']['pending'][0]['user_email'] == 'leaving@test.com'

        # Owner approves deletion request
        approved = self.client.post(
            f'/api/v1/private-analytics/deletion-requests/{req_id}/approve/',
            data={'admin_notes': 'Verified with user over call.'},
            content_type='application/json',
            HTTP_X_ANALYTICS_TOKEN=token,
        )
        assert approved.status_code == 200

        student.refresh_from_db()
        assert student.is_active is False
        assert student.deleted_at is not None

        # User cannot log in anymore
        api.force_authenticate(user=None)
        login_res = api.post('/api/v1/auth/token/', {
            'email': 'leaving@test.com',
            'password': 'StrongPassword123!',
        })
        assert login_res.status_code in (400, 401)

        # Excluded from active students/members, visible in Deleted Accounts
        overview = self.client.get('/api/v1/private-analytics/overview/', HTTP_X_ANALYTICS_TOKEN=token)
        assert overview.json()['data']['summary']['total_students'] == 0
        assert overview.json()['data']['summary']['deleted_accounts'] == 1

        members = self.client.get('/api/v1/private-analytics/members/?status=all', HTTP_X_ANALYTICS_TOKEN=token)
        assert members.json()['data']['count'] == 0

        after = self.client.get('/api/v1/private-analytics/deletion-requests/', HTTP_X_ANALYTICS_TOKEN=token)
        assert after.json()['data']['counts']['pending'] == 0
        assert after.json()['data']['counts']['deleted'] == 1
        assert after.json()['data']['deleted_accounts'][0]['user_email'] == 'leaving@test.com'
