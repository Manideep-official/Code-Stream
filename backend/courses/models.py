"""
Course models for CodeStream.

Defines the curriculum hierarchy: Course -> Module -> Lesson
Plus Quiz, Progress tracking, and Certificates.
"""

from django.db import models
from django.conf import settings
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.urls import reverse


class Course(models.Model):
    """
    Top-level course (e.g., "Python Fundamentals", "C Programming").
    """
    
    class Level(models.TextChoices):
        BEGINNER = 'beginner', _('Beginner')
        INTERMEDIATE = 'intermediate', _('Intermediate')
        ADVANCED = 'advanced', _('Advanced')
    
    title = models.CharField(_('title'), max_length=255, db_index=True)
    slug = models.SlugField(_('slug'), max_length=255, unique=True)
    
    language = models.CharField(
        _('programming language'),
        max_length=50,
        db_index=True,
        help_text=_('Primary language: Python, JavaScript, C, Java, etc.')
    )
    
    description = models.TextField(_('description'))
    short_description = models.CharField(_('short description'), max_length=500, blank=True)
    
    thumbnail_url = models.URLField(_('thumbnail URL'), blank=True)
    preview_video_url = models.URLField(_('preview video URL'), blank=True)
    
    level = models.CharField(
        _('difficulty level'),
        max_length=20,
        choices=Level.choices,
        default=Level.BEGINNER,
        db_index=True,
    )
    
    instructor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='authored_courses',
        verbose_name=_('instructor'),
        limit_choices_to={'role__in': ['instructor', 'admin']},
    )
    
    # Metadata
    estimated_duration_hours = models.PositiveIntegerField(_('estimated duration (hours)'), default=0)
    total_lessons = models.PositiveIntegerField(_('total lessons'), default=0)
    total_duration_seconds = models.PositiveIntegerField(_('total duration (seconds)'), default=0)
    
    # Tags for filtering
    tags = models.JSONField(_('tags'), default=list, blank=True)
    prerequisites = models.JSONField(_('prerequisites'), default=list, blank=True)
    learning_outcomes = models.JSONField(_('learning outcomes'), default=list, blank=True)
    
    # Publishing
    is_published = models.BooleanField(_('published'), default=False, db_index=True)
    published_at = models.DateTimeField(_('published at'), null=True, blank=True)
    
    # SEO
    meta_title = models.CharField(_('meta title'), max_length=60, blank=True)
    meta_description = models.CharField(_('meta description'), max_length=160, blank=True)
    
    # Timestamps
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)
    updated_at = models.DateTimeField(_('updated at'), auto_now=True)
    
    class Meta:
        db_table = 'courses'
        verbose_name = _('course')
        verbose_name_plural = _('courses')
        ordering = ['-published_at', '-created_at']
        indexes = [
            models.Index(fields=['language', 'is_published']),
            models.Index(fields=['level', 'is_published']),
            models.Index(fields=['instructor', 'is_published']),
        ]
    
    def __str__(self):
        return self.title
    
    def get_absolute_url(self):
        return reverse('course-detail', kwargs={'slug': self.slug})
    
    def save(self, *args, **kwargs):
        if self.is_published and not self.published_at:
            self.published_at = timezone.now()
        super().save(*args, **kwargs)
    
    def update_counts(self):
        """Update lesson and duration counts (published lessons only)."""
        published_lessons = Lesson.objects.filter(
            module__course=self,
            is_published=True,
        )
        self.total_lessons = published_lessons.count()
        self.total_duration_seconds = sum(l.duration_seconds for l in published_lessons)
        self.save(update_fields=['total_lessons', 'total_duration_seconds', 'updated_at'])


