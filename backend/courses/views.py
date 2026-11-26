"""
Views for Courses app.
"""

from rest_framework import status, viewsets, permissions, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Q, Count, Prefetch
from django.utils import timezone
from django.shortcuts import get_object_or_404

from .models import (
    Course, Module, Lesson, LessonResource,
    Quiz, QuizAttempt, UserProgress, Certificate, CourseEnrollment
)
from .serializers import (
    CourseListSerializer, CourseDetailSerializer, CourseCreateSerializer,
    ModuleSerializer, ModuleCreateSerializer,
    LessonSerializer, LessonCreateSerializer,
    LessonResourceSerializer,
    QuizSerializer, QuizDetailSerializer, QuizAttemptSerializer, QuizSubmitSerializer,
    UserProgressSerializer, CertificateSerializer, CourseEnrollmentSerializer,
)
from subscriptions.permissions import HasActiveSubscriptionOrPreview, IsInstructorOrAdmin


class CourseViewSet(viewsets.ModelViewSet):
    """
    ViewSet for course management.
    
    - List/Retrieve: Public (published courses only for non-authenticated)
    - Create/Update/Delete: Instructor/Admin only
    """
    
    queryset = Course.objects.all()
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'description', 'language', 'tags']
    ordering_fields = ['created_at', 'published_at', 'title', 'level']
    ordering = ['-published_at', '-created_at']
    lookup_field = 'slug'
    
    def get_queryset(self):
        queryset = Course.objects.select_related('instructor').prefetch_related('modules')
        
        user = self.request.user
        is_admin = user.is_authenticated and (user.is_staff or getattr(user, 'role', '') == 'admin')
        is_instructor = user.is_authenticated and getattr(user, 'role', '') == 'instructor'

        # Filter by published status for students / public
        if not is_admin:
            if is_instructor and self.request.query_params.get('mine') == 'true':
                queryset = queryset.filter(instructor=user)
            else:
                queryset = queryset.filter(is_published=True)
        
        # Filter by language
        language = self.request.query_params.get('language')
        if language:
            queryset = queryset.filter(language__iexact=language)
        
        # Filter by level
        level = self.request.query_params.get('level')
        if level:
            queryset = queryset.filter(level=level)
        
        # Filter by instructor
        instructor = self.request.query_params.get('instructor')
        if instructor:
            queryset = queryset.filter(instructor__id=instructor)
        
        # Filter by tag
        tag = self.request.query_params.get('tag')
        if tag:
            queryset = queryset.filter(tags__contains=[tag])
        
        return queryset
    
    def get_serializer_class(self):
        if self.action == 'list':
            return CourseListSerializer
        if self.action in ['create', 'update', 'partial_update']:
            return CourseCreateSerializer
        return CourseDetailSerializer
    
    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [permissions.IsAuthenticated(), IsInstructorOrAdmin()]
        return [permissions.AllowAny()]
    
    def perform_create(self, serializer):
        serializer.save(instructor=self.request.user)
    
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def enroll(self, request, slug=None):
        """Enroll current user in course."""
        course = self.get_object()
        
        # Check if already enrolled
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
        
        # Get lesson progress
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


class ModuleViewSet(viewsets.ModelViewSet):
    """ViewSet for module management."""
    
    queryset = Module.objects.all()
    serializer_class = ModuleSerializer
    permission_classes = [permissions.IsAuthenticated, IsInstructorOrAdmin]
    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['order']
    ordering = ['order']
    
    def get_queryset(self):
        user = self.request.user
        if user.is_staff or getattr(user, 'role', '') == 'admin':
            qs = Module.objects.all()
        else:
            qs = Module.objects.filter(course__instructor=user) | Module.objects.filter(course__instructor__isnull=True)
        course_id = self.request.query_params.get('course')
        if course_id:
            qs = qs.filter(course_id=course_id)
        return qs
    
    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return ModuleCreateSerializer
        return ModuleSerializer
    
    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.action == 'create':
            course_id = self.request.data.get('course')
            if course_id:
                context['course'] = get_object_or_404(Course, id=course_id)
        return context


