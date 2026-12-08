"""FastAPI application entrypoint: CORS, logging, exception handlers, routers."""

from __future__ import annotations

import logging

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import settings
from app.exceptions import ProviderError
from app.logging_config import configure_logging
from app.routers import analyze as analyze_router

configure_logging()
logger = logging.getLogger("app")

app = FastAPI(title="Agent Task Reviewer", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.allowed_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(analyze_router.router, prefix="/api")


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request, exc: RequestValidationError) -> JSONResponse:
    details = [
        {"loc": list(error.get("loc", [])), "msg": error.get("msg", ""), "type": error.get("type", "")}
        for error in exc.errors()
    ]

    return JSONResponse(
        status_code=422,
        content={"error": "validation_error", "message": "Invalid request payload.", "details": details},
    )


@app.exception_handler(ProviderError)
async def provider_exception_handler(_request, exc: ProviderError) -> JSONResponse:
    logger.info(
        "provider_error",
        extra={
            "extra_fields": {
                "status": "error",
                "code": exc.code,
                "http_status": exc.status_code,
                "message": exc.message,
                "detail": exc.detail,
            }
        },
    )
    return JSONResponse(status_code=exc.status_code, content={"error": exc.code, "message": exc.message})


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(_request, exc: StarletteHTTPException) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"error": "http_error", "message": str(exc.detail)})


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request, exc: Exception) -> JSONResponse:
    logger.exception("unhandled_error", extra={"extra_fields": {"status": "error"}})
    return JSONResponse(
        status_code=500,
        content={"error": "internal_error", "message": "An unexpected error occurred."},
    )
