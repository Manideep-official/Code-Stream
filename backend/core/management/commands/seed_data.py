"""
Seed initial and enriched development/testing data for CodeStream.

Idempotent command that ensures:
- Admin, Instructor, Subscriber, and Free User accounts exist
- Monthly & Annual All-Access Subscription Plans exist
- Sample courses (C, Python, Java, JavaScript) with rich modules, lessons,
  code snippets, instructor notes, downloadable resources, and quizzes
"""

from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from users.models import User
from subscriptions.models import SubscriptionPlan, Subscription
from courses.models import (
    Course,
    Module,
    Lesson,
    LessonResource,
    Quiz,
    CourseEnrollment,
    UserProgress,
)


class Command(BaseCommand):
    help = 'Seed initial development/testing data'

    def handle(self, *args, **options):
        self.stdout.write(self.style.NOTICE('Seeding CodeStream data...'))

        # 1. Admin User
        admin, created = User.objects.get_or_create(
            email='admin@codestream.io',
            defaults={
                'role': User.Role.ADMIN,
                'is_staff': True,
                'is_superuser': True,
                'is_email_verified': True,
                'first_name': 'CodeStream',
                'last_name': 'Admin',
            }
        )
        if created:
            admin.set_password('Admin123!')
            admin.save()

        # 2. Instructor User
        instructor, created = User.objects.get_or_create(
            email='instructor@codestream.io',
            defaults={
                'role': User.Role.INSTRUCTOR,
                'is_email_verified': True,
                'first_name': 'Alex',
                'last_name': 'Dev',
                'bio': 'Senior Software Architect and Systems Instructor',
            }
        )
        if created:
            instructor.set_password('Instructor123!')
            instructor.save()

        # 3. Subscription Plans (INR)
        monthly_plan, _ = SubscriptionPlan.objects.update_or_create(
            stripe_price_id='price_monthly_test_001',
            defaults={
                'name': 'Monthly All-Access',
                'interval': SubscriptionPlan.Interval.MONTH,
                'price': 99.00,
                'currency': 'INR',
                'description': 'Unlimited OTT access to all courses, modules, quizzes, and certificates.',
                'features': ['all_courses', 'all_quizzes', 'verified_certificates', 'source_code_downloads'],
                'is_active': True,
                'display_order': 1,
            }
        )

        SubscriptionPlan.objects.update_or_create(
            stripe_price_id='price_annual_test_001',
            defaults={
                'name': 'Annual Pro (Save 16%)',
                'interval': SubscriptionPlan.Interval.YEAR,
                'price': 999.00,
                'currency': 'INR',
                'description': 'Full-year unlimited access across all languages. Best value.',
                'features': ['all_courses', 'all_quizzes', 'verified_certificates', 'source_code_downloads', 'priority_support'],
                'is_active': True,
                'is_popular': True,
                'display_order': 2,
            }
        )

        # 4. Subscribed Learner User
        subscriber, created = User.objects.get_or_create(
            email='subscriber@codestream.io',
            defaults={
                'role': User.Role.STUDENT,
                'is_email_verified': True,
                'first_name': 'John',
                'last_name': 'Subscriber',
                'phone': '+15550101001',
            }
        )
        if not subscriber.phone:
            subscriber.phone = '+15550101001'
            subscriber.save(update_fields=['phone'])
        if created:
            subscriber.set_password('Subscriber123!')
            subscriber.save()
        Subscription.objects.update_or_create(
            stripe_subscription_id='sub_test_subscriber_001',
            defaults={
                'user': subscriber,
                'plan': monthly_plan,
                'stripe_customer_id': 'cus_test_subscriber_001',
                'status': Subscription.Status.ACTIVE,
                'current_period_start': timezone.now(),
                'current_period_end': timezone.now() + timedelta(days=30),
                'cancel_at_period_end': False,
            }
        )

        # 5. Free Viewer User
        free_user, created = User.objects.get_or_create(
            email='freeuser@codestream.io',
            defaults={
                'role': User.Role.STUDENT,
                'is_email_verified': True,
                'first_name': 'Jane',
                'last_name': 'Learner',
                'phone': '+15550101002',
            }
        )
        if not free_user.phone:
            free_user.phone = '+15550101002'
            free_user.save(update_fields=['phone'])
        if created:
            free_user.set_password('FreeUser123!')
            free_user.save()

        # 6. Rich Courses with Modules, Lessons, Snippets, Resources & Quizzes
        courses_spec = [
            {
                'title': 'C Programming: Master Systems Fundamentals',
                'slug': 'c-programming-mastery',
                'language': 'C',
                'level': Course.Level.BEGINNER,
                'description': 'Deep dive into memory management, pointers, structs, dynamic allocation, and POSIX system calls.',
                'short_description': 'Learn low-level systems programming in C from pointers to memory allocation.',
                'estimated_duration_hours': 14,
                'tags': ['systems', 'pointers', 'memory'],
                'prerequisites': ['Basic computer literacy', 'Curiosity about how hardware runs software'],
                'learning_outcomes': ['Master pointers and pointer arithmetic', 'Manage heap memory safely with malloc/free', 'Build CLI tools in ANSI C'],
                'snippet': {
                    'title': 'Pointers & Dynamic Array Example',
                    'language': 'c',
                    'code': '#include <stdio.h>\n#include <stdlib.h>\n\nint main(void) {\n    int *arr = malloc(3 * sizeof(int));\n    for (int i = 0; i < 3; i++) arr[i] = (i + 1) * 10;\n    printf("First element: %d\\n", arr[0]);\n    free(arr);\n    return 0;\n}',
                },
                'quiz_q': [
                    {
                        'question': 'Which standard library function allocates dynamic memory on the heap without zero-initializing it?',
                        'options': ['calloc()', 'malloc()', 'printf()', 'sizeof()'],
                        'correct_answer': 1,
                    },
                    {
                        'question': 'What operator retrieves the memory address of a variable in C?',
                        'options': ['*', '&', '->', '%'],
                        'correct_answer': 1,
                    },
                ],
            },
            {
                'title': 'Python 3 Masterclass: Modern Development',
                'slug': 'python-3-masterclass',
                'language': 'Python',
                'level': Course.Level.BEGINNER,
                'description': 'Master Python 3 syntax, comprehensions, decorators, async I/O, and production architecture.',
                'short_description': 'Comprehensive modern Python from fundamentals to advanced design patterns.',
                'estimated_duration_hours': 20,
                'tags': ['python', 'backend', 'automation'],
                'prerequisites': ['No prior coding experience required'],
                'learning_outcomes': ['Write clean idiomatic Python 3', 'Build decorators, generators & async services', 'Structure testable packages'],
                'snippet': {
                    'title': 'Clean Timing Decorator',
                    'language': 'python',
                    'code': 'import time\nfrom functools import wraps\n\ndef timed(fn):\n    @wraps(fn)\n    def wrapper(*args, **kwargs):\n        start = time.perf_counter()\n        result = fn(*args, **kwargs)\n        print(f"{fn.__name__} took {time.perf_counter() - start:.4f}s")\n        return result\n    return wrapper',
                },
                'quiz_q': [
                    {
                        'question': 'Which keyword defines an asynchronous coroutine function in Python 3?',
                        'options': ['defer', 'async def', 'coroutine', 'await def'],
                        'correct_answer': 1,
                    },
                    {
                        'question': 'Which built-in decorator preserves function metadata when creating custom decorators?',
                        'options': ['@staticmethod', '@functools.wraps', '@dataclass', '@property'],
                        'correct_answer': 1,
                    },
                ],
            },
            {
                'title': 'Java Enterprise & Spring Boot Architecture',
                'slug': 'java-enterprise-architecture',
                'language': 'Java',
                'level': Course.Level.INTERMEDIATE,
                'description': 'Build production microservices, REST APIs, dependency injection containers, and database-backed services.',
                'short_description': 'Enterprise backend development in Java with Spring Boot and PostgreSQL.',
                'estimated_duration_hours': 25,
                'tags': ['java', 'spring-boot', 'microservices'],
                'prerequisites': ['Basic object-oriented programming concepts'],
                'learning_outcomes': ['Design Spring Boot REST controllers & services', 'Model JPA repositories cleanly', 'Secure endpoints with JWT'],
                'snippet': {
                    'title': 'Spring Boot REST Controller',
                    'language': 'java',
                    'code': '@RestController\n@RequestMapping("/api/courses")\npublic class CourseController {\n    @GetMapping("/{slug}")\n    public ResponseEntity<String> getCourse(@PathVariable String slug) {\n        return ResponseEntity.ok("Course: " + slug);\n    }\n}',
                },
                'quiz_q': [
                    {
                        'question': 'Which Spring annotation marks a class as a RESTful HTTP controller returning JSON directly?',
                        'options': ['@Service', '@RestController', '@Repository', '@Entity'],
                        'correct_answer': 1,
                    },
                ],
            },
            {
                'title': 'TypeScript & Full-Stack React Engineering',
                'slug': 'typescript-fullstack-react',
                'language': 'JavaScript',
                'level': Course.Level.INTERMEDIATE,
                'description': 'Type-safe frontend engineering with React, TypeScript generics, state management, and REST integration.',
                'short_description': 'Master modern TypeScript and production React web application architecture.',
                'estimated_duration_hours': 18,
                'tags': ['typescript', 'react', 'frontend'],
                'prerequisites': ['HTML, CSS, and basic JavaScript'],
                'learning_outcomes': ['Type React components and hooks strictly', 'Design resilient API client interceptors', 'Build accessible desktop & responsive UIs'],
                'snippet': {
                    'title': 'Generic React Query Hook',
                    'language': 'typescript',
                    'code': 'export function useCourseData<T>(fetcher: () => Promise<T>) {\n  // Type-safe async state management\n  return fetcher();\n}',
                },
                'quiz_q': [
                    {
                        'question': 'Which TypeScript utility type makes all properties of an interface optional?',
                        'options': ['Required<T>', 'Partial<T>', 'Readonly<T>', 'Pick<T>'],
                        'correct_answer': 1,
                    },
                ],
            },
        ]

        for c_spec in courses_spec:
            course, _ = Course.objects.update_or_create(
                slug=c_spec['slug'],
                defaults={
                    'title': c_spec['title'],
                    'language': c_spec['language'],
                    'level': c_spec['level'],
                    'description': c_spec['description'],
                    'short_description': c_spec['short_description'],
                    'estimated_duration_hours': c_spec['estimated_duration_hours'],
                    'tags': c_spec['tags'],
                    'prerequisites': c_spec['prerequisites'],
                    'learning_outcomes': c_spec['learning_outcomes'],
                    'instructor': instructor,
                    'is_published': True,
                    'published_at': timezone.now(),
                }
            )

            mod1, _ = Module.objects.get_or_create(
                course=course,
                slug='module-1-introduction',
                defaults={
                    'title': 'Module 1: Introduction & Core Foundations',
                    'order': 1,
                    'is_preview': True,
                }
            )

            lesson1, _ = Lesson.objects.update_or_create(
                module=mod1,
                slug='course-overview',
                defaults={
                    'title': '1. Course Overview & Tooling (Free Preview)',
                    'order': 1,
                    'duration_seconds': 420,
                    'is_preview': True,
                    'is_published': True,
                    'hls_playlist_path': f"courses/{course.slug}/lesson1/master.m3u8",
                    'notes': f"Welcome to {course.title}!\n\nIn this preview lesson we set up your local toolchain, review core principles, and walk through the roadmap.",
                    'code_snippets': [c_spec['snippet']],
                }
            )

            lesson2, _ = Lesson.objects.update_or_create(
                module=mod1,
                slug='syntax-and-first-program',
                defaults={
                    'title': f"2. Core {c_spec['language']} Architecture & Patterns",
                    'order': 2,
                    'duration_seconds': 780,
                    'is_preview': False,
                    'is_published': True,
                    'hls_playlist_path': f"courses/{course.slug}/lesson2/master.m3u8",
                    'notes': f"Subscriber Deep Dive:\n\nNow we explore idiomatic {c_spec['language']} patterns, error handling, and performance trade-offs used in production engineering.",
                    'code_snippets': [c_spec['snippet']],
                }
            )

            LessonResource.objects.get_or_create(
                lesson=lesson1,
                title=f"{c_spec['language']} Starter Code & Cheat Sheet",
                defaults={
                    'file_s3_key': f"resources/{course.slug}/starter-pack.txt",
                    'file_size': 2048,
                    'file_type': 'txt',
                    'order': 1,
                    'is_preview': True,
                }
            )

            LessonResource.objects.get_or_create(
                lesson=lesson2,
                title=f"{c_spec['language']} Architecture Lab Files",
                defaults={
                    'file_s3_key': f"resources/{course.slug}/lab-files.zip",
                    'file_size': 15360,
                    'file_type': 'txt',
                    'order': 1,
                    'is_preview': False,
                }
            )

            Quiz.objects.update_or_create(
                lesson=lesson1,
                defaults={
                    'title': f"{c_spec['language']} Foundations Check",
                    'description': 'Verify your understanding of the core concepts covered in Module 1.',
                    'questions': c_spec['quiz_q'],
                    'passing_score': 70,
                    'max_attempts': 5,
                }
            )

            course.update_counts()

        # 7. Ensure real local sample MP4 videos exist via ffmpeg (zero external cloud URLs)
        self._ensure_local_sample_videos()

        # 8. Ensure subscriber has an initial active enrollment & progress item for Dashboard preview
        py_course = Course.objects.filter(slug='python-3-masterclass').first()
        if py_course:
            enrollment, _ = CourseEnrollment.objects.get_or_create(
                user=subscriber,
                course=py_course,
                defaults={'total_lessons': py_course.total_lessons}
            )
            first_lesson = Lesson.objects.filter(module__course=py_course, order=1).first()
            if first_lesson and not UserProgress.objects.filter(user=subscriber, lesson=first_lesson).exists():
                UserProgress.objects.create(
                    user=subscriber,
                    lesson=first_lesson,
                    last_position_seconds=210,
                    watch_time_seconds=210,
                    completion_percentage=50,
                )
                enrollment.update_progress()

        self.stdout.write(self.style.SUCCESS('Successfully seeded CodeStream courses, local videos, quizzes, resources, and sample progress!'))

    def _ensure_local_sample_videos(self):
        """Generate tiny, real local MP4 sample videos using ffmpeg if available."""
        import shutil
        import subprocess
        from pathlib import Path
        from django.conf import settings

        ffmpeg = shutil.which('ffmpeg')
        if not ffmpeg:
            self.stdout.write(self.style.WARNING('ffmpeg not found — skipping local demo MP4 generation'))
            return

        videos_dir = Path(settings.MEDIA_ROOT) / 'local_videos'
        videos_dir.mkdir(parents=True, exist_ok=True)

        targets = [
            ('demo-default.mp4', '0x102a43', '0x08a89b'),
            ('demo-python.mp4', '0x102a43', '0x08a89b'),
            ('demo-c.mp4', '0x0a1c2e', '0x087f76'),
            ('demo-java.mp4', '0x102a43', '0x3cd0be'),
            ('demo-javascript.mp4', '0x243b53', '0x08a89b'),
        ]
        for filename, bg_hex, accent_hex in targets:
            out_path = videos_dir / filename
            if out_path.exists() and out_path.stat().st_size > 1000:
                continue
            cmd = [
                ffmpeg, '-y', '-loglevel', 'error',
                '-f', 'lavfi', '-i', f'color=c={bg_hex}:s=640x360:d=8:r=15',
                '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono',
                '-vf', (
                    f"drawbox=x=0:y=340:w='iw*t/8':h=20:color={accent_hex}:t=fill,"
                    f"drawbox=x=270:y=130:w=100:h=100:color={accent_hex}@0.25:t=fill,"
                    f"drawbox=x=280:y=140:w=80:h=80:color={accent_hex}:t=4"
                ),
                '-shortest',
                '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'ultrafast',
                '-c:a', 'aac', '-b:a', '32k',
                '-movflags', '+faststart',
                str(out_path),
            ]
            try:
                subprocess.run(cmd, check=True, timeout=30)
            except Exception as exc:
                self.stdout.write(self.style.WARNING(f'Could not generate {filename}: {exc}'))
