import logging
from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    """Centralized DRF exception handler avoiding sensitive leakage."""
    response = exception_handler(exc, context)
    if response is not None:
        detail = response.data
        if isinstance(detail, dict) and "detail" in detail:
            message = detail["detail"]
        else:
            message = "Validation or request error."
        response.data = {
            "error": True,
            "message": str(message),
            "details": detail,
            "status_code": response.status_code,
        }
        return response

    logger.exception("Unhandled server exception", exc_info=exc)
    return Response(
        {
            "error": True,
            "message": "An unexpected server error occurred.",
            "details": {},
            "status_code": status.HTTP_500_INTERNAL_SERVER_ERROR,
        },
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
