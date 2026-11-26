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

    def test_local_checkout_grants_all_access_and_cancels(self, api_client, free_student, sample_courses):
        plan = SubscriptionPlan.objects.create(
            name='Test Plan',
            stripe_price_id='price_local_01',
            interval=SubscriptionPlan.Interval.MONTH,
            price=19.99,
            is_active=True,
        )
        api_client.force_authenticate(user=free_student)

        # Checkout activates local subscription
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

        # Complete both lessons -> auto-issue certificate
        api_client.post('/api/v1/media/playback/complete/', {'lesson_id': sample_courses['preview_lesson'].id})
        api_client.post('/api/v1/media/playback/complete/', {'lesson_id': sample_courses['paid_lesson'].id})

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
