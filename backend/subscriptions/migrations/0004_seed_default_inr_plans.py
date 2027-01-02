from django.db import migrations


def seed_default_inr_plans(apps, schema_editor):
    SubscriptionPlan = apps.get_model('subscriptions', 'SubscriptionPlan')

    SubscriptionPlan.objects.update_or_create(
        stripe_price_id='price_monthly_test_001',
        defaults={
            'name': 'Monthly All-Access',
            'interval': 'month',
            'price': '49.00',
            'currency': 'INR',
            'description': 'Unlimited access to all courses, modules, quizzes, and verified certificates.',
            'features': ['all_courses', 'all_quizzes', 'verified_certificates', 'source_code_downloads'],
            'is_active': True,
            'is_popular': False,
            'display_order': 1,
        },
    )

    SubscriptionPlan.objects.update_or_create(
        stripe_price_id='price_annual_test_001',
        defaults={
            'name': 'Annual Pro (Save 15%)',
            'interval': 'year',
            'price': '499.00',
            'currency': 'INR',
            'description': 'Full-year unlimited access across all tracks and assessments. Best value.',
            'features': ['all_courses', 'all_quizzes', 'verified_certificates', 'source_code_downloads', 'priority_support'],
            'is_active': True,
            'is_popular': True,
            'display_order': 2,
        },
    )


def noop_reverse(apps, schema_editor):
    # Intentionally preserve plans on reverse migrations to avoid breaking existing subscriptions
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('subscriptions', '0003_alter_subscriptionplan_currency_and_more'),
    ]

    operations = [
        migrations.RunPython(seed_default_inr_plans, noop_reverse),
    ]
