"""
Celery tasks for Courses app.
"""

import uuid
from celery import shared_task
from django.conf import settings

from core.email_outbox import record_email


@shared_task
def check_and_generate_certificates():
    """
    Periodic task to check for course completions and generate certificates.
    """
    from courses.models import CourseEnrollment, Certificate, Quiz

    completed_enrollments = CourseEnrollment.objects.filter(
        completion_percentage=100,
        completed_at__isnull=False,
    ).select_related('user', 'course')

    generated = 0
    for enrollment in completed_enrollments:
        course = enrollment.course
        if Certificate.objects.filter(user=enrollment.user, course=course, is_revoked=False).exists():
            continue

        quizzes = Quiz.objects.filter(lesson__module__course=course)
        quizzes_passed = True
        scores = []
        for quiz in quizzes:
            best = quiz.attempts.filter(user=enrollment.user, passed=True).order_by('-score').first()
            if not best:
                quizzes_passed = False
                break
            scores.append(best.score)

        if quizzes_passed:
            lang_code = (course.language or 'DEV')[:3].upper()
            cert_id = f"CS-{lang_code}-{uuid.uuid4().hex[:8].upper()}"
            final_score = round(sum(scores) / len(scores)) if scores else 100
            Certificate.objects.create(
                user=enrollment.user,
                course=course,
                certificate_id=cert_id,
                verification_url=f"{settings.FRONTEND_URL}/verify/{cert_id}",
                final_score=final_score,
            )
            send_certificate_email.delay(enrollment.user.id, cert_id)
            generated += 1

    return f"Generated {generated} certificates"


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_certificate_email(self, user_id, certificate_id):
    """Send certificate email to user (recorded in local dev outbox)."""
    from users.models import User
    from django.core.mail import send_mail

    try:
        user = User.objects.get(id=user_id)
        verify_url = f"{settings.FRONTEND_URL}/verify/{certificate_id}"
        subject = 'CodeStream - Your Certificate is Ready!'
        message = f'''
Congratulations {user.get_full_name() or user.email}!

You've earned a certificate for completing a course.
Certificate ID: {certificate_id}

Verify your certificate at: {verify_url}

Best,
The CodeStream Team
        '''
        record_email(
            subject=subject,
            message=message,
            recipient=user.email,
            category='certificate',
            metadata={'certificate_id': certificate_id, 'url': verify_url},
        )
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
    except User.DoesNotExist:
        pass
    except Exception as exc:
        raise self.retry(exc=exc)


@shared_task
def update_course_statistics():
    """Update course statistics (lesson counts, durations)."""
    from courses.models import Course

    updated = 0
    for course in Course.objects.all():
        course.update_counts()
        updated += 1

    return f"Updated statistics for {updated} courses"


@shared_task
def cleanup_stale_progress():
    """Clean up progress records for deleted lessons."""
    from courses.models import UserProgress, Lesson

    stale_progress = UserProgress.objects.exclude(
        lesson_id__in=Lesson.objects.values_list('id', flat=True)
    )
    count = stale_progress.count()
    stale_progress.delete()
    return f"Cleaned up {count} stale progress records"
