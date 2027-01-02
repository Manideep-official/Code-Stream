"""
Views for Courses app.

Public API is strictly learner-facing (read-only curriculum, enrollment,
Bunny.net signed streaming, progress tracking, quizzes, and certificates).
Content & media assets live directly in Bunny.net Storage/CDN and DB.
"""

from rest_framework import status, viewsets, permissions, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Prefetch
from django.utils import timezone

from .models import (
    Course, Module, Lesson, LessonResource,
    Quiz, QuizAttempt, UserProgress, Certificate, CourseEnrollment, LessonDoubt,
)
from .serializers import (
    CourseListSerializer, CourseDetailSerializer,
    ModuleSerializer,
    LessonSerializer,
    LessonResourceSerializer,
    QuizSerializer, QuizDetailSerializer, QuizAttemptSerializer, QuizSubmitSerializer,
    UserProgressSerializer, CertificateSerializer, CourseEnrollmentSerializer,
    LessonDoubtSerializer,
)
from subscriptions.permissions import HasActiveSubscriptionOrPreview
from media_streaming.views import StreamRateThrottle


class CourseViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read-only ViewSet for learners & viewers browsing courses, enrolling, and reading curricula.
    """

    queryset = Course.objects.filter(is_published=True)
    permission_classes = [permissions.AllowAny]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'short_description', 'description', 'language', 'level', 'tags', 'instructor__first_name', 'instructor__last_name']
    ordering_fields = ['created_at', 'published_at', 'title', 'level']
    ordering = ['-published_at', '-created_at']
    lookup_field = 'slug'

    def get_queryset(self):
        queryset = (
            Course.objects.filter(is_published=True)
            .select_related('instructor')
            .prefetch_related('modules')
        )

        # Safe case-insensitive fallback filter for partial search across key fields
        raw_search = (self.request.query_params.get('search') or '').strip()
        if raw_search:
            from django.db.models import Q
            queryset = queryset.filter(
                Q(title__icontains=raw_search)
                | Q(short_description__icontains=raw_search)
                | Q(description__icontains=raw_search)
                | Q(language__icontains=raw_search)
                | Q(level__icontains=raw_search)
                | Q(slug__icontains=raw_search)
                | Q(instructor__first_name__icontains=raw_search)
                | Q(instructor__last_name__icontains=raw_search)
            )

        language = self.request.query_params.get('language')
        if language:
            queryset = queryset.filter(language__iexact=language)

        level = self.request.query_params.get('level')
        if level:
            queryset = queryset.filter(level=level)

        tag = self.request.query_params.get('tag')
        if tag:
            from django.db import connection
            if connection.vendor == 'postgresql':
                queryset = queryset.filter(tags__contains=[tag])
            else:
                matching_ids = [
                    cid for cid, tags in queryset.values_list('id', 'tags')
                    if isinstance(tags, list) and any(str(t).lower() == tag.lower() for t in tags)
                ]
                queryset = queryset.filter(id__in=matching_ids)

        return queryset

    def get_serializer_class(self):
        if self.action == 'list':
            return CourseListSerializer
        return CourseDetailSerializer

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def enroll(self, request, slug=None):
        """Enroll current user in course."""
        course = self.get_object()

        enrollment, created = CourseEnrollment.objects.get_or_create(
            user=request.user,
            course=course,
            defaults={'total_lessons': course.total_lessons}
        )

        if not created:
            return Response({
                'success': True,
                'message': 'Already enrolled in this course',
                'data': CourseEnrollmentSerializer(enrollment).data,
            })

        return Response({
            'success': True,
            'message': 'Successfully enrolled',
            'data': CourseEnrollmentSerializer(enrollment).data,
        }, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def my_progress(self, request, slug=None):
        """Get current user's progress in this course."""
        course = self.get_object()

        try:
            enrollment = course.enrollments.get(user=request.user)
        except CourseEnrollment.DoesNotExist:
            return Response({
                'success': False,
                'error': {'code': 'not_enrolled', 'message': 'Not enrolled in this course'}
            }, status=status.HTTP_404_NOT_FOUND)

        progress = UserProgress.objects.filter(
            user=request.user,
            lesson__module__course=course
        ).select_related('lesson', 'lesson__module')

        serializer = UserProgressSerializer(progress, many=True)

        return Response({
            'success': True,
            'data': {
                'enrollment': CourseEnrollmentSerializer(enrollment).data,
                'lesson_progress': serializer.data,
            }
        })

    @action(detail=True, methods=['get'], permission_classes=[permissions.AllowAny])
    def curriculum(self, request, slug=None):
        """Get course curriculum outline; LessonSerializer enforces OTT access control on payloads."""
        course = self.get_object()
        modules = course.modules.prefetch_related(
            Prefetch('lessons', queryset=Lesson.objects.filter(is_published=True).order_by('order'))
        ).order_by('order')

        serializer = ModuleSerializer(modules, many=True, context={'request': request})

        return Response({
            'success': True,
            'data': serializer.data,
        })


