import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.configuration import load_configuration
from app.configuration.models import CompanyConfig
from app.discovery import AnswerValidationError, evaluate_discovery
from app.main import app

client = TestClient(app)
configuration = load_configuration("cynbit")


def test_initial_evaluation_shows_only_general_questions() -> None:
    result = evaluate_discovery(configuration)

    assert result.visible_question_ids == (
        "project_type",
        "business_problem",
        "current_workflow",
        "users",
        "desired_outcome",
        "existing_systems",
        "constraints",
    )
    assert not result.can_continue
    assert result.missing_required_question_ids == (
        "project_type",
        "business_problem",
        "current_workflow",
        "users",
        "desired_outcome",
    )


def test_ai_selection_reveals_only_ai_specific_question() -> None:
    result = evaluate_discovery(configuration, {"project_type": "ai-automation"})

    assert "ai_workflow" in result.visible_question_ids
    assert "software_platforms" in result.hidden_question_ids
    assert "cloud_environment" in result.hidden_question_ids
    assert "seo_context" in result.hidden_question_ids


def test_software_selection_reveals_platform_question() -> None:
    result = evaluate_discovery(
        configuration,
        {"project_type": "software-development"},
    )

    assert "software_platforms" in result.visible_question_ids
    assert "ai_workflow" in result.hidden_question_ids


def test_optional_and_required_answers_are_evaluated_separately() -> None:
    answers = {
        "project_type": "ai-automation",
        "business_problem": "Manual customer triage takes too long.",
        "current_workflow": "A team member reviews every request.",
        "users": "Support team",
        "desired_outcome": "Reduce manual triage.",
    }
    result = evaluate_discovery(configuration, answers)

    assert result.can_continue
    assert "ai_workflow" in result.visible_question_ids
    assert "ai_workflow" not in result.missing_required_question_ids
    assert result.answered_question_ids == tuple(answers.keys())


def test_answers_for_hidden_questions_are_rejected() -> None:
    with pytest.raises(AnswerValidationError) as exc_info:
        evaluate_discovery(
            configuration,
            {"project_type": "ai-automation", "software_platforms": ["web"]},
        )

    assert exc_info.value.issues[0].code == "answer_for_hidden_question"


def test_unknown_question_ids_are_rejected() -> None:
    with pytest.raises(AnswerValidationError) as exc_info:
        evaluate_discovery(configuration, {"not_a_question": "value"})

    assert exc_info.value.issues[0].code == "unknown_question"


def test_invalid_choice_is_rejected() -> None:
    with pytest.raises(AnswerValidationError) as exc_info:
        evaluate_discovery(configuration, {"project_type": "unknown-project"})

    assert any(issue.code == "invalid_answer" for issue in exc_info.value.issues)


def test_configuration_endpoint_rejects_path_traversal_id() -> None:
    response = client.get("/v1/configurations/%2E%2E%2Fpyproject")

    assert response.status_code == 404


def test_evaluation_endpoint_returns_question_visibility() -> None:
    response = client.post(
        "/v1/configurations/cynbit/evaluate",
        json={"answers": {"project_type": "cloud-infrastructure"}},
    )

    assert response.status_code == 200
    payload = response.json()
    assert "cloud_environment" in payload["visible_question_ids"]
    assert "ai_workflow" in payload["hidden_question_ids"]
    assert payload["can_continue"] is False


def test_evaluation_endpoint_returns_structured_validation_error() -> None:
    response = client.post(
        "/v1/configurations/cynbit/evaluate",
        json={"answers": {"project_type": "not-a-project"}},
    )

    assert response.status_code == 422
    assert response.json()["detail"][0]["code"] == "invalid_answer"


