import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

User = get_user_model()


@pytest.mark.django_db
class TestUserModel:
    def test_create_user(self):
        user = User.objects.create_user(
            email='student@test.com',
            password='TestPassword123!',
            role=User.Role.STUDENT
        )
        assert user.email == 'student@test.com'
        assert user.is_student
        assert not user.is_instructor
        assert not user.is_staff
        assert not user.has_active_subscription()

    def test_create_instructor(self):
        instructor = User.objects.create_user(
            email='instructor@test.com',
            password='TestPassword123!',
            role=User.Role.INSTRUCTOR
        )
        assert instructor.is_instructor
        assert not instructor.is_student

    def test_create_superuser(self):
        admin = User.objects.create_superuser(
            email='admin@test.com',
            password='AdminPassword123!'
        )
        assert admin.is_superuser
        assert admin.is_staff
        assert admin.role == User.Role.ADMIN
