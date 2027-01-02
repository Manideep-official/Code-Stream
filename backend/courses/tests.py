import pytest
from datetime import timedelta
from django.utils import timezone
from django.contrib.auth import get_user_model
from django.core.cache import cache
from rest_framework.test import APIClient

from subscriptions.models import SubscriptionPlan, Subscription
from courses.models import Course, Module, Lesson, Quiz, Certificate

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def free_student(db):
    return User.objects.create_user(
        email='free@test.com',
        password='Password123!',
        role=User.Role.STUDENT,
        is_email_verified=True,
        first_name='Free',
        last_name='Student',
    )


@pytest.fixture
def subscriber_student(db):
    user = User.objects.create_user(
        email='sub@test.com',
        password='Password123!',
        role=User.Role.STUDENT,
        is_email_verified=True,
        first_name='Sub',
        last_name='Student',
    )
    plan = SubscriptionPlan.objects.create(
        name='Monthly All-Access',
        stripe_price_id='price_test_m1',
        interval=SubscriptionPlan.Interval.MONTH,
        price=19.99,
        is_active=True,
    )
    Subscription.objects.create(
        user=user,
        plan=plan,
        stripe_subscription_id='sub_test_123',
        stripe_customer_id='cus_test_123',
        status=Subscription.Status.ACTIVE,
        current_period_start=timezone.now(),
        current_period_end=timezone.now() + timedelta(days=30),
    )
    return user


@pytest.fixture
def sample_courses(db):
    instructor = User.objects.create_user(
        email='inst@test.com',
        password='Password123!',
        role=User.Role.INSTRUCTOR,
    )
    course1 = Course.objects.create(
        title='Python Mastery',
        slug='python-mastery',
        language='Python',
        description='Python course',
        instructor=instructor,
        is_published=True,
    )
    mod1 = Module.objects.create(course=course1, title='Basics', slug='basics', order=1, is_preview=True)
    preview_lesson = Lesson.objects.create(
        module=mod1,
        title='Intro Preview',
        slug='intro-preview',
        order=1,
        duration_seconds=300,
        is_preview=True,
        is_published=True,
        hls_playlist_path='courses/py/l1/master.m3u8',
        notes='Public preview note',
    )
    paid_lesson = Lesson.objects.create(
        module=mod1,
        title='Deep Dive Paid',
        slug='deep-dive',
        order=2,
        duration_seconds=600,
        is_preview=False,
        is_published=True,
        hls_playlist_path='courses/py/l2/master.m3u8',
        notes='Protected subscriber note',
    )
    quiz = Quiz.objects.create(
        lesson=preview_lesson,
        title='Python Check',
        questions=[{'question': '1+1?', 'options': ['1', '2'], 'correct_answer': 1}],
        passing_score=70,
    )
    course1.update_counts()

    course2 = Course.objects.create(
        title='C Systems',
        slug='c-systems',
        language='C',
        description='C course',
        instructor=instructor,
        is_published=True,
    )
    mod2 = Module.objects.create(course=course2, title='Pointers', slug='pointers', order=1)
    paid_c_lesson = Lesson.objects.create(
        module=mod2,
        title='Pointer Arithmetic',
        slug='pointer-arithmetic',
        order=1,
        duration_seconds=500,
        is_preview=False,
        is_published=True,
        hls_playlist_path='courses/c/l1/master.m3u8',
    )
    course2.update_counts()

    return {
        'course1': course1,
        'course2': course2,
        'preview_lesson': preview_lesson,
        'paid_lesson': paid_lesson,
        'paid_c_lesson': paid_c_lesson,
        'quiz': quiz,
    }


