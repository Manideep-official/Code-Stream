from django.urls import path
from . import views

urlpatterns = [
    path('health/', views.playground_health, name='playground-health'),
    path('languages/', views.playground_languages, name='playground-languages'),
    path('run/', views.playground_run, name='playground-run'),
]
