"""
Celery tasks for Courses app.
"""

from celery import shared_task
from django.utils import timezone
from datetime import timedelta


@shared_task
def check_and_generate_certificates():
    """
    Weekly task to check for course completions and generate certificates.
    """
    from courses.models import CourseEnrollment, Certificate, Course
    from users.models import User
    
    # Find enrollments that are 100% complete but don't have a certificate
    completed_enrollments = CourseEnrollment.objects.filter(
        completion_percentage=100,
        completed_at__isnull=False
    ).exclude(
        id__in=Certificate.objects.values_list('course_id', flat=True).filter(
            user_id=models.OuterRef('user_id')
        )
    ).select_related('user', 'course')
    
    generated = 0
    for enrollment in completed_enrollments:
        # Check if all quizzes passed
        course = enrollment.course
        quizzes_passed = True
        
        for lesson in course.modules.prefetch_related('lessons__quiz').all():
            for l in lesson.lessons.all():
                if hasattr(l, 'quiz'):
                    latest_attempt = l.quiz.attempts.filter(
                        user=enrollment.user,
                        passed=True
                    ).exists()
                    if not latest_attempt:
                        quizzes_passed = False
                        break
        
        if quizzes_passed:
            # Generate certificate
            import uuid
            cert_id = f"CS-{course.language[:3].upper()}-{uuid.uuid4().hex[:8].upper()}"
            
            Certificate.objects.create(
                user=enrollment.user,
                course=course,
                certificate_id=cert_id,
                final_score=100,
            )
            
            # Send email notification
            from courses.tasks import send_certificate_email
            send_certificate_email.delay(enrollment.user.id, cert_id)
            
            generated += 1
    
    return f"Generated {generated} certificates"


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_certificate_email(self, user_id, certificate_id):
    """
    Send certificate email to user.
    """
    from users.models import User
    from django.core.mail import send_mail
    from django.conf import settings
    
    try:
        user = User.objects.get(id=user_id)
        
        send_mail(
            subject='CodeStream - Your Certificate is Ready!',
            message=f'''
Congratulations {user.get_full_name() or user.email}!

You've earned a certificate for completing a course.
Certificate ID: {certificate_id}

Verify your certificate at: {settings.FRONTEND_URL}/verify/{certificate_id}

Best,
The CodeStream Team
            ''',
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
    except User.DoesNotExist:
        pass
    except Exception as exc:
        raise self.retry(exc=exc)


@shared_task
def update_course_statistics():
    """
    Update course statistics (lesson counts, durations).
    """
    from courses.models import Course
    
    updated = 0
    for course in Course.objects.all():
        course.update_counts()
        updated += 1
    
    return f"Updated statistics for {updated} courses"


@shared_task
def cleanup_stale_progress():
    """
    Clean up progress records for deleted lessons/courses.
    """
    from courses.models import UserProgress, Lesson
    
    # Find progress for non-existent lessons
    stale_progress = UserProgress.objects.exclude(
        lesson_id__in=Lesson.objects.values_list('id', flat=True)
    )
    
    count = stale_progress.count()
    stale_progress.delete()
    
    return f"Cleaned up {count} stale progress records"