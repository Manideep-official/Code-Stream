"""
Celery config for CodeStream project.
"""

import os
from celery import Celery
from celery.schedules import crontab

# Set the default Django settings module
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.development')

app = Celery('config')

# Using a string here means the worker doesn't have to serialize
# the configuration object to child processes.
app.config_from_object('django.conf:settings', namespace='CELERY')

# Load task modules from all registered Django apps.
app.autodiscover_tasks()

# Celery Beat Schedule
app.conf.beat_schedule = {
    # Daily subscription renewal check at 3 AM UTC
    'verify-active-subscriptions': {
        'task': 'subscriptions.tasks.verify_active_subscriptions',
        'schedule': crontab(hour=3, minute=0),
    },
    # Daily metrics rollup at 4 AM UTC
    'rollup-daily-metrics': {
        'task': 'subscriptions.tasks.rollup_daily_metrics',
        'schedule': crontab(hour=4, minute=0),
    },
    # Cleanup expired tokens daily at 5 AM UTC
    'cleanup-expired-tokens': {
        'task': 'users.tasks.cleanup_expired_tokens',
        'schedule': crontab(hour=5, minute=0),
    },
    # Weekly certificate generation check at 6 AM UTC on Mondays
    'check-course-completions': {
        'task': 'courses.tasks.check_and_generate_certificates',
        'schedule': crontab(hour=6, minute=0, day_of_week=1),
    },
    # Daily annual renewal reminders at 7 AM UTC
    'send-renewal-reminders': {
        'task': 'subscriptions.tasks.send_renewal_reminders',
        'schedule': crontab(hour=7, minute=0),
    },
}


@app.task(bind=True, ignore_result=True)
def debug_task(self):
    print(f'Request: {self.request!r}')