class Module(models.Model):
    """
    Module within a course (e.g., "Variables & Data Types", "Control Flow").
    """
    
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name='modules',
        verbose_name=_('course'),
    )
    title = models.CharField(_('title'), max_length=255)
    slug = models.SlugField(_('slug'), max_length=255)
    description = models.TextField(_('description'), blank=True)
    order = models.PositiveIntegerField(_('order'), default=0)
    
    # Optional: module-level preview
    is_preview = models.BooleanField(_('preview module'), default=False)
    
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)
    updated_at = models.DateTimeField(_('updated at'), auto_now=True)
    
    class Meta:
        db_table = 'modules'
        verbose_name = _('module')
        verbose_name_plural = _('modules')
        ordering = ['order', 'created_at']
        unique_together = [['course', 'slug'], ['course', 'order']]
        indexes = [
            models.Index(fields=['course', 'order']),
        ]
    
    def __str__(self):
        return f"{self.course.title} - {self.title}"
    
    def get_lesson_count(self):
        return self.lessons.filter(is_published=True).count()
    
    def get_duration_seconds(self):
        return sum(l.duration_seconds for l in self.lessons.filter(is_published=True))


class Lesson(models.Model):
    """
    Individual lesson within a module.
    """
    
    module = models.ForeignKey(
        Module,
        on_delete=models.CASCADE,
        related_name='lessons',
        verbose_name=_('module'),
    )
    title = models.CharField(_('title'), max_length=255)
    slug = models.SlugField(_('slug'), max_length=255)
    description = models.TextField(_('description'), blank=True)
    
    # Content
    order = models.PositiveIntegerField(_('order'), default=0)
    duration_seconds = models.PositiveIntegerField(_('duration (seconds)'), default=0)
    
    # Video (HLS streaming)
    video_s3_key = models.CharField(
        _('video S3 key'),
        max_length=500,
        blank=True,
        help_text=_('Raw video file in S3 (master)')
    )
    hls_playlist_path = models.CharField(
        _('HLS playlist path'),
        max_length=500,
        blank=True,
        help_text=_('Path to master.m3u8 on CloudFront')
    )
    poster_image_url = models.URLField(_('poster image URL'), blank=True)
    
    # Preview flag - free lessons accessible without subscription
    is_preview = models.BooleanField(_('free preview'), default=False)
    
    # Additional resources
    code_snippets = models.JSONField(_('code snippets'), default=list, blank=True)
    resources = models.JSONField(_('downloadable resources'), default=list, blank=True)
    notes = models.TextField(_('instructor notes'), blank=True)
    
    # Publishing
    is_published = models.BooleanField(_('published'), default=False)
    
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)
    updated_at = models.DateTimeField(_('updated at'), auto_now=True)
    
    class Meta:
        db_table = 'lessons'
        verbose_name = _('lesson')
        verbose_name_plural = _('lessons')
        ordering = ['order', 'created_at']
        unique_together = [['module', 'slug'], ['module', 'order']]
        indexes = [
            models.Index(fields=['module', 'order']),
            models.Index(fields=['module', 'is_preview']),
            models.Index(fields=['is_published', 'is_preview']),
        ]
    
    def __str__(self):
        return f"{self.module} - {self.title}"
    
    @property
    def course(self):
        return self.module.course
    
    def get_stream_url(self):
        """Get stream path or configured Bunny CDN URL."""
        if not self.hls_playlist_path:
            return None
        domain = getattr(settings, 'BUNNY_CDN_HOSTNAME', '')
        if domain and 'your_' not in domain and 'example.com' not in domain:
            return f"https://{domain.rstrip('/')}/{self.hls_playlist_path.lstrip('/')}"
        return f"/api/v1/media/local-stream/{self.id}/"


class LessonResource(models.Model):
    """
    Downloadable resource attached to a lesson (starter code, cheat sheets, etc.).
    """
    
    lesson = models.ForeignKey(
        Lesson,
        on_delete=models.CASCADE,
        related_name='attached_resources',
        verbose_name=_('lesson'),
    )
    title = models.CharField(_('title'), max_length=255)
    file_s3_key = models.CharField(_('file S3 key'), max_length=500)
    file_size = models.PositiveIntegerField(_('file size (bytes)'), default=0)
    file_type = models.CharField(_('file type'), max_length=50, blank=True)
    order = models.PositiveIntegerField(_('order'), default=0)
    is_preview = models.BooleanField(_('free preview'), default=False)
    
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)
    
    class Meta:
        db_table = 'lesson_resources'
        verbose_name = _('lesson resource')
        verbose_name_plural = _('lesson resources')
        ordering = ['order', 'created_at']
    
    def __str__(self):
        return f"{self.lesson} - {self.title}"