@pytest.mark.django_db
class TestOTTPaywallAndWorkflows:
    def setup_method(self):
        cache.clear()

    def test_free_user_blocked_from_paid_stream_but_allowed_preview(self, api_client, free_student, sample_courses):
        api_client.force_authenticate(user=free_student)

        # Free preview succeeds
        res_preview = api_client.post('/api/v1/media/stream/get_stream_url/', {
            'lesson_id': sample_courses['preview_lesson'].id
        })
        assert res_preview.status_code == 200
        assert res_preview.data['success'] is True

        # Paid lesson fails 403
        res_paid = api_client.post('/api/v1/media/stream/get_stream_url/', {
            'lesson_id': sample_courses['paid_lesson'].id
        })
        assert res_paid.status_code == 403

    def test_subscriber_unlocks_all_courses(self, api_client, subscriber_student, sample_courses):
        api_client.force_authenticate(user=subscriber_student)

        # Subscriber accesses Python paid lesson AND C paid lesson with single subscription
        res_py = api_client.post('/api/v1/media/stream/get_stream_url/', {
            'lesson_id': sample_courses['paid_lesson'].id
        })
        res_c = api_client.post('/api/v1/media/stream/get_stream_url/', {
            'lesson_id': sample_courses['paid_c_lesson'].id
        })
        assert res_py.status_code == 200
        assert res_c.status_code == 200

    def test_curriculum_masks_paid_notes_for_free_user(self, api_client, free_student, sample_courses):
        api_client.force_authenticate(user=free_student)
        res = api_client.get(f"/api/v1/courses/courses/{sample_courses['course1'].slug}/curriculum/")
        assert res.status_code == 200
        lessons = res.data['data'][0]['lessons']
        assert lessons[0]['is_accessible'] is True
        assert lessons[0]['notes'] == 'Public preview note'
        assert lessons[1]['is_accessible'] is False
        assert lessons[1]['notes'] == ''
        assert lessons[1]['hls_playlist_path'] == ''

    def test_local_checkout_grants_all_access_and_cancels(self, api_client, free_student, sample_courses, settings):
        plan = SubscriptionPlan.objects.create(
            name='Test Plan',
            stripe_price_id='price_local_01',
            interval=SubscriptionPlan.Interval.MONTH,
            price=19.99,
            is_active=True,
        )
        api_client.force_authenticate(user=free_student)

        # Production mode (DEBUG=False) blocks local free checkout bypass without Stripe
        settings.DEBUG = False
        res_prod_blocked = api_client.post('/api/v1/subscriptions/create_checkout/', {'plan_id': plan.id})
        assert res_prod_blocked.status_code == 503

        # Local dev checkout activates subscription cleanly when DEBUG=True
        settings.DEBUG = True
        res_checkout = api_client.post('/api/v1/subscriptions/create_checkout/', {'plan_id': plan.id})
        assert res_checkout.status_code == 200
        assert res_checkout.data['success'] is True

        # Now user can stream paid lessons across courses
        res_stream = api_client.post('/api/v1/media/stream/get_stream_url/', {
            'lesson_id': sample_courses['paid_c_lesson'].id
        })
        assert res_stream.status_code == 200

        # Cancel & reactivate
        res_cancel = api_client.post('/api/v1/subscriptions/cancel/')
        assert res_cancel.status_code == 200
        assert res_cancel.data['data']['cancel_at_period_end'] is True

        res_reactivate = api_client.post('/api/v1/subscriptions/reactivate/')
        assert res_reactivate.status_code == 200
        assert res_reactivate.data['data']['cancel_at_period_end'] is False

    def test_quiz_attempt_completion_and_auto_certificate(self, api_client, subscriber_student, sample_courses):
        api_client.force_authenticate(user=subscriber_student)
        course = sample_courses['course1']
        quiz = sample_courses['quiz']

        # Enroll
        res_enroll = api_client.post(f'/api/v1/courses/courses/{course.slug}/enroll/')
        assert res_enroll.status_code == 201

        # Quiz attempt & submit
        res_attempt = api_client.post(f'/api/v1/courses/quizzes/{quiz.id}/attempt/')
        assert res_attempt.status_code == 200
        res_submit = api_client.post(f'/api/v1/courses/quizzes/{quiz.id}/submit/', {
            'answers': {'0': 1},
            'time_spent_seconds': 15,
        }, format='json')
        assert res_submit.status_code == 200
        assert res_submit.data['data']['passed'] is True
        assert res_submit.data['data']['score'] == 100

        # Attempt to complete without watching -> strictly blocked
        res_blocked = api_client.post('/api/v1/media/playback/complete/', {'lesson_id': sample_courses['preview_lesson'].id})
        assert res_blocked.status_code == 400
        assert res_blocked.data['error']['code'] == 'video_not_completed'
        assert Certificate.objects.filter(user=subscriber_student, course=course).first() is None

        # Simulate genuine continuous watching across both lessons -> auto-issue certificate
        for lesson in (sample_courses['preview_lesson'], sample_courses['paid_lesson']):
            dur = lesson.duration_seconds or 60
            pos = 0
            while pos < dur:
                step = min(20, dur - pos)
                pos += step
                api_client.post('/api/v1/media/playback/heartbeat/', {
                    'lesson_id': lesson.id,
                    'position_seconds': pos,
                    'watch_time_delta': step,
                    'duration_seconds': dur,
                })
            res_done = api_client.post('/api/v1/media/playback/complete/', {'lesson_id': lesson.id})
            assert res_done.status_code == 200

        cert = Certificate.objects.filter(user=subscriber_student, course=course).first()
        assert cert is not None

        # Verify publicly
        api_client.force_authenticate(user=None)
        res_verify = api_client.get('/api/v1/courses/certificates/verify/', {'certificate_id': cert.certificate_id})
        assert res_verify.status_code == 200
        assert res_verify.data['data']['valid'] is True

    def test_password_reset_token_workflow(self, api_client, free_student):
        from users.tasks import send_password_reset_email
        token = send_password_reset_email(free_student.email)

        res = api_client.post('/api/v1/auth/confirm_password_reset/', {
            'token': token,
            'new_password': 'NewStrongPassword123!',
            'new_password_confirm': 'NewStrongPassword123!',
        })
        assert res.status_code == 200
        free_student.refresh_from_db()
        assert free_student.check_password('NewStrongPassword123!')

    def test_sqlite_tag_filter_and_lesson_resource_access(self, api_client, subscriber_student, sample_courses, settings):
        settings.BUNNY_CDN_HOSTNAME = ''
        settings.BUNNY_CDN_TOKEN_KEY = ''
        course = sample_courses['course1']
        course.tags = ['python', 'backend']
        course.save()

        from courses.models import LessonResource
        res_obj = LessonResource.objects.create(
            lesson=sample_courses['paid_lesson'],
            title='Lab Starter',
            file_s3_key='local://missing-fallback.txt',
            file_type='txt',
            is_preview=False,
        )

        api_client.force_authenticate(user=subscriber_student)
        # Tag filter works cleanly on SQLite
        res_list = api_client.get('/api/v1/courses/courses/', {'tag': 'python'})
        assert res_list.status_code == 200
        results = res_list.data.get('results', res_list.data)
        assert any(c['slug'] == course.slug for c in results)

        # Student can access LessonViewSet.stream and progress
        res_stream = api_client.get(f"/api/v1/courses/lessons/{sample_courses['paid_lesson'].id}/stream/")
        assert res_stream.status_code == 200
        assert 'local-stream' in res_stream.data['data']['stream_url']

        res_prog = api_client.post(f"/api/v1/courses/lessons/{sample_courses['paid_lesson'].id}/progress/", {
            'position_seconds': 120,
            'watch_time_delta': 10,
        })
        assert res_prog.status_code == 200
        assert res_prog.data['data']['last_position_seconds'] == 120

        # Subscriber can download lesson resource
        res_dl = api_client.get(f"/api/v1/courses/resources/{res_obj.id}/download/")
        assert res_dl.status_code == 200
        assert res_dl.data['success'] is True

    def test_certificate_pdf_download_and_events_scoped(self, api_client, subscriber_student, free_student, sample_courses):
        course = sample_courses['course1']
        cert = Certificate.objects.create(
            user=subscriber_student,
            course=course,
            certificate_id='CS-PYT-TESTPDF1',
            final_score=95,
        )
        # Sequential integer ID is blocked; random certificate_id downloads PDF
        res_seq = api_client.get(f'/api/v1/courses/certificates/{cert.id}/download/')
        assert res_seq.status_code == 404

        res_pdf = api_client.get(f'/api/v1/courses/certificates/{cert.certificate_id}/download/')
        assert res_pdf.status_code == 200
        assert res_pdf['Content-Type'] == 'application/pdf'
        assert res_pdf.content.startswith(b'%PDF-1.4')

        # Events endpoint is scoped strictly to current subscriber
        api_client.force_authenticate(user=subscriber_student)
        res_events = api_client.get('/api/v1/subscriptions/events/')
        assert res_events.status_code == 200

        # Public API blocks course authoring and video uploads for platform users
        res_create_course = api_client.post('/api/v1/courses/courses/', {'title': 'Hacked Course', 'slug': 'hacked'})
        assert res_create_course.status_code in (403, 405)

        res_upload = api_client.post(f"/api/v1/courses/lessons/{sample_courses['paid_lesson'].id}/upload_video/")
        assert res_upload.status_code == 404

        # Admin analytics route is disabled for platform users
        res_analytics = api_client.get('/api/v1/subscriptions/admin_analytics/')
        assert res_analytics.status_code == 404

    def test_registration_mobile_number_immutable_profile_and_bunny_signing(self, api_client, sample_courses):
        from users.otp import issue_otp

        # Registration requires verified email OTP token and valid mobile number
        res_no_token = api_client.post('/api/v1/auth/register/', {
            'email': 'newviewer@test.com',
            'password': 'StrongPassword123!',
            'password_confirm': 'StrongPassword123!',
            'first_name': 'Ravi',
            'last_name': 'Kumar',
            'phone': '+91 9876543210',
        })
        assert res_no_token.status_code == 400

        otp, _ = issue_otp('newviewer@test.com', 'signup_verify')
        res_verify = api_client.post('/api/v1/auth/otp/verify/', {
            'email': 'newviewer@test.com',
            'purpose': 'signup_verify',
            'otp': otp,
        })
        assert res_verify.status_code == 200
        verification_token = res_verify.data['data']['email_verification_token']

        # Missing phone is still rejected
        res_bad_reg = api_client.post('/api/v1/auth/register/', {
            'email': 'newviewer@test.com',
            'password': 'StrongPassword123!',
            'password_confirm': 'StrongPassword123!',
            'first_name': 'Ravi',
            'last_name': 'Kumar',
            'email_verification_token': verification_token,
        })
        assert res_bad_reg.status_code == 400

        res_good_reg = api_client.post('/api/v1/auth/register/', {
            'email': 'newviewer@test.com',
            'password': 'StrongPassword123!',
            'password_confirm': 'StrongPassword123!',
            'first_name': 'Ravi',
            'last_name': 'Kumar',
            'phone': '+91 9876543210',
            'email_verification_token': verification_token,
        })
        assert res_good_reg.status_code == 201
        assert res_good_reg.data['data']['user']['phone'] == '+91 9876543210'
        assert res_good_reg.data['data']['user']['role'] == 'student'
        assert res_good_reg.data['data']['user']['is_email_verified'] is True

        created_user = User.objects.get(email='newviewer@test.com')
        api_client.force_authenticate(user=created_user)

        # Updating identity details is rejected
        res_edit_identity = api_client.patch('/api/v1/auth/users/update_me/', {
            'first_name': 'Tampered',
            'phone': '+10000000000',
        }, format='json')
        assert res_edit_identity.status_code == 400

        # Updating preferences succeeds and locks theme to light
        res_edit_pref = api_client.patch('/api/v1/auth/users/update_me/', {
            'preferences': {'theme': 'dark', 'language': 'en', 'playback': {'speed': 1.5}},
        }, format='json')
        assert res_edit_pref.status_code == 200
        assert res_edit_pref.data['data']['preferences']['theme'] == 'light'

        # Password change requires previous password
        res_wrong_pw = api_client.post('/api/v1/auth/change_password/', {
            'old_password': 'WrongPassword123!',
            'new_password': 'UpdatedPassword123!',
            'new_password_confirm': 'UpdatedPassword123!',
        })
        assert res_wrong_pw.status_code == 400

        res_right_pw = api_client.post('/api/v1/auth/change_password/', {
            'old_password': 'StrongPassword123!',
            'new_password': 'UpdatedPassword123!',
            'new_password_confirm': 'UpdatedPassword123!',
        })
        assert res_right_pw.status_code == 200

        # Bunny CDN token authentication generates signed directory HLS URL & file URL
        from media_streaming.services import BunnyStreamSigner
        signer = BunnyStreamSigner(cdn_hostname='codestream.b-cdn.net', token_key='test-bunny-secret-key')
        hls_url = signer.generate_signed_hls_url('courses/py/l1/master.m3u8', expire_minutes=60)
        assert hls_url.startswith('https://codestream.b-cdn.net/bcdn_token=')
        assert '&token_path=%2Fcourses%2Fpy%2Fl1%2F' in hls_url
        assert hls_url.endswith('/courses/py/l1/master.m3u8')

        file_url = signer.generate_signed_url('resources/py-cheatsheet.pdf', expire_minutes=30)
        assert file_url.startswith('https://codestream.b-cdn.net/resources/py-cheatsheet.pdf?token=')
        assert '&expires=' in file_url

        # Concurrent stream limit blocks 3rd active device
        for dev_id in ('device-a', 'device-b'):
            res_ok = api_client.post(
                '/api/v1/media/stream/get_stream_url/',
                {'lesson_id': sample_courses['preview_lesson'].id},
                HTTP_X_DEVICE_ID=dev_id,
            )
            assert res_ok.status_code == 200

        res_blocked = api_client.post(
            '/api/v1/media/stream/get_stream_url/',
            {'lesson_id': sample_courses['preview_lesson'].id},
            HTTP_X_DEVICE_ID='device-c',
        )
        assert res_blocked.status_code == 429

        # CORS preflight allows X-Device-Id custom header
        res_preflight = api_client.options(
            '/api/v1/auth/token/',
            HTTP_ORIGIN='http://localhost:3000',
            HTTP_ACCESS_CONTROL_REQUEST_METHOD='POST',
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS='content-type,x-device-id',
        )
        assert res_preflight.status_code == 200
        allow_headers = res_preflight.get('Access-Control-Allow-Headers', '').lower()
        assert 'x-device-id' in allow_headers

        # Releasing stream slot allows a new device immediately
        res_release = api_client.post('/api/v1/media/stream/release/', HTTP_X_DEVICE_ID='device-a')
        assert res_release.status_code == 200
        res_after_release = api_client.post(
            '/api/v1/media/stream/get_stream_url/',
            {'lesson_id': sample_courses['preview_lesson'].id},
            HTTP_X_DEVICE_ID='device-c',
        )
        assert res_after_release.status_code == 200

        # Case-insensitive login works cleanly
        api_client.force_authenticate(user=None)
        res_upper_login = api_client.post('/api/v1/auth/token/', {
            'email': '  NEWVIEWER@TEST.COM ',
            'password': 'UpdatedPassword123!',
        })
        assert res_upper_login.status_code == 200

    def test_auto_certificate_without_manual_enroll_pdf_and_webhook_safety(self, api_client, subscriber_student, sample_courses):
        from courses.pdf import generate_certificate_pdf
        from subscriptions.webhooks import sync_subscription_record

        # Completing all lessons & passing quiz WITHOUT manually clicking enroll still issues certificate
        course = sample_courses['course1']
        quiz = sample_courses['quiz']
        api_client.force_authenticate(user=subscriber_student)
        api_client.post(f'/api/v1/courses/quizzes/{quiz.id}/attempt/')
        api_client.post(f'/api/v1/courses/quizzes/{quiz.id}/submit/', {'answers': {'0': 1}, 'time_spent_seconds': 12}, format='json')

        # Scrubbing straight to the end with minimal watch time does NOT complete the lesson
        preview = sample_courses['preview_lesson']
        dur = preview.duration_seconds or 60
        res_scrub = api_client.post('/api/v1/media/playback/heartbeat/', {
            'lesson_id': preview.id,
            'position_seconds': dur,
            'watch_time_delta': 2,
            'duration_seconds': dur,
        })
        assert res_scrub.status_code == 200
        assert res_scrub.data['data']['completed'] is False
        assert res_scrub.data['data']['completion_percentage'] < 10

        # Watch both lessons completely -> auto-issues certificate
        for lesson in (sample_courses['preview_lesson'], sample_courses['paid_lesson']):
            lesson_dur = lesson.duration_seconds or 60
            pos = 0
            while pos < lesson_dur:
                step = min(20, lesson_dur - pos)
                pos += step
                api_client.post('/api/v1/media/playback/heartbeat/', {
                    'lesson_id': lesson.id,
                    'position_seconds': pos,
                    'watch_time_delta': step,
                    'duration_seconds': lesson_dur,
                })
            assert api_client.post('/api/v1/media/playback/complete/', {'lesson_id': lesson.id}).status_code == 200

        cert = Certificate.objects.filter(user=subscriber_student, course=course).first()
        assert cert is not None

        # Generated PDF uses valid 4-operand rectangle commands (no 6-arg `re`)
        pdf_bytes = generate_certificate_pdf(
            certificate_id=cert.certificate_id,
            user_name='Sub Student',
            course_title=course.title,
            issued_at=cert.issued_at,
            final_score=100,
            verification_url=cert.get_verification_url(),
        )
        assert b'18 18 18 18 re' not in pdf_bytes
        assert b'70 495 18 18 re f' in pdf_bytes

        # Stripe webhook safely returns None if referenced price ID is missing in DB (no IntegrityError)
        subscriber_student.stripe_customer_id = 'cus_test_123'
        subscriber_student.save(update_fields=['stripe_customer_id'])
        result = sync_subscription_record({
            'id': 'sub_unknown_price',
            'customer': subscriber_student.stripe_customer_id,
            'status': 'active',
            'current_period_start': int(timezone.now().timestamp()),
            'current_period_end': int((timezone.now() + timedelta(days=30)).timestamp()),
            'items': {'data': [{'price': {'id': 'price_missing_in_db'}}]},
        })
        assert result is None

    def test_local_oauth_and_dev_outbox_and_signed_stream(self, api_client, free_student, sample_courses, settings):
        # Production mode (DEBUG=False) disables simulated OAuth & dev outbox
        settings.DEBUG = False
        assert api_client.get('/api/v1/auth/social/github/?next=/courses').status_code == 501
        assert api_client.get('/api/v1/auth/dev-outbox/').status_code == 403

        # Local dev mode (DEBUG=True) allows local OAuth & outbox inspection
        settings.DEBUG = True
        res_redir = api_client.get('/api/v1/auth/social/github/?next=/courses')
        assert res_redir.status_code == 302
        location = res_redir['Location']
        assert 'code=local_github_' in location
        code = location.split('code=')[1].split('&')[0]

        res_complete = api_client.post('/api/v1/auth/social/complete/', {'provider': 'github', 'code': code})
        assert res_complete.status_code == 200
        assert res_complete.data['success'] is True
        assert res_complete.data['data']['access']

        # Dev outbox captures verification emails
        from users.tasks import send_email_verification
        send_email_verification(free_student.email)
        res_outbox = api_client.get('/api/v1/auth/dev-outbox/', {'email': free_student.email})
        assert res_outbox.status_code == 200
        assert len(res_outbox.data['data']) >= 1

        # Signed stream blocks tampered tokens
        res_bad = api_client.get(f"/api/v1/media/local-stream/{sample_courses['paid_lesson'].id}/?token=bad&exp=9999999999&uid={free_student.id}")
        assert res_bad.status_code == 403

        # check_and_generate_certificates task runs with no NameError
        from courses.tasks import check_and_generate_certificates
        msg = check_and_generate_certificates()
        assert 'Generated' in msg