class LessonViewSet(viewsets.ModelViewSet):
    """ViewSet for lesson management."""
    
    queryset = Lesson.objects.all()
    serializer_class = LessonSerializer
    permission_classes = [permissions.IsAuthenticated, IsInstructorOrAdmin]
    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['order']
    ordering = ['order']
    
    def get_queryset(self):
        user = self.request.user
        if user.is_staff or getattr(user, 'role', '') == 'admin':
            return Lesson.objects.all()
        return Lesson.objects.filter(module__course__instructor=user) | \
               Lesson.objects.filter(module__course__instructor__isnull=True)

    def get_permissions(self):
        if self.action in ['stream', 'progress']:
            return [permissions.IsAuthenticated()]
        return [permissions.IsAuthenticated(), IsInstructorOrAdmin()]
    
    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return LessonCreateSerializer
        return LessonSerializer
    
    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.action == 'create':
            module_id = self.request.data.get('module')
            if module_id:
                context['module'] = get_object_or_404(Module, id=module_id)
        return context
    
    @action(detail=True, methods=['get'], permission_classes=[permissions.IsAuthenticated, HasActiveSubscriptionOrPreview])
    def stream(self, request, pk=None):
        """Get signed streaming URL for lesson (with local testing fallback)."""
        lesson = self.get_object()
        
        if not lesson.hls_playlist_path:
            return Response({
                'success': False,
                'error': {'code': 'no_video', 'message': 'Video not available'}
            }, status=status.HTTP_404_NOT_FOUND)

        from django.conf import settings
        cf_key_id = getattr(settings, 'CLOUDFRONT_KEY_ID', '')
        cf_private_key = getattr(settings, 'CLOUDFRONT_PRIVATE_KEY', '')
        cf_domain = getattr(settings, 'CLOUDFRONT_DOMAIN', '')
        cloudfront_configured = bool(
            cf_key_id
            and '...' not in cf_key_id
            and cf_domain
            and cf_private_key
            and '-----BEGIN' in cf_private_key
            and '...' not in cf_private_key
        )

        if not cloudfront_configured:
            demo_streams = [
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
            ]
            return Response({
                'success': True,
                'data': {
                    'stream_url': demo_streams[lesson.id % len(demo_streams)],
                    'stream_type': 'video/mp4',
                    'expires_in_minutes': 120,
                }
            })

        from media_streaming.services import CloudFrontStreamSigner
        signer = CloudFrontStreamSigner(
            key_id=settings.CLOUDFRONT_KEY_ID,
            private_key_pem=settings.CLOUDFRONT_PRIVATE_KEY,
            domain=settings.CLOUDFRONT_DOMAIN
        )
        signed_url = signer.generate_signed_hls_url(lesson.hls_playlist_path)
        return Response({
            'success': True,
            'data': {
                'stream_url': signed_url,
                'stream_type': 'application/x-mpegURL',
                'expires_in_minutes': 120,
            }
        })
    
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def progress(self, request, pk=None):
        """Update playback progress."""
        lesson = self.get_object()
        position = request.data.get('position_seconds', 0)
        watch_time_delta = request.data.get('watch_time_delta', 0)
        
        progress, _ = UserProgress.objects.get_or_create(
            user=request.user,
            lesson=lesson
        )
        
        progress.update_position(position, watch_time_delta)
        
        # Update enrollment progress
        enrollment = CourseEnrollment.objects.filter(
            user=request.user, course=lesson.course
        ).first()
        if enrollment:
            enrollment.update_progress()
        
        return Response({
            'success': True,
            'data': UserProgressSerializer(progress).data,
        })


class LessonResourceViewSet(viewsets.ModelViewSet):
    """ViewSet for lesson resources."""
    
    queryset = LessonResource.objects.all()
    serializer_class = LessonResourceSerializer
    permission_classes = [permissions.IsAuthenticated, IsInstructorOrAdmin]
    
    def get_queryset(self):
        user = self.request.user
        if user.is_staff or getattr(user, 'role', '') == 'admin':
            return LessonResource.objects.all()
        return LessonResource.objects.filter(lesson__module__course__instructor=user)

    def get_permissions(self):
        if self.action == 'download':
            return [permissions.IsAuthenticated(), HasActiveSubscriptionOrPreview()]
        return [permissions.IsAuthenticated(), IsInstructorOrAdmin()]
    
    @action(detail=True, methods=['get'], permission_classes=[permissions.IsAuthenticated, HasActiveSubscriptionOrPreview])
    def download(self, request, pk=None):
        """Get signed download URL for resource (with local testing fallback)."""
        resource = self.get_object()
        from django.conf import settings

        aws_configured = bool(
            getattr(settings, 'AWS_STORAGE_BUCKET_NAME', '')
            and getattr(settings, 'AWS_ACCESS_KEY_ID', '')
            and 'your_' not in getattr(settings, 'AWS_ACCESS_KEY_ID', '')
        )

        if aws_configured:
            import boto3
            s3 = boto3.client('s3')
            url = s3.generate_presigned_url(
                'get_object',
                Params={'Bucket': settings.AWS_STORAGE_BUCKET_NAME, 'Key': resource.file_s3_key},
                ExpiresIn=3600
            )
            return Response({
                'success': True,
                'data': {'download_url': url}
            })

        # Local testing fallback: generate inline starter content payload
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