class ModuleViewSet(viewsets.ReadOnlyModelViewSet):
    """Read-only ViewSet for published course modules."""

    queryset = Module.objects.filter(course__is_published=True)
    serializer_class = ModuleSerializer
    permission_classes = [permissions.AllowAny]
    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['order']
    ordering = ['order']

    def get_queryset(self):
        qs = Module.objects.filter(course__is_published=True)
        course_id = self.request.query_params.get('course')
        if course_id:
            try:
                qs = qs.filter(course_id=int(course_id))
            except (TypeError, ValueError):
                return qs.none()
        return qs


class LessonViewSet(viewsets.ReadOnlyModelViewSet):
    """Read-only ViewSet for published lessons, Bunny CDN signed streams, and learner progress."""

    queryset = Lesson.objects.filter(is_published=True, module__course__is_published=True)
    serializer_class = LessonSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['order']
    ordering = ['order']

    def get_queryset(self):
        qs = Lesson.objects.filter(
            is_published=True,
            module__course__is_published=True,
        ).select_related('module', 'module__course')
        module_id = self.request.query_params.get('module')
        if module_id:
            try:
                qs = qs.filter(module_id=int(module_id))
            except (TypeError, ValueError):
                return qs.none()
        return qs

    @action(
        detail=True,
        methods=['get'],
        permission_classes=[permissions.IsAuthenticated, HasActiveSubscriptionOrPreview],
        throttle_classes=[StreamRateThrottle],
    )
    def stream(self, request, pk=None):
        """Get Bunny CDN (or local dev) signed streaming URL for a lesson."""
        from media_streaming.local_signer import sign_local_stream_token
        from media_streaming.services import BunnyStreamSigner
        from media_streaming.views import (
            MAX_CONCURRENT_STREAMS,
            _bunny_configured,
            _device_fingerprint,
            _register_active_stream,
        )

        lesson = self.get_object()
        media_path = lesson.hls_playlist_path or lesson.video_s3_key
        if not media_path:
            return Response({
                'success': False,
                'error': {'code': 'no_video', 'message': 'Video not available'}
            }, status=status.HTTP_404_NOT_FOUND)

        if not _register_active_stream(request.user.id, _device_fingerprint(request)):
            return Response({
                'success': False,
                'error': {
                    'code': 'concurrent_stream_limit',
                    'message': f'Maximum {MAX_CONCURRENT_STREAMS} simultaneous video streams allowed per account.',
                }
            }, status=status.HTTP_429_TOO_MANY_REQUESTS)

        if not _bunny_configured():
            token, exp = sign_local_stream_token(lesson.id, request.user.id, 120)
            local_url = request.build_absolute_uri(
                f"/api/v1/media/local-stream/{lesson.id}/?token={token}&exp={exp}&uid={request.user.id}"
            )
            return Response({
                'success': True,
                'data': {
                    'stream_url': local_url,
                    'stream_type': 'video/mp4',
                    'expires_in_minutes': 120,
                    'mode': 'local',
                }
            })

        signer = BunnyStreamSigner()
        signed_url = signer.generate_signed_hls_url(media_path, expire_minutes=120)
        stream_type = 'application/x-mpegURL' if str(media_path).lower().endswith('.m3u8') else 'video/mp4'
        return Response({
            'success': True,
            'data': {
                'stream_url': signed_url,
                'stream_type': stream_type,
                'expires_in_minutes': 120,
                'mode': 'bunny',
            }
        })

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated, HasActiveSubscriptionOrPreview])
    def progress(self, request, pk=None):
        """Update playback progress."""
        lesson = self.get_object()
        try:
            position = max(0, int(float(request.data.get('position_seconds', 0) or 0)))
            watch_time_delta = min(max(0, int(float(request.data.get('watch_time_delta', 0) or 0))), 30)
        except (TypeError, ValueError):
            return Response({
                'success': False,
                'error': {'code': 'invalid_input', 'message': 'position_seconds and watch_time_delta must be numbers'},
            }, status=status.HTTP_400_BAD_REQUEST)

        progress, _ = UserProgress.objects.get_or_create(
            user=request.user,
            lesson=lesson
        )

        progress.update_position(position, watch_time_delta)

        return Response({
            'success': True,
            'data': UserProgressSerializer(progress).data,
        })


