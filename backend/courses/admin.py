"""
Admin configuration for Courses app.
"""

from django.contrib import admin
from django.utils.translation import gettext_lazy as _

from .models import (
    Course, Module, Lesson, LessonResource,
    Quiz, QuizAttempt, UserProgress, Certificate, CourseEnrollment, LessonDoubt,
)


class ModuleInline(admin.TabularInline):
    model = Module
    extra = 1
    fields = ['title', 'slug', 'order', 'is_preview']
    ordering = ['order']
    show_change_link = True


class LessonInline(admin.TabularInline):
    model = Lesson
    extra = 1
    fields = ['title', 'slug', 'order', 'duration_seconds', 'is_preview', 'is_published']
    ordering = ['order']
    show_change_link = True


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = [
        'title', 'language', 'level', 'instructor',
        'total_lessons', 'total_duration_display',
        'is_published', 'published_at', 'created_at',
    ]
    list_filter = ['language', 'level', 'is_published', 'instructor']
    search_fields = ['title', 'slug', 'description', 'language', 'tags']
    prepopulated_fields = {'slug': ('title',)}
    readonly_fields = [
        'total_lessons', 'total_duration_seconds', 'published_at',
        'created_at', 'updated_at',
    ]
    filter_horizontal = []
    raw_id_fields = ['instructor']
    inlines = [ModuleInline]
    
    fieldsets = (
        (None, {'fields': ('title', 'slug', 'language', 'description', 'short_description')}),
        (_('Media'), {'fields': ('thumbnail_url', 'preview_video_url')}),
        (_('Classification'), {'fields': ('level', 'instructor', 'tags', 'prerequisites', 'learning_outcomes')}),
        (_('Publishing'), {'fields': ('is_published', 'published_at')}),
        (_('Statistics'), {'fields': ('estimated_duration_hours', 'total_lessons', 'total_duration_seconds')}),
        (_('SEO'), {'fields': ('meta_title', 'meta_description')}),
        (_('Timestamps'), {'fields': ('created_at', 'updated_at')}),
    )
    
    def total_duration_display(self, obj):
        hours = obj.total_duration_seconds // 3600
        minutes = (obj.total_duration_seconds % 3600) // 60
        return f"{hours}h {minutes}m"
    total_duration_display.short_description = _('Total Duration')
    
    actions = ['publish_courses', 'unpublish_courses']
    
    @admin.action(description=_('Publish selected courses'))
    def publish_courses(self, request, queryset):
        updated = queryset.filter(is_published=False).update(is_published=True)
        self.message_user(request, f"Published {updated} courses")
    
    @admin.action(description=_('Unpublish selected courses'))
    def unpublish_courses(self, request, queryset):
        updated = queryset.filter(is_published=True).update(is_published=False)
        self.message_user(request, f"Unpublished {updated} courses")


@admin.register(Module)
class ModuleAdmin(admin.ModelAdmin):
    list_display = ['title', 'course', 'order', 'is_preview', 'lesson_count', 'created_at']
    list_filter = ['course', 'is_preview']
    search_fields = ['title', 'slug', 'course__title']
    prepopulated_fields = {'slug': ('title',)}
    raw_id_fields = ['course']
    inlines = [LessonInline]
    ordering = ['course', 'order']
    
    def lesson_count(self, obj):
        return obj.lessons.count()
    lesson_count.short_description = _('Lessons')


@admin.register(Lesson)
class LessonAdmin(admin.ModelAdmin):
    list_display = [
        'title', 'module', 'order', 'duration_display',
        'is_preview', 'is_published', 'has_video', 'created_at',
    ]
    list_filter = ['module__course', 'is_preview', 'is_published']
    search_fields = ['title', 'slug', 'module__title', 'module__course__title']
    prepopulated_fields = {'slug': ('title',)}
    raw_id_fields = ['module']
    ordering = ['module__course', 'module', 'order']
    
    fieldsets = (
        (None, {'fields': ('module', 'title', 'slug', 'description', 'order')}),
        (_('Video'), {'fields': ('duration_seconds', 'video_s3_key', 'hls_playlist_path', 'poster_image_url', 'is_preview')}),
        (_('Content'), {'fields': ('code_snippets', 'resources', 'notes', 'is_published')}),
        (_('Timestamps'), {'fields': ('created_at', 'updated_at')}),
    )
    readonly_fields = ['created_at', 'updated_at']
    
    def duration_display(self, obj):
        hours = obj.duration_seconds // 3600
        minutes = (obj.duration_seconds % 3600) // 60
        seconds = obj.duration_seconds % 60
        if hours > 0:
            return f"{hours}:{minutes:02d}:{seconds:02d}"
        return f"{minutes}:{seconds:02d}"
    duration_display.short_description = _('Duration')
    
    def has_video(self, obj):
        return bool(obj.hls_playlist_path or obj.video_s3_key)
    has_video.boolean = True
    has_video.short_description = _('Has Video')