class Quiz(models.Model):
    """
    Quiz associated with a lesson.
    """
    
    lesson = models.OneToOneField(
        Lesson,
        on_delete=models.CASCADE,
        related_name='quiz',
        verbose_name=_('lesson'),
    )
    title = models.CharField(_('title'), max_length=255, blank=True)
    description = models.TextField(_('description'), blank=True)
    
    # Questions stored as JSON
    questions = models.JSONField(
        _('questions'),
        default=list,
        help_text=_('Array of question objects with type, text, options, correct_answer')
    )
    
    passing_score = models.PositiveIntegerField(_('passing score (%)'), default=70)
    time_limit_minutes = models.PositiveIntegerField(_('time limit (minutes)'), default=0)  # 0 = no limit
    max_attempts = models.PositiveIntegerField(_('max attempts'), default=3)
    randomize_questions = models.BooleanField(_('randomize questions'), default=False)
    
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)
    updated_at = models.DateTimeField(_('updated at'), auto_now=True)
    
    class Meta:
        db_table = 'quizzes'
        verbose_name = _('quiz')
        verbose_name_plural = _('quizzes')
    
    def __str__(self):
        return f"Quiz: {self.lesson.title}"


class QuizAttempt(models.Model):
    """
    Record of a user's quiz attempt.
    """
    
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='quiz_attempts',
        verbose_name=_('user'),
    )
    quiz = models.ForeignKey(
        Quiz,
        on_delete=models.CASCADE,
        related_name='attempts',
        verbose_name=_('quiz'),
    )
    answers = models.JSONField(_('answers'), default=dict)
    score = models.PositiveIntegerField(_('score (%)'), default=0)
    passed = models.BooleanField(_('passed'), default=False)
    time_spent_seconds = models.PositiveIntegerField(_('time spent (seconds)'), default=0)
    started_at = models.DateTimeField(_('started at'), auto_now_add=True)
    completed_at = models.DateTimeField(_('completed at'), null=True, blank=True)
    
    class Meta:
        db_table = 'quiz_attempts'
        verbose_name = _('quiz attempt')
        verbose_name_plural = _('quiz attempts')
        ordering = ['-started_at']
        indexes = [
            models.Index(fields=['user', 'quiz']),
            models.Index(fields=['quiz', 'passed']),
        ]
    
    def __str__(self):
        return f"{self.user} - {self.quiz} ({self.score}%)"