class LessonResourceViewSet(viewsets.ReadOnlyModelViewSet):
    """Read-only ViewSet for lesson resources hosted in Bunny Storage/CDN (or local dev)."""

    queryset = LessonResource.objects.filter(lesson__module__course__is_published=True)
    serializer_class = LessonResourceSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = LessonResource.objects.filter(
            lesson__module__course__is_published=True
        ).select_related('lesson', 'lesson__module', 'lesson__module__course')
        lesson_id = self.request.query_params.get('lesson')
        if lesson_id:
            try:
                qs = qs.filter(lesson_id=int(lesson_id))
            except (TypeError, ValueError):
                return qs.none()
        return qs

    def get_permissions(self):
        if self.action == 'download':
            return [permissions.IsAuthenticated(), HasActiveSubscriptionOrPreview()]
        return [permissions.IsAuthenticated()]

    @action(detail=True, methods=['get'], permission_classes=[permissions.IsAuthenticated, HasActiveSubscriptionOrPreview])
    def download(self, request, pk=None):
        """Serve local file or Bunny CDN signed download URL for lesson resource."""
        from django.http import FileResponse
        from media_streaming.local_signer import resolve_local_media_path
        from media_streaming.services import BunnyStreamSigner
        from media_streaming.views import _bunny_configured

        resource = self.get_object()

        # 1. Check real local disk file first
        local_file = resolve_local_media_path(resource.file_s3_key)
        if local_file:
            return FileResponse(
                open(local_file, 'rb'),
                as_attachment=True,
                filename=f"{resource.title.lower().replace(' ', '_')}.{resource.file_type or local_file.suffix.lstrip('.') or 'txt'}",
            )

        # 2. Bunny CDN signed download URL when configured
        if _bunny_configured() and resource.file_s3_key and not resource.file_s3_key.startswith('local://'):
            signer = BunnyStreamSigner()
            url = signer.generate_signed_url(resource.file_s3_key, expire_minutes=60)
            return Response({
                'success': True,
                'data': {'download_url': url, 'mode': 'bunny'}
            })

        # 3. Local testing starter file fallback
        sample_content = (
            f"# {resource.title}\n"
            f"# Lesson: {resource.lesson.title}\n"
            f"# Course: {resource.lesson.module.course.title}\n\n"
            f"print('CodeStream resource: {resource.title}')\n"
        )
        return Response({
            'success': True,
            'data': {
                'filename': f"{resource.title.lower().replace(' ', '_')}.{resource.file_type or 'txt'}",
                'content': sample_content,
            }
        })


