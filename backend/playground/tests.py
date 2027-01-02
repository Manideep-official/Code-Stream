from unittest.mock import patch
import pytest
from rest_framework.test import APIClient


@pytest.mark.django_db
class TestPlaygroundProxy:
    def test_health_reports_unconfigured_cleanly(self, settings):
        settings.COMPILEBOX_URL = ''
        client = APIClient()
        resp = client.get('/api/v1/playground/health/')
        assert resp.status_code == 200
        assert resp.data['data']['configured'] is False

    def test_languages_falls_back_when_disconnected(self, settings):
        settings.COMPILEBOX_URL = ''
        client = APIClient()
        resp = client.get('/api/v1/playground/languages/')
        assert resp.status_code == 200
        assert resp.data['data']['live'] is False
        assert any(lang['id'] == 'python' for lang in resp.data['data']['languages'])

    def test_run_requires_authentication(self):
        client = APIClient()
        resp = client.post('/api/v1/playground/run/', {'language': 'python', 'code': 'print(1)'}, format='json')
        assert resp.status_code == 401

    def test_run_rejects_invalid_language(self, django_user_model):
        user = django_user_model.objects.create_user(
            email='coder@example.com',
            password='Password123!',
            first_name='Ada',
            last_name='Dev',
            phone='+919876543210',
        )
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.post('/api/v1/playground/run/', {'language': '../etc/passwd', 'code': 'print(1)'}, format='json')
        assert resp.status_code == 400
        assert resp.data['error']['code'] == 'invalid_language'

    def test_run_proxies_successfully(self, django_user_model):
        user = django_user_model.objects.create_user(
            email='coder2@example.com',
            password='Password123!',
            first_name='Grace',
            last_name='Dev',
            phone='+919876543211',
        )
        client = APIClient()
        client.force_authenticate(user=user)
        mock_result = {'stdout': 'hello\n', 'stderr': '', 'exitCode': 0, 'executionTimeMs': 18, 'cached': False}
        with patch('playground.views.execute_code', return_value=(200, mock_result)) as mock_exec:
            resp = client.post(
                '/api/v1/playground/run/',
                {'language': 'python', 'code': 'print("hello")', 'stdin': ''},
                format='json',
            )
        assert resp.status_code == 200
        assert resp.data['success'] is True
        assert resp.data['data']['stdout'] == 'hello\n'
        mock_exec.assert_called_once_with(language='python', code='print("hello")', stdin='', timeout_ms=3000)