class UserProgress(models.Model):
    """
    Track user's progress through lessons.
    """
    
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='progress',
        verbose_name=_('user'),
    )
    lesson = models.ForeignKey(
        Lesson,
        on_delete=models.CASCADE,
        related_name='user_progress',
        verbose_name=_('lesson'),
    )
    
    # Progress tracking
    completed = models.BooleanField(_('completed'), default=False)
    completed_at = models.DateTimeField(_('completed at'), null=True, blank=True)
    last_position_seconds = models.PositiveIntegerField(_('last position (seconds)'), default=0)
    watch_time_seconds = models.PositiveIntegerField(_('total watch time (seconds)'), default=0)
    completion_percentage = models.PositiveIntegerField(_('completion %'), default=0)
    
    # Last accessed
    last_accessed_at = models.DateTimeField(_('last accessed'), auto_now=True)
    
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)
    updated_at = models.DateTimeField(_('updated at'), auto_now=True)
    
    class Meta:
        db_table = 'user_progress'
        verbose_name = _('user progress')
        verbose_name_plural = _('user progress')
        unique_together = [['user', 'lesson']]
        indexes = [
            models.Index(fields=['user', 'completed']),
            models.Index(fields=['user', 'lesson']),
            models.Index(fields=['user', 'last_accessed_at']),
        ]
    
    def __str__(self):
        status = "✓" if self.completed else f"{self.completion_percentage}%"
        return f"{self.user} - {self.lesson} ({status})"
    
    def mark_completed(self):
        """Mark lesson as completed."""
        self.completed = True
        self.completed_at = timezone.now()
        self.completion_percentage = 100
        self.save(update_fields=['completed', 'completed_at', 'completion_percentage', 'updated_at'])

    def required_watch_seconds(self, duration_override=0):
        """Minimum real watched seconds required to complete this lesson (90% of duration)."""
        lesson_duration = duration_override or (self.lesson.duration_seconds if self.lesson else 0) or 0
        if lesson_duration <= 0:
            return 1
        return max(1, int(lesson_duration * 0.90))

    def can_complete(self, duration_override=0):
        """Return True only when the learner has genuinely watched the required timeline."""
        if self.completed:
            return True
        lesson_duration = duration_override or (self.lesson.duration_seconds if self.lesson else 0) or 0
        required = self.required_watch_seconds(lesson_duration)
        if lesson_duration > 0:
            return self.watch_time_seconds >= required and self.last_position_seconds >= required
        return self.watch_time_seconds >= required

    def update_position(self, position_seconds, watch_time_delta=0):
        """Update playback position and only count genuine watched timeline toward completion."""
        try:
            pos = max(0, int(float(position_seconds or 0)))
        except (TypeError, ValueError):
            pos = self.last_position_seconds
        try:
            delta = max(0, min(int(float(watch_time_delta or 0)), 300))
        except (TypeError, ValueError):
            delta = 0

        self.last_position_seconds = pos
        if delta:
            self.watch_time_seconds += delta

        update_fields = [
            'last_position_seconds', 'watch_time_seconds',
            'completion_percentage', 'updated_at',
        ]
        # Completion percentage is strictly bounded by real watched seconds (prevents scrubbing to 100%)
        lesson_duration = self.lesson.duration_seconds if self.lesson else 0
        if lesson_duration > 0:
            watched_ratio = min(self.watch_time_seconds, pos) / lesson_duration
            pct = int(watched_ratio * 100)
            self.completion_percentage = max(self.completion_percentage, min(pct, 99 if not self.completed else 100))
            if self.can_complete(lesson_duration) and not self.completed:
                self.completed = True
                self.completed_at = timezone.now()
                self.completion_percentage = 100
                update_fields.extend(['completed', 'completed_at'])

        self.save(update_fields=update_fields)


class Certificate(models.Model):
    """
    Course completion certificate.
    """
    
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='certificates',
        verbose_name=_('user'),
    )
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name='certificates',
        verbose_name=_('course'),
    )
    
    # Unique verification ID
    certificate_id = models.CharField(_('certificate ID'), max_length=50, unique=True, db_index=True)
    
    # Verification URL
    verification_url = models.URLField(_('verification URL'), blank=True)
    
    # PDF file
    pdf_s3_key = models.CharField(_('PDF S3 key'), max_length=500, blank=True)
    
    # Metadata
    issued_at = models.DateTimeField(_('issued at'), auto_now_add=True)
    expires_at = models.DateTimeField(_('expires at'), null=True, blank=True)
    is_revoked = models.BooleanField(_('revoked'), default=False)
    
    # Grade/Score
    final_score = models.PositiveIntegerField(_('final score (%)'), default=100)
    
    class Meta:
        db_table = 'certificates'
        verbose_name = _('certificate')
        verbose_name_plural = _('certificates')
        ordering = ['-issued_at']
        indexes = [
            models.Index(fields=['user', 'course']),
            models.Index(fields=['certificate_id']),
        ]
    
    def __str__(self):
        return f"Certificate {self.certificate_id} - {self.user} - {self.course}"
    
    def get_verification_url(self):
        if self.verification_url:
            return self.verification_url
        return f"{settings.FRONTEND_URL.rstrip('/')}/verify/{self.certificate_id}"


class CourseEnrollment(models.Model):
    """
    Track user enrollment in courses.
    """
    
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='enrollments',
        verbose_name=_('user'),
    )
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name='enrollments',
        verbose_name=_('course'),
    )
    
    enrolled_at = models.DateTimeField(_('enrolled at'), auto_now_add=True)
    completed_at = models.DateTimeField(_('completed at'), null=True, blank=True)
    last_accessed_at = models.DateTimeField(_('last accessed'), auto_now=True)
    updated_at = models.DateTimeField(_('updated at'), auto_now=True)
    
    # Progress summary
    lessons_completed = models.PositiveIntegerField(_('lessons completed'), default=0)
    total_lessons = models.PositiveIntegerField(_('total lessons'), default=0)
    completion_percentage = models.PositiveIntegerField(_('completion %'), default=0)
    
    class Meta:
        db_table = 'course_enrollments'
        verbose_name = _('course enrollment')
        verbose_name_plural = _('course enrollments')
        unique_together = [['user', 'course']]
        indexes = [
            models.Index(fields=['user', 'completed_at']),
            models.Index(fields=['course', 'enrolled_at']),
        ]
    
    def __str__(self):
        return f"{self.user} enrolled in {self.course}"
    
    def update_progress(self):
        """Update enrollment progress from published lessons and auto-issue certificate on full completion."""
        import uuid

        progress = self.user.progress.filter(
            lesson__module__course=self.course,
            lesson__is_published=True,
        )
        self.total_lessons = Lesson.objects.filter(
            module__course=self.course,
            is_published=True,
        ).count()
        self.lessons_completed = progress.filter(completed=True).count()
        if self.total_lessons > 0:
            self.completion_percentage = min(int((self.lessons_completed / self.total_lessons) * 100), 100)
        else:
            self.completion_percentage = 0

        if self.total_lessons > 0 and self.completion_percentage == 100:
            # Verify all quizzes in this course (if any) have at least one passing attempt
            course_quizzes = Quiz.objects.filter(
                lesson__module__course=self.course,
                lesson__is_published=True,
            )
            quizzes_passed = True
            scores = []
            for quiz in course_quizzes:
                best = quiz.attempts.filter(user=self.user, passed=True).order_by('-score').first()
                if not best:
                    quizzes_passed = False
                    break
                scores.append(best.score)

            if quizzes_passed:
                if not self.completed_at:
                    self.completed_at = timezone.now()

                if not Certificate.objects.filter(user=self.user, course=self.course, is_revoked=False).exists():
                    lang_code = (self.course.language or 'DEV')[:3].upper()
                    cert_id = f"CS-{lang_code}-{uuid.uuid4().hex[:8].upper()}"
                    final_score = round(sum(scores) / len(scores)) if scores else 100
                    cert = Certificate.objects.create(
                        user=self.user,
                        course=self.course,
                        certificate_id=cert_id,
                        verification_url=f"{settings.FRONTEND_URL.rstrip('/')}/verify/{cert_id}",
                        final_score=final_score,
                    )
                    try:
                        from .tasks import send_certificate_email
                        send_certificate_email.delay(cert.id)
                    except Exception:
                        pass

        self.save(update_fields=[
            'lessons_completed', 'total_lessons',
            'completion_percentage', 'completed_at', 'updated_at',
        ])


class LessonDoubt(models.Model):
    """Student Q&A / doubt submitted on a lesson, answerable via Django Admin."""

    class Status(models.TextChoices):
        OPEN = 'open', _('Pending Reply')
        ANSWERED = 'answered', _('Answered')

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='lesson_doubts',
    )
    lesson = models.ForeignKey(
        Lesson,
        on_delete=models.CASCADE,
        related_name='doubts',
    )
    question = models.TextField(max_length=2000)
    answer = models.TextField(blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.OPEN,
        db_index=True,
    )
    answered_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='answered_doubts',
    )
    answered_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lesson_doubts'
        verbose_name = _('lesson doubt')
        verbose_name_plural = _('lesson doubts')
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'lesson', '-created_at']),
            models.Index(fields=['status', '-created_at']),
        ]

    def __str__(self):
        return f"{self.user} on {self.lesson} ({self.status})"