class QuizViewSet(viewsets.ReadOnlyModelViewSet):
    """Read-only ViewSet for quizzes and learner quiz attempts."""

    queryset = Quiz.objects.filter(lesson__module__course__is_published=True)
    serializer_class = QuizSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Quiz.objects.filter(
            lesson__module__course__is_published=True
        ).select_related('lesson', 'lesson__module__course')

    def get_permissions(self):
        if self.action in ['retrieve', 'attempt', 'submit']:
            return [permissions.IsAuthenticated(), HasActiveSubscriptionOrPreview()]
        return [permissions.IsAuthenticated()]

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return QuizDetailSerializer
        return QuizSerializer

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated, HasActiveSubscriptionOrPreview])
    def attempt(self, request, pk=None):
        """Start or resume a quiz attempt."""
        quiz = self.get_object()

        if not quiz.lesson.is_preview and not request.user.has_active_subscription():
            return Response({
                'success': False,
                'error': {'code': 'subscription_required', 'message': 'Active subscription required for this quiz'}
            }, status=status.HTTP_403_FORBIDDEN)

        active_attempt = quiz.attempts.filter(user=request.user, completed_at__isnull=True).first()
        if active_attempt:
            serializer = QuizDetailSerializer(quiz, context={'request': request})
            return Response({
                'success': True,
                'data': {
                    'attempt_id': active_attempt.id,
                    'quiz': serializer.data,
                }
            })

        attempt_count = quiz.attempts.filter(user=request.user).count()
        if attempt_count >= quiz.max_attempts:
            return Response({
                'success': False,
                'error': {'code': 'max_attempts', 'message': 'Maximum attempts reached'}
            }, status=status.HTTP_400_BAD_REQUEST)

        attempt = QuizAttempt.objects.create(
            user=request.user,
            quiz=quiz,
            answers={}
        )

        serializer = QuizDetailSerializer(quiz, context={'request': request})
        return Response({
            'success': True,
            'data': {
                'attempt_id': attempt.id,
                'quiz': serializer.data,
            }
        })

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated, HasActiveSubscriptionOrPreview])
    def submit(self, request, pk=None):
        """Submit quiz answers."""
        quiz = self.get_object()
        if not quiz.lesson.is_preview and not request.user.has_active_subscription():
            return Response({
                'success': False,
                'error': {'code': 'subscription_required', 'message': 'Active subscription required for this quiz'}
            }, status=status.HTTP_403_FORBIDDEN)

        attempt_id = request.data.get('attempt_id')
        attempts_qs = quiz.attempts.filter(user=request.user, completed_at__isnull=True)
        if attempt_id is not None:
            try:
                attempt = attempts_qs.filter(id=int(attempt_id)).first()
            except (TypeError, ValueError):
                return Response({
                    'success': False,
                    'error': {'code': 'invalid_attempt', 'message': 'Invalid attempt_id'}
                }, status=status.HTTP_400_BAD_REQUEST)
        else:
            attempt = attempts_qs.first()
        if not attempt:
            return Response({
                'success': False,
                'error': {'code': 'no_attempt', 'message': 'No active attempt found'}
            }, status=status.HTTP_400_BAD_REQUEST)

        serializer = QuizSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        answers = serializer.validated_data['answers']
        if not isinstance(answers, dict):
            return Response({
                'success': False,
                'error': {'code': 'invalid_answers', 'message': 'Answers must be an object mapping question indices'}
            }, status=status.HTTP_400_BAD_REQUEST)

        time_spent = serializer.validated_data.get('time_spent_seconds', 0)

        correct = 0
        total = len(quiz.questions)

        for i, question in enumerate(quiz.questions):
            user_answer = answers.get(str(i))
            if user_answer == question.get('correct_answer'):
                correct += 1

        score = int((correct / total) * 100) if total > 0 else 0
        passed = score >= quiz.passing_score

        attempt.answers = answers
        attempt.score = score
        attempt.passed = passed
        attempt.time_spent_seconds = max(0, int(time_spent or 0))
        attempt.completed_at = timezone.now()
        attempt.save()

        enrollment = CourseEnrollment.objects.filter(
            user=request.user,
            course=quiz.lesson.module.course,
        ).first()
        if enrollment:
            enrollment.update_progress()

        return Response({
            'success': True,
            'data': {
                'score': score,
                'passed': passed,
                'correct': correct,
                'total': total,
                'attempt': QuizAttemptSerializer(attempt).data,
            }
        })

    @action(detail=True, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def attempts(self, request, pk=None):
        """Get current user's attempt history for this quiz."""
        quiz = self.get_object()
        attempts = quiz.attempts.filter(user=request.user).order_by('-started_at')
        return Response({
            'success': True,
            'data': QuizAttemptSerializer(attempts, many=True).data,
        })

    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def my_attempts(self, request):
        """Get all quiz attempts for the current user across courses."""
        attempts = QuizAttempt.objects.filter(user=request.user).select_related('quiz', 'quiz__lesson').order_by('-started_at')[:50]
        return Response({
            'success': True,
            'data': QuizAttemptSerializer(attempts, many=True).data,
        })


class UserProgressViewSet(viewsets.ReadOnlyModelViewSet):
    """ViewSet for user progress (read-only)."""

    queryset = UserProgress.objects.none()
    serializer_class = UserProgressSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False) or not self.request.user.is_authenticated:
            return UserProgress.objects.none()
        return UserProgress.objects.filter(user=self.request.user).select_related(
            'lesson', 'lesson__module', 'lesson__module__course'
        )

    @action(detail=False, methods=['get'])
    def continue_watching(self, request):
        """Get lessons user was recently watching."""
        from django.db.models import Q
        progress = self.get_queryset().filter(
            completed=False,
        ).filter(
            Q(last_position_seconds__gt=0) | Q(watch_time_seconds__gt=0)
        ).order_by('-last_accessed_at')[:5]

        serializer = self.get_serializer(progress, many=True)
        return Response({
            'success': True,
            'data': serializer.data,
        })


