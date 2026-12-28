"""
Custom exception handlers for CodeStream API.
"""

import logging
from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    """
    Custom exception handler that provides consistent error responses.
    """
    # Call REST framework's default exception handler first
    response = exception_handler(exc, context)
    
    if response is not None:
        detail = getattr(exc, 'detail', None)
        if isinstance(detail, dict):
            # Pull first readable message from validation error dict
            first_key, first_val = next(iter(detail.items()), ('error', 'Validation failed'))
            msg = str(first_val[0]) if isinstance(first_val, (list, tuple)) and first_val else str(first_val)
            message = f"{msg}" if first_key == 'non_field_errors' else msg
            details = response.data
        elif isinstance(detail, list):
            message = str(detail[0]) if detail else 'Validation failed'
            details = response.data
        else:
            message = str(detail) if detail is not None else str(exc)
            details = response.data if isinstance(response.data, (dict, list)) else None

        error_data = {
            'success': False,
            'error': {
                'code': getattr(exc, 'default_code', 'error'),
                'message': message,
                'details': details,
            }
        }
        response.data = error_data
        return response
    
    # Handle Django validation errors
    if isinstance(exc, DjangoValidationError):
        return Response({
            'success': False,
            'error': {
                'code': 'validation_error',
                'message': 'Validation failed',
                'details': exc.message_dict if hasattr(exc, 'message_dict') else str(exc),
            }
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Handle database integrity errors
    if isinstance(exc, IntegrityError):
        logger.error(f"Database integrity error: {exc}", exc_info=True)
        return Response({
            'success': False,
            'error': {
                'code': 'integrity_error',
                'message': 'A database constraint was violated',
                'details': None,
            }
        }, status=status.HTTP_409_CONFLICT)
    
    # Log unhandled exceptions
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    
    # Return generic error
    return Response({
        'success': False,
        'error': {
            'code': 'internal_server_error',
            'message': 'An unexpected error occurred',
            'details': None,
        }
    }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)