import os
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .configuration import CompanyConfig, load_configuration


class HealthResponse(BaseModel):
    status: Literal["ok"]


allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:8080,http://localhost:5173",
    ).split(",")
    if origin.strip()
]

app = FastAPI(
    title="ProjectScope API",
    description="Backend API for the ProjectScope discovery engine.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["Accept", "Content-Type"],
)


@app.get("/health", response_model=HealthResponse, tags=["health"])
def get_health() -> HealthResponse:
    return HealthResponse(status="ok")


@app.get(
    "/v1/configurations/{configuration_id}",
    response_model=CompanyConfig,
    tags=["configurations"],
)
def get_configuration(configuration_id: str) -> CompanyConfig:
    try:
        return load_configuration(configuration_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail="Configuration not found.") from exc