class CertificateViewSet(viewsets.ReadOnlyModelViewSet):
    """ViewSet for user certificates (strictly scoped to current learner + public verify)."""

    queryset = Certificate.objects.all()
    serializer_class = CertificateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Certificate.objects.filter(user=self.request.user).select_related('course')

    @action(detail=True, methods=['get'], permission_classes=[permissions.AllowAny])
    def download(self, request, pk=None):
        """Download a freshly generated PDF certificate using its random certificate_id."""
        from django.http import HttpResponse
        from .pdf import generate_certificate_pdf

        certificate = Certificate.objects.select_related('user', 'course').filter(
            certificate_id=str(pk),
            is_revoked=False,
        ).first()
        if not certificate:
            return Response({
                'success': False,
                'error': {'code': 'not_found', 'message': 'Certificate not found or revoked'}
            }, status=status.HTTP_404_NOT_FOUND)

        pdf_bytes = generate_certificate_pdf(
            certificate_id=certificate.certificate_id,
            user_name=certificate.user.get_full_name() or 'MadhuTechSkills Learner',
            course_title=certificate.course.title,
            issued_at=certificate.issued_at,
            final_score=certificate.final_score,
            verification_url=certificate.get_verification_url(),
        )
        response = HttpResponse(pdf_bytes, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="{certificate.certificate_id}.pdf"'
        return response

    @action(detail=False, methods=['get'], permission_classes=[permissions.AllowAny])
    def verify(self, request):
        """Verify a certificate by its random certificate_id."""
        cert_id = request.query_params.get('certificate_id')
        if not cert_id:
            return Response({
                'success': False,
                'error': {'code': 'missing_id', 'message': 'certificate_id parameter required'}
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            certificate = Certificate.objects.select_related('user', 'course').get(certificate_id=cert_id, is_revoked=False)
            return Response({
                'success': True,
                'data': {
                    'id': certificate.id,
                    'valid': True,
                    'certificate_id': certificate.certificate_id,
                    'user_name': certificate.user.get_full_name() or 'MadhuTechSkills Learner',
                    'course_title': certificate.course.title,
                    'course_slug': certificate.course.slug,
                    'issued_at': certificate.issued_at,
                    'final_score': certificate.final_score,
                    'verification_url': certificate.get_verification_url(),
                    'download_url': f"/api/v1/courses/certificates/{certificate.certificate_id}/download/",
                }
            })
        except Certificate.DoesNotExist:
            return Response({
                'success': True,
                'data': {'valid': False, 'message': 'Certificate not found or revoked'}
            })


class LessonDoubtViewSet(viewsets.ModelViewSet):
    """Students submit and track doubts on lessons; instructors reply in Django Admin."""

    serializer_class = LessonDoubtSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        queryset = (
            LessonDoubt.objects.filter(user=self.request.user)
            .select_related('user', 'lesson', 'lesson__module__course', 'answered_by')
            .order_by('-created_at')
        )
        lesson_id = self.request.query_params.get('lesson')
        if lesson_id:
            queryset = queryset.filter(lesson_id=lesson_id)
        return queryset

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class CourseEnrollmentViewSet(viewsets.ReadOnlyModelViewSet):
    """ViewSet for course enrollments."""

    queryset = CourseEnrollment.objects.none()
    serializer_class = CourseEnrollmentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False) or not self.request.user.is_authenticated:
            return CourseEnrollment.objects.none()
        return CourseEnrollment.objects.filter(user=self.request.user).select_related('course')

    @action(detail=True, methods=['post'])
    def update_progress(self, request, pk=None):
        """Manually trigger progress update."""
        enrollment = self.get_object()
        enrollment.update_progress()
        return Response({
            'success': True,
            'data': CourseEnrollmentSerializer(enrollment).data,
        })
