import os
from typing import Literal

from fastapi import Body, FastAPI, HTTPException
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
    ] = Field(
        default_factory=dict,
        description=(
            "Answer values keyed by question IDs from the selected company "
            "configuration. Cynbit question IDs include project_type, "
            "business_problem, current_workflow, users, desired_outcome, "
            "ai_workflow, software_platforms, cloud_environment, seo_context, "
            "existing_systems, and constraints. Only send IDs defined by the "
            "selected configuration and applicable to the chosen project type."
        ),
    )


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


# These examples make the actual configuration question IDs visible in Swagger.
# The request schema remains a dictionary because question IDs vary by company.
CYNBIT_AI_AUTOMATION_ANSWERS = {
    "project_type": "ai-automation",
    "business_problem": "Customer requests require repeated manual triage.",
    "current_workflow": "A team member reviews each request manually.",
    "users": "Customer support team",
    "desired_outcome": "Reduce repetitive triage work.",
    "ai_workflow": "Classify incoming requests and suggest a response.",
    "existing_systems": "The existing customer support platform.",
    "constraints": "Keep a human review step for sensitive requests.",
}

CYNBIT_SOFTWARE_ANSWERS = {
    "project_type": "software-development",
    "software_platforms": ["web", "api"],
}

CYNBIT_AI_AUTOMATION_REQUEST_EXAMPLE = {
    "answers": CYNBIT_AI_AUTOMATION_ANSWERS,
}

CYNBIT_SOFTWARE_REQUEST_EXAMPLE = {
    "answers": CYNBIT_SOFTWARE_ANSWERS,
}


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
    description=(
        "Evaluate answers using the selected company configuration. Answer keys "
        "must be question IDs returned by GET /v1/configurations/{configuration_id}. "
        "The examples below show real Cynbit question IDs."
    ),
)
def evaluate_configuration(
    configuration_id: str,
    request: DiscoveryEvaluationRequest = Body(
        openapi_examples={
            "cynbit_ai_automation": {
                "summary": "Cynbit — AI automation",
                "description": (
                    "Example using the Cynbit question IDs for an AI automation project."
                ),
                "value": CYNBIT_AI_AUTOMATION_REQUEST_EXAMPLE,
            },
            "cynbit_software_development": {
                "summary": "Cynbit — software development",
                "description": (
                    "Example showing the conditional software_platforms answer. "
                    "Evaluation can be called with partial answers while the visitor "
                    "is still completing the questionnaire."
                ),
                "value": CYNBIT_SOFTWARE_REQUEST_EXAMPLE,
            },
        }
    ),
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
    description=(
        "Generate a structured pre-discovery brief. Provide all required answers "
        "for the selected project type. Answer keys must be question IDs returned "
        "by GET /v1/configurations/{configuration_id}. The example uses real "
        "Cynbit question IDs."
    ),
)
def create_project_brief(
    configuration_id: str,
    request: DiscoveryEvaluationRequest = Body(
        openapi_examples={
            "cynbit_complete_ai_automation_brief": {
                "summary": "Cynbit — complete AI automation brief",
                "description": (
                    "Complete example with the required Cynbit answers and the "
                    "AI-specific follow-up question."
                ),
                "value": CYNBIT_AI_AUTOMATION_REQUEST_EXAMPLE,
            }
        }
    ),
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
