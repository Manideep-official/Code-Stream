"""
URLs for Courses app.
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    CourseViewSet,
    ModuleViewSet,
    LessonViewSet,
    LessonResourceViewSet,
    QuizViewSet,
    UserProgressViewSet,
    CertificateViewSet,
    CourseEnrollmentViewSet,
    LessonDoubtViewSet,
)

# Router for ViewSets
router = DefaultRouter()
router.register(r'courses', CourseViewSet, basename='course')
router.register(r'modules', ModuleViewSet, basename='module')
router.register(r'lessons', LessonViewSet, basename='lesson')
router.register(r'resources', LessonResourceViewSet, basename='lesson-resource')
router.register(r'quizzes', QuizViewSet, basename='quiz')
router.register(r'progress', UserProgressViewSet, basename='progress')
router.register(r'certificates', CertificateViewSet, basename='certificate')
router.register(r'enrollments', CourseEnrollmentViewSet, basename='enrollment')
router.register(r'doubts', LessonDoubtViewSet, basename='lesson-doubt')

urlpatterns = [
    path('', include(router.urls)),
]