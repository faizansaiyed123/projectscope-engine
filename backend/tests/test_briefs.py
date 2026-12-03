import pytest
from fastapi.testclient import TestClient

from app.briefs import generate_project_brief
from app.configuration import load_configuration
from app.main import app

client = TestClient(app)
configuration = load_configuration("cynbit")

COMPLETE_ANSWERS = {
    "project_type": "ai-automation",
    "business_problem": "Customer requests require repeated manual triage.",
    "current_workflow": "A team member reviews each request manually.",
    "users": "Customer support team",
    "desired_outcome": "Reduce repetitive triage work.",
    "ai_workflow": "Classify incoming requests and suggest a response.",
}


def test_brief_uses_only_confirmed_answers() -> None:
    brief = generate_project_brief(configuration, COMPLETE_ANSWERS)

    assert brief.company_name == "Cynbit Technologies"
    assert brief.project_type_id == "ai-automation"
    assert brief.summary == COMPLETE_ANSWERS["business_problem"]
    assert brief.assumptions == []
    assert brief.estimation_notice


def test_brief_lists_unanswered_optional_questions() -> None:
    brief = generate_project_brief(configuration, COMPLETE_ANSWERS)

    open_question_ids = {item.question_id for item in brief.open_questions}
    assert "existing_systems" in open_question_ids
    assert "constraints" in open_question_ids
    assert "ai_workflow" not in open_question_ids


def test_brief_formats_selected_options_as_labels() -> None:
    answers = {
        "project_type": "software-development",
        "business_problem": "We need a customer portal.",
        "current_workflow": "Requests are handled by email.",
        "users": "Customers and staff",
        "desired_outcome": "A self-service portal.",
        "software_platforms": ["web", "api"],
    }
    brief = generate_project_brief(configuration, answers)
    platform_section = next(
        item for item in brief.sections if item.question_id == "software_platforms"
    )

    assert platform_section.value == "Web, API/backend"


def test_brief_endpoint_rejects_incomplete_required_answers() -> None:
    response = client.post(
        "/v1/configurations/cynbit/brief",
        json={"answers": {"project_type": "ai-automation"}},
    )

    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "required_answers_missing"


def test_brief_endpoint_returns_structured_brief() -> None:
    response = client.post(
        "/v1/configurations/cynbit/brief",
        json={"answers": COMPLETE_ANSWERS},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["summary"] == COMPLETE_ANSWERS["business_problem"]
    assert payload["assumptions"] == []
    assert payload["open_questions"]


def test_brief_endpoint_rejects_hidden_branch_answers() -> None:
    answers = {
        **COMPLETE_ANSWERS,
        "software_platforms": ["web"],
    }
    response = client.post(
        "/v1/configurations/cynbit/brief",
        json={"answers": answers},
    )

    assert response.status_code == 422
    assert response.json()["detail"][0]["code"] == "answer_for_hidden_question"


def test_same_brief_engine_supports_a_second_company_profile() -> None:
    studio = load_configuration("studio-example")
    answers = {
        "project_type": "website",
        "business_problem": "We need a clearer website for prospective clients.",
        "current_workflow": "Prospects currently contact the team by email.",
        "users": "Prospective clients",
        "desired_outcome": "Help visitors understand services and make an informed inquiry.",
        "website_goals": "Explain our services and collect structured project enquiries.",
    }

    brief = generate_project_brief(studio, answers)

    assert brief.company_name == "Independent Software Studio"
    assert brief.project_type_label == "Website or web presence"
    assert brief.configuration_id == "studio-example"


def test_brief_endpoint_does_not_accept_untrusted_extra_request_fields() -> None:
    response = client.post(
        "/v1/configurations/cynbit/brief",
        json={"answers": COMPLETE_ANSWERS, "persist": True},
    )

    assert response.status_code == 422