class QuizViewSet(viewsets.ModelViewSet):
    """ViewSet for quiz management and student quiz attempts."""
    
    queryset = Quiz.objects.all()
    serializer_class = QuizSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            if user.is_staff or getattr(user, 'role', '') == 'admin':
                return Quiz.objects.all()
            return Quiz.objects.filter(lesson__module__course__instructor=user)
        # Learners can access quizzes belonging to published courses
        return Quiz.objects.filter(lesson__module__course__is_published=True).select_related('lesson', 'lesson__module__course')

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [permissions.IsAuthenticated(), IsInstructorOrAdmin()]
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

        # Check object-level preview/subscription access cleanly
        if not quiz.lesson.is_preview and not request.user.has_active_subscription() and not request.user.is_staff and request.user.role != 'admin':
            return Response({
                'success': False,
                'error': {'code': 'subscription_required', 'message': 'Active subscription required for this quiz'}
            }, status=status.HTTP_403_FORBIDDEN)

        # Resume incomplete attempt if one exists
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
        
        # Check max attempts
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
    
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def submit(self, request, pk=None):
        """Submit quiz answers."""
        quiz = self.get_object()
        
        # Get latest attempt
        attempt = quiz.attempts.filter(user=request.user, completed_at__isnull=True).first()
        if not attempt:
            return Response({
                'success': False,
                'error': {'code': 'no_attempt', 'message': 'No active attempt found'}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        serializer = QuizSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        answers = serializer.validated_data['answers']
        time_spent = serializer.validated_data.get('time_spent_seconds', 0)
        
        # Calculate score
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
        attempt.time_spent_seconds = time_spent
        attempt.completed_at = timezone.now()
        attempt.save()
        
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


class UserProgressViewSet(viewsets.ReadOnlyModelViewSet):
    """ViewSet for user progress (read-only)."""
    
    serializer_class = UserProgressSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        return UserProgress.objects.filter(user=self.request.user).select_related(
            'lesson', 'lesson__module', 'lesson__module__course'
        )
    
    @action(detail=False, methods=['get'])
    def continue_watching(self, request):
        """Get lessons user was recently watching."""
        progress = self.get_queryset().filter(
            completed=False,
            last_position_seconds__gt=0
        ).order_by('-last_accessed_at')[:5]
        
        serializer = self.get_serializer(progress, many=True)
        return Response({
            'success': True,
            'data': serializer.data,
        })


class CertificateViewSet(viewsets.ReadOnlyModelViewSet):
    """ViewSet for certificates."""
    
    queryset = Certificate.objects.all()
    serializer_class = CertificateSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        if self.request.user.is_staff:
            return Certificate.objects.all().select_related('user', 'course')
        return Certificate.objects.filter(user=self.request.user).select_related('course')
    
    @action(detail=False, methods=['get'], permission_classes=[permissions.AllowAny])
    def verify(self, request):
        """Verify a certificate by ID."""
        cert_id = request.query_params.get('certificate_id')
        if not cert_id:
            return Response({
                'success': False,
                'error': {'code': 'missing_id', 'message': 'certificate_id parameter required'}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            certificate = Certificate.objects.get(certificate_id=cert_id, is_revoked=False)
            return Response({
                'success': True,
                'data': {
                    'valid': True,
                    'certificate_id': certificate.certificate_id,
                    'user_name': certificate.user.get_full_name(),
                    'course_title': certificate.course.title,
                    'issued_at': certificate.issued_at,
                    'final_score': certificate.final_score,
                }
            })
        except Certificate.DoesNotExist:
            return Response({
                'success': True,
                'data': {'valid': False, 'message': 'Certificate not found or revoked'}
            })


class CourseEnrollmentViewSet(viewsets.ReadOnlyModelViewSet):
    """ViewSet for course enrollments."""
    
    serializer_class = CourseEnrollmentSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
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