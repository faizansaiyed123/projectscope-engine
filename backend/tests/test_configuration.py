import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.configuration import load_configuration
from app.configuration.models import CompanyConfig
from app.main import app

client = TestClient(app)


def test_cynbit_configuration_loads() -> None:
    config = load_configuration("cynbit")

    assert config.company_name == "Cynbit Technologies"
    assert len(config.project_types) == 5
    assert config.questions[0].id == "project_type"


def test_cynbit_configuration_contains_conditional_questions() -> None:
    config = load_configuration("cynbit")
    ai_question = next(
        question for question in config.questions if question.id == "ai_workflow"
    )

    assert ai_question.visible_when[0].question_id == "project_type"
    assert ai_question.visible_when[0].value == "ai-automation"


def test_configuration_endpoint_returns_validated_config() -> None:
    response = client.get("/v1/configurations/cynbit")

    assert response.status_code == 200
    assert response.json()["id"] == "cynbit"
    assert response.json()["schema_version"] == "1.0"


def test_unknown_configuration_returns_not_found() -> None:
    response = client.get("/v1/configurations/missing")

    assert response.status_code == 404


def test_visibility_rules_must_reference_an_earlier_question() -> None:
    with pytest.raises(ValidationError, match="earlier question"):
        CompanyConfig.model_validate(
            {
                "id": "invalid",
                "schema_version": "1.0",
                "company_name": "Example",
                "privacy_notice": "Example notice.",
                "project_types": [
                    {
                        "id": "software",
                        "label": "Software",
                        "description": "Software.",
                    }
                ],
                "questions": [
                    {
                        "id": "project_type",
                        "label": "Project type",
                        "answer_type": "single_select",
                        "required": True,
                        "options": [{"value": "software", "label": "Software"}],
                    },
                    {
                        "id": "dependent",
                        "label": "Dependent",
                        "answer_type": "short_text",
                        "visible_when": [
                            {
                                "question_id": "later",
                                "operator": "equals",
                                "value": "yes",
                            }
                        ],
                    },
                    {
                        "id": "later",
                        "label": "Later",
                        "answer_type": "short_text",
                    },
                ],
            }
        )


def test_project_type_question_must_be_first_and_unconditional() -> None:
    config = load_configuration("cynbit").model_dump()
    config["questions"][0], config["questions"][1] = (
        config["questions"][1],
        config["questions"][0],
    )

    with pytest.raises(ValidationError, match="must be first"):
        CompanyConfig.model_validate(config)

    config = load_configuration("cynbit").model_dump()
    config["questions"][0]["visible_when"] = [
        {"question_id": "other", "operator": "equals", "value": "yes"}
    ]

    with pytest.raises(ValidationError, match="cannot be conditional"):
        CompanyConfig.model_validate(config)
