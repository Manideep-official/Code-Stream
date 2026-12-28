"""
Signals for Courses app.
"""

from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver

from .models import Course, Module, Lesson, UserProgress, CourseEnrollment


@receiver(post_save, sender=Lesson)
@receiver(post_delete, sender=Lesson)
def update_course_counts(sender, instance, **kwargs):
    """Update course lesson counts when lessons are added/removed (safe during cascade delete)."""
    try:
        course = Course.objects.filter(pk=instance.module.course_id).first() if instance.module_id else None
        if course:
            course.update_counts()
    except (Module.DoesNotExist, Course.DoesNotExist):
        pass


@receiver(post_save, sender=Module)
@receiver(post_delete, sender=Module)
def update_course_counts_from_module(sender, instance, **kwargs):
    """Update course counts when modules are added/removed (safe during cascade delete)."""
    try:
        course = Course.objects.filter(pk=instance.course_id).first() if instance.course_id else None
        if course:
            course.update_counts()
    except Course.DoesNotExist:
        pass


@receiver(post_save, sender=UserProgress)
def update_enrollment_progress(sender, instance, **kwargs):
    """Ensure enrollment exists and update progress/certificate when user progress changes."""
    course = instance.lesson.module.course
    enrollment, _ = CourseEnrollment.objects.get_or_create(
        user=instance.user,
        course=course,
        defaults={'total_lessons': course.total_lessons},
    )
    enrollment.update_progress()


@receiver(post_save, sender=CourseEnrollment)
def set_enrollment_totals(sender, instance, created, **kwargs):
    """Set initial totals when enrollment is created."""
    if created:
        instance.total_lessons = instance.course.total_lessons
        instance.save(update_fields=['total_lessons'])