"""HTTP routes: health check and task analysis."""

from __future__ import annotations

from fastapi import APIRouter

from app.schemas import AnalyzeRequest, AnalyzeResponse, HealthResponse
from app.services.reviewer import run_analysis

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(status="ok")


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze(payload: AnalyzeRequest) -> AnalyzeResponse:
    return await run_analysis(payload)
