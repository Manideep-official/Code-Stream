"""
Serializers for Courses app.
"""

from rest_framework import serializers
from django.utils.translation import gettext_lazy as _

from .models import (
    Course, Module, Lesson, LessonResource,
    Quiz, QuizAttempt, UserProgress, Certificate, CourseEnrollment, LessonDoubt,
)


class LessonResourceSerializer(serializers.ModelSerializer):
    """Serializer for lesson resources."""
    
    download_url = serializers.SerializerMethodField()
    
    class Meta:
        model = LessonResource
        fields = [
            'id', 'title', 'file_size', 'file_type', 'order',
            'is_preview', 'download_url', 'created_at',
        ]
        read_only_fields = fields
    
    def get_download_url(self, obj):
        request = self.context.get('request')
        if request and hasattr(request, 'user') and request.user.is_authenticated:
            user = request.user
            if obj.is_preview or user.has_active_subscription():
                return f"/api/v1/courses/resources/{obj.id}/download/"
        return None


class LessonSerializer(serializers.ModelSerializer):
    """Serializer for lessons."""
    
    course_title = serializers.CharField(source='module.course.title', read_only=True)
    course_slug = serializers.CharField(source='module.course.slug', read_only=True)
    module_title = serializers.CharField(source='module.title', read_only=True)
    duration_display = serializers.SerializerMethodField()
    is_accessible = serializers.SerializerMethodField()
    progress = serializers.SerializerMethodField()
    resources = serializers.SerializerMethodField()
    quiz_id = serializers.SerializerMethodField()
    quiz_title = serializers.SerializerMethodField()
    
    class Meta:
        model = Lesson
        fields = [
            'id', 'module', 'module_title', 'course_title', 'course_slug',
            'title', 'slug', 'description', 'order',
            'duration_seconds', 'duration_display',
            'is_preview', 'is_published',
            'hls_playlist_path', 'poster_image_url',
            'code_snippets', 'notes',
            'is_accessible', 'progress',
            'resources', 'quiz_id', 'quiz_title',
            'created_at', 'updated_at',
        ]
        read_only_fields = fields

    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Enforce OTT paywall on protected lesson payloads
        if not data.get('is_accessible'):
            data['hls_playlist_path'] = ''
            data['code_snippets'] = []
            data['notes'] = ''
            data['resources'] = []
        return data

    def get_quiz_id(self, obj):
        return obj.quiz.id if hasattr(obj, 'quiz') and obj.quiz else None

    def get_quiz_title(self, obj):
        return obj.quiz.title if hasattr(obj, 'quiz') and obj.quiz else None

    def get_resources(self, obj):
        attached = obj.attached_resources.all()
        if attached.exists():
            return LessonResourceSerializer(attached, many=True, context=self.context).data
        return obj.resources or []
    
    def get_duration_display(self, obj):
        """Format duration as HH:MM:SS."""
        hours = obj.duration_seconds // 3600
        minutes = (obj.duration_seconds % 3600) // 60
        seconds = obj.duration_seconds % 60
        if hours > 0:
            return f"{hours}:{minutes:02d}:{seconds:02d}"
        return f"{minutes}:{seconds:02d}"
    
    def get_is_accessible(self, obj):
        if obj.is_preview:
            return True
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return request.user.has_active_subscription()
    
    def get_progress(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        
        try:
            progress = obj.user_progress.get(user=request.user)
            return {
                'completed': progress.completed,
                'completion_percentage': progress.completion_percentage,
                'last_position_seconds': progress.last_position_seconds,
                'watch_time_seconds': progress.watch_time_seconds,
                'last_accessed_at': progress.last_accessed_at,
            }
        except UserProgress.DoesNotExist:
            return None


class ModuleSerializer(serializers.ModelSerializer):
    """Serializer for modules (published lessons only)."""
    
    lessons = serializers.SerializerMethodField()
    lesson_count = serializers.IntegerField(source='get_lesson_count', read_only=True)
    duration_seconds = serializers.IntegerField(source='get_duration_seconds', read_only=True)
    
    class Meta:
        model = Module
        fields = [
            'id', 'course', 'title', 'slug', 'description', 'order',
            'is_preview', 'lesson_count', 'duration_seconds',
            'lessons',
            'created_at', 'updated_at',
        ]
        read_only_fields = fields

    def get_lessons(self, obj):
        published_lessons = obj.lessons.filter(is_published=True).order_by('order')
        return LessonSerializer(published_lessons, many=True, context=self.context).data


class CourseListSerializer(serializers.ModelSerializer):
    """Serializer for course list view (lightweight)."""
    
    instructor_name = serializers.CharField(source='instructor.get_full_name', read_only=True)
    module_count = serializers.SerializerMethodField()
    lesson_count = serializers.IntegerField(source='total_lessons', read_only=True)
    duration_display = serializers.SerializerMethodField()
    is_enrolled = serializers.SerializerMethodField()
    progress_percentage = serializers.SerializerMethodField()
    
    class Meta:
        model = Course
        fields = [
            'id', 'title', 'slug', 'language', 'short_description',
            'thumbnail_url', 'level', 'instructor_name',
            'module_count', 'lesson_count', 'total_lessons',
            'total_duration_seconds', 'duration_display',
            'tags', 'is_published', 'published_at',
            'is_enrolled', 'progress_percentage',
        ]
        read_only_fields = fields
    
    def get_module_count(self, obj):
        return obj.modules.count()
    
    def get_duration_display(self, obj):
        hours = obj.total_duration_seconds // 3600
        minutes = (obj.total_duration_seconds % 3600) // 60
        if hours > 0:
            return f"{hours}h {minutes}m"
        return f"{minutes}m"
    
    def get_is_enrolled(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return obj.enrollments.filter(user=request.user).exists()
    
    def get_progress_percentage(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return 0
        try:
            enrollment = obj.enrollments.get(user=request.user)
            return enrollment.completion_percentage
        except CourseEnrollment.DoesNotExist:
            return 0


class CourseDetailSerializer(CourseListSerializer):
    """Serializer for course detail view (includes modules)."""
    
    modules = ModuleSerializer(many=True, read_only=True)
    prerequisites = serializers.JSONField(read_only=True)
    learning_outcomes = serializers.JSONField(read_only=True)
    instructor = serializers.IntegerField(source='instructor_id', read_only=True)
    
    class Meta(CourseListSerializer.Meta):
        fields = CourseListSerializer.Meta.fields + [
            'instructor', 'description', 'preview_video_url', 'estimated_duration_hours',
            'prerequisites', 'learning_outcomes', 'modules',
            'meta_title', 'meta_description',
            'created_at', 'updated_at',
        ]


class QuizSerializer(serializers.ModelSerializer):
    """Serializer for quizzes (without correct answers)."""
    
    lesson_title = serializers.CharField(source='lesson.title', read_only=True)
    course_slug = serializers.CharField(source='lesson.module.course.slug', read_only=True)
    course_title = serializers.CharField(source='lesson.module.course.title', read_only=True)
    question_count = serializers.SerializerMethodField()
    user_attempts_count = serializers.SerializerMethodField()
    user_best_score = serializers.SerializerMethodField()
    user_passed = serializers.SerializerMethodField()
    
    class Meta:
        model = Quiz
        fields = [
            'id', 'lesson', 'lesson_title', 'course_slug', 'course_title',
            'title', 'description',
            'question_count', 'passing_score', 'time_limit_minutes',
            'max_attempts', 'randomize_questions',
            'user_attempts_count', 'user_best_score', 'user_passed',
        ]
        read_only_fields = fields
    
    def get_question_count(self, obj):
        return len(obj.questions) if obj.questions else 0

    def _user_attempts(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        return obj.attempts.filter(user=request.user, completed_at__isnull=False)

    def get_user_attempts_count(self, obj):
        qs = self._user_attempts(obj)
        return qs.count() if qs is not None else 0

    def get_user_best_score(self, obj):
        qs = self._user_attempts(obj)
        if qs is None or not qs.exists():
            return None
        return qs.order_by('-score').first().score

    def get_user_passed(self, obj):
        qs = self._user_attempts(obj)
        return qs.filter(passed=True).exists() if qs is not None else False


class QuizDetailSerializer(QuizSerializer):
    """Serializer for quiz detail (includes questions without answers)."""
    
    questions = serializers.SerializerMethodField()
    
    class Meta(QuizSerializer.Meta):
        fields = QuizSerializer.Meta.fields + ['questions']
    
    def get_questions(self, obj):
        """Return questions without correct answers."""
        questions = []
        for q in obj.questions:
            q_copy = q.copy()
            # Remove correct answer
            q_copy.pop('correct_answer', None)
            q_copy.pop('explanation', None)
            questions.append(q_copy)
        return questions


class QuizAttemptSerializer(serializers.ModelSerializer):
    """Serializer for quiz attempts."""
    
    quiz_title = serializers.CharField(source='quiz.title', read_only=True)
    
    class Meta:
        model = QuizAttempt
        fields = [
            'id', 'quiz', 'quiz_title', 'answers', 'score', 'passed',
            'time_spent_seconds', 'started_at', 'completed_at',
        ]
        read_only_fields = fields


class QuizSubmitSerializer(serializers.Serializer):
    """Serializer for submitting quiz answers."""
    
    answers = serializers.JSONField(required=True)
    time_spent_seconds = serializers.IntegerField(required=False, default=0)


class UserProgressSerializer(serializers.ModelSerializer):
    """Serializer for user progress."""
    
    lesson_title = serializers.CharField(source='lesson.title', read_only=True)
    lesson_order = serializers.IntegerField(source='lesson.order', read_only=True)
    lesson_duration_seconds = serializers.IntegerField(source='lesson.duration_seconds', read_only=True)
    lesson_poster_url = serializers.CharField(source='lesson.poster_image_url', read_only=True)
    module_title = serializers.CharField(source='lesson.module.title', read_only=True)
    course_title = serializers.CharField(source='lesson.module.course.title', read_only=True)
    course_slug = serializers.CharField(source='lesson.module.course.slug', read_only=True)
    
    class Meta:
        model = UserProgress
        fields = [
            'id', 'lesson', 'lesson_title', 'lesson_order',
            'lesson_duration_seconds', 'lesson_poster_url',
            'module_title', 'course_title', 'course_slug',
            'completed', 'completed_at', 'last_position_seconds',
            'watch_time_seconds', 'completion_percentage', 'last_accessed_at',
        ]
        read_only_fields = fields


class CertificateSerializer(serializers.ModelSerializer):
    """Serializer for certificates."""
    
    course_title = serializers.CharField(source='course.title', read_only=True)
    course_slug = serializers.CharField(source='course.slug', read_only=True)
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    verification_url = serializers.SerializerMethodField()
    download_url = serializers.SerializerMethodField()
    
    class Meta:
        model = Certificate
        fields = [
            'id', 'certificate_id', 'course', 'course_slug', 'course_title',
            'user_name', 'issued_at', 'expires_at', 'is_revoked',
            'final_score', 'verification_url', 'download_url',
        ]
        read_only_fields = fields
    
    def get_verification_url(self, obj):
        return obj.get_verification_url()

    def get_download_url(self, obj):
        return f"/api/v1/courses/certificates/{obj.certificate_id}/download/"


class CourseEnrollmentSerializer(serializers.ModelSerializer):
    """Serializer for course enrollments."""
    
    course = CourseListSerializer(read_only=True)
    
    class Meta:
        model = CourseEnrollment
        fields = [
            'id', 'course', 'enrolled_at', 'completed_at',
            'last_accessed_at', 'lessons_completed', 'total_lessons',
            'completion_percentage',
        ]
        read_only_fields = fields


class LessonDoubtSerializer(serializers.ModelSerializer):
    """Serializer for student doubts/questions on a lesson."""

    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    lesson_title = serializers.CharField(source='lesson.title', read_only=True)
    course_title = serializers.CharField(source='lesson.module.course.title', read_only=True)
    answered_by_name = serializers.SerializerMethodField()

    class Meta:
        model = LessonDoubt
        fields = [
            'id', 'lesson', 'lesson_title', 'course_title', 'user_name',
            'question', 'answer', 'status', 'answered_by_name',
            'answered_at', 'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'lesson_title', 'course_title', 'user_name',
            'answer', 'status', 'answered_by_name', 'answered_at',
            'created_at', 'updated_at',
        ]

    def get_answered_by_name(self, obj):
        if not obj.answered_by:
            return None
        return obj.answered_by.get_full_name() or 'Instructor'

    def validate_question(self, value):
        cleaned = (value or '').strip()
        if len(cleaned) < 5:
            raise serializers.ValidationError('Please describe your doubt in at least 5 characters.')
        return cleaned