@admin.register(LessonResource)
class LessonResourceAdmin(admin.ModelAdmin):
    list_display = ['title', 'lesson', 'file_type', 'file_size_display', 'is_preview', 'created_at']
    list_filter = ['lesson__module__course', 'is_preview', 'file_type']
    search_fields = ['title', 'lesson__title']
    raw_id_fields = ['lesson']
    ordering = ['lesson', 'order']
    
    def file_size_display(self, obj):
        if obj.file_size < 1024:
            return f"{obj.file_size} B"
        elif obj.file_size < 1024 * 1024:
            return f"{obj.file_size / 1024:.1f} KB"
        return f"{obj.file_size / (1024 * 1024):.1f} MB"
    file_size_display.short_description = _('File Size')


@admin.register(Quiz)
class QuizAdmin(admin.ModelAdmin):
    list_display = ['lesson', 'title', 'question_count', 'passing_score', 'time_limit_minutes', 'max_attempts']
    list_filter = ['lesson__module__course']
    search_fields = ['lesson__title', 'title']
    raw_id_fields = ['lesson']
    
    def question_count(self, obj):
        return len(obj.questions) if obj.questions else 0
    question_count.short_description = _('Questions')


@admin.register(QuizAttempt)
class QuizAttemptAdmin(admin.ModelAdmin):
    list_display = ['user', 'quiz', 'score', 'passed', 'time_spent_display', 'started_at']
    list_filter = ['passed', 'quiz__lesson__module__course']
    search_fields = ['user__email', 'quiz__title']
    raw_id_fields = ['user', 'quiz']
    readonly_fields = ['user', 'quiz', 'answers', 'score', 'passed', 'time_spent_seconds', 'started_at', 'completed_at']
    ordering = ['-started_at']
    
    def time_spent_display(self, obj):
        minutes = obj.time_spent_seconds // 60
        seconds = obj.time_spent_seconds % 60
        return f"{minutes}:{seconds:02d}"
    time_spent_display.short_description = _('Time Spent')


@admin.register(UserProgress)
class UserProgressAdmin(admin.ModelAdmin):
    list_display = ['user', 'lesson', 'completed', 'completion_percentage', 'last_position_display', 'last_accessed_at']
    list_filter = ['completed', 'lesson__module__course']
    search_fields = ['user__email', 'lesson__title']
    raw_id_fields = ['user', 'lesson']
    readonly_fields = ['user', 'lesson', 'completed', 'completed_at', 'last_position_seconds', 'watch_time_seconds', 'completion_percentage', 'last_accessed_at', 'created_at', 'updated_at']
    ordering = ['-last_accessed_at']
    
    def last_position_display(self, obj):
        minutes = obj.last_position_seconds // 60
        seconds = obj.last_position_seconds % 60
        return f"{minutes}:{seconds:02d}"
    last_position_display.short_description = _('Last Position')


@admin.register(Certificate)
class CertificateAdmin(admin.ModelAdmin):
    list_display = ['certificate_id', 'user', 'course', 'issued_at', 'final_score', 'is_revoked']
    list_filter = ['is_revoked', 'course']
    search_fields = ['certificate_id', 'user__email', 'course__title']
    raw_id_fields = ['user', 'course']
    readonly_fields = ['certificate_id', 'user', 'course', 'pdf_s3_key', 'verification_url', 'issued_at', 'expires_at', 'is_revoked', 'final_score']
    ordering = ['-issued_at']
    
    actions = ['revoke_certificates']
    
    @admin.action(description=_('Revoke selected certificates'))
    def revoke_certificates(self, request, queryset):
        updated = queryset.update(is_revoked=True)
        self.message_user(request, f"Revoked {updated} certificates")


@admin.register(CourseEnrollment)
class CourseEnrollmentAdmin(admin.ModelAdmin):
    list_display = ['user', 'course', 'enrolled_at', 'completion_percentage', 'completed_at']
    list_filter = ['course', 'completed_at']
    search_fields = ['user__email', 'course__title']
    raw_id_fields = ['user', 'course']
    readonly_fields = ['user', 'course', 'enrolled_at', 'completed_at', 'last_accessed_at', 'lessons_completed', 'total_lessons', 'completion_percentage']
    ordering = ['-enrolled_at']


@admin.register(LessonDoubt)
class LessonDoubtAdmin(admin.ModelAdmin):
    list_display = ['short_question', 'user', 'lesson', 'status', 'answered_by', 'created_at']
    list_filter = ['status', 'lesson__module__course']
    search_fields = ['question', 'answer', 'user__email', 'lesson__title']
    raw_id_fields = ['user', 'lesson', 'answered_by']
    readonly_fields = ['created_at', 'updated_at', 'answered_at']
    ordering = ['status', '-created_at']

    def short_question(self, obj):
        return (obj.question[:60] + '…') if len(obj.question) > 60 else obj.question
    short_question.short_description = _('Question')

    def save_model(self, request, obj, form, change):
        from django.utils import timezone
        if obj.answer and obj.answer.strip():
            obj.status = LessonDoubt.Status.ANSWERED
            if not obj.answered_by:
                obj.answered_by = request.user
            if not obj.answered_at:
                obj.answered_at = timezone.now()
        else:
            obj.status = LessonDoubt.Status.OPEN
            obj.answered_at = None
        super().save_model(request, obj, form, change)