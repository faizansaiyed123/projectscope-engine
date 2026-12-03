import os
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictStr

from .briefs import (
    IncompleteBriefError,
    ProjectBrief,
    generate_project_brief,
)
from .configuration import CompanyConfig, load_configuration
from .discovery import AnswerValidationError, DiscoveryEvaluation, evaluate_discovery


class HealthResponse(BaseModel):
    status: Literal["ok"]


class DiscoveryEvaluationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    answers: dict[
        str, StrictStr | StrictBool | list[StrictStr]
    ] = Field(default_factory=dict)


class DiscoveryEvaluationResponse(BaseModel):
    visible_question_ids: list[str]
    hidden_question_ids: list[str]
    required_question_ids: list[str]
    missing_required_question_ids: list[str]
    answered_question_ids: list[str]
    can_continue: bool

    @classmethod
    def from_evaluation(
        cls, evaluation: DiscoveryEvaluation
    ) -> "DiscoveryEvaluationResponse":
        return cls(
            visible_question_ids=list(evaluation.visible_question_ids),
            hidden_question_ids=list(evaluation.hidden_question_ids),
            required_question_ids=list(evaluation.required_question_ids),
            missing_required_question_ids=list(
                evaluation.missing_required_question_ids
            ),
            answered_question_ids=list(evaluation.answered_question_ids),
            can_continue=evaluation.can_continue,
        )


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
    allow_methods=["GET", "POST"],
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


@app.post(
    "/v1/configurations/{configuration_id}/evaluate",
    response_model=DiscoveryEvaluationResponse,
    tags=["discovery"],
)
def evaluate_configuration(
    configuration_id: str,
    request: DiscoveryEvaluationRequest,
) -> DiscoveryEvaluationResponse:
    try:
        configuration = load_configuration(configuration_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail="Configuration not found.") from exc

    try:
        evaluation = evaluate_discovery(configuration, request.answers)
    except AnswerValidationError as exc:
        raise HTTPException(
            status_code=422,
            detail=[issue.__dict__ for issue in exc.issues],
        ) from exc

    return DiscoveryEvaluationResponse.from_evaluation(evaluation)


@app.post(
    "/v1/configurations/{configuration_id}/brief",
    response_model=ProjectBrief,
    tags=["briefs"],
)
def create_project_brief(
    configuration_id: str,
    request: DiscoveryEvaluationRequest,
) -> ProjectBrief:
    try:
        configuration = load_configuration(configuration_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail="Configuration not found.") from exc

    try:
        return generate_project_brief(configuration, request.answers)
    except AnswerValidationError as exc:
        raise HTTPException(
            status_code=422,
            detail=[issue.__dict__ for issue in exc.issues],
        ) from exc
    except IncompleteBriefError as exc:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "required_answers_missing",
                "question_ids": list(exc.question_ids),
                "message": "Complete all required questions before generating a brief.",
            },
        ) from exc