def _operator_test_configuration() -> CompanyConfig:
    return CompanyConfig.model_validate(
        {
            "id": "operator-test",
            "schema_version": "1.0",
            "company_name": "Operator Test",
            "privacy_notice": "Answers are used for demonstration only.",
            "project_types": [
                {"id": "web", "label": "Web project", "description": "Web."},
                {
                    "id": "mobile",
                    "label": "Mobile project",
                    "description": "Mobile.",
                },
            ],
            "questions": [
                {
                    "id": "project_type",
                    "label": "Project type",
                    "answer_type": "single_select",
                    "required": True,
                    "options": [
                        {"value": "web", "label": "Web"},
                        {"value": "mobile", "label": "Mobile"},
                    ],
                },
                {
                    "id": "platforms",
                    "label": "Platforms",
                    "answer_type": "multi_select",
                    "options": [
                        {"value": "api", "label": "API"},
                        {"value": "web-ui", "label": "Web UI"},
                    ],
                    "visible_when": [
                        {
                            "question_id": "project_type",
                            "operator": "in",
                            "value": ["web", "mobile"],
                        }
                    ],
                },
                {
                    "id": "api_details",
                    "label": "API details",
                    "answer_type": "long_text",
                    "visible_when": [
                        {
                            "question_id": "project_type",
                            "operator": "equals",
                            "value": "web",
                        },
                        {
                            "question_id": "platforms",
                            "operator": "contains",
                            "value": "api",
                        },
                    ],
                },
                {
                    "id": "mobile_details",
                    "label": "Mobile details",
                    "answer_type": "long_text",
                    "visible_when": [
                        {
                            "question_id": "project_type",
                            "operator": "not_equals",
                            "value": "web",
                        }
                    ],
                },
            ],
        }
    )


def test_all_condition_operators_and_and_logic() -> None:
    test_config = _operator_test_configuration()
    result = evaluate_discovery(
        test_config,
        {"project_type": "web", "platforms": ["api"]},
    )

    assert "api_details" in result.visible_question_ids
    assert "mobile_details" in result.hidden_question_ids


def test_multiple_visibility_conditions_must_all_match() -> None:
    test_config = _operator_test_configuration()
    result = evaluate_discovery(
        test_config,
        {"project_type": "web", "platforms": ["web-ui"]},
    )

    assert "api_details" in result.hidden_question_ids


def test_incompatible_condition_operator_is_rejected() -> None:
    payload = _operator_test_configuration().model_dump()
    payload["questions"][1]["visible_when"] = [
        {
            "question_id": "project_type",
            "operator": "contains",
            "value": "web",
        }
    ]

    with pytest.raises(ValidationError, match="contains"):
        CompanyConfig.model_validate(payload)


def test_evaluation_endpoint_rejects_coerced_answer_types() -> None:
    response = client.post(
        "/v1/configurations/cynbit/evaluate",
        json={"answers": {"project_type": 123}},
    )

    assert response.status_code == 422


def test_required_text_cannot_be_blank() -> None:
    result = evaluate_discovery(
        configuration,
        {
            "project_type": "not-sure",
            "business_problem": "   ",
        },
    )

    assert not result.can_continue
    assert "business_problem" in result.missing_required_question_ids


def test_multi_select_rejects_duplicate_or_unknown_options() -> None:
    with pytest.raises(AnswerValidationError):
        evaluate_discovery(
            configuration,
            {
                "project_type": "software-development",
                "software_platforms": ["web", "web"],
            },
        )

    with pytest.raises(AnswerValidationError):
        evaluate_discovery(
            configuration,
            {
                "project_type": "software-development",
                "software_platforms": ["unknown"],
            },
        )


def test_boolean_conditions_use_boolean_values() -> None:
    config = CompanyConfig.model_validate(
        {
            "id": "boolean-test",
            "schema_version": "1.0",
            "company_name": "Boolean Test",
            "privacy_notice": "Answers are used for demonstration only.",
            "project_types": [
                {
                    "id": "automation",
                    "label": "Automation",
                    "description": "Automation.",
                }
            ],
            "questions": [
                {
                    "id": "project_type",
                    "label": "Project type",
                    "answer_type": "single_select",
                    "required": True,
                    "options": [
                        {"value": "automation", "label": "Automation"}
                    ],
                },
                {
                    "id": "needs_approval",
                    "label": "Does this need approval?",
                    "answer_type": "boolean",
                    "required": True,
                },
                {
                    "id": "approval_flow",
                    "label": "Describe the approval flow",
                    "answer_type": "long_text",
                    "visible_when": [
                        {
                            "question_id": "needs_approval",
                            "operator": "equals",
                            "value": True,
                        }
                    ],
                },
            ],
        }
    )

    result = evaluate_discovery(
        config,
        {"project_type": "automation", "needs_approval": True},
    )

    assert "approval_flow" in result.visible_question_ids
