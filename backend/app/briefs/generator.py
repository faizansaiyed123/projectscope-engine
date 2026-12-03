from app.configuration.models import CompanyConfig, Question
from app.discovery.engine import (
    AnswerMap,
    AnswerValidationError,
    evaluate_discovery,
)

from .models import BriefSection, OpenQuestion, ProjectBrief


class IncompleteBriefError(ValueError):
    def __init__(self, question_ids: list[str]) -> None:
        self.question_ids = tuple(question_ids)
        super().__init__("Required discovery answers are missing.")


def _format_answer(question: Question, value: str | bool | list[str]) -> str:
    if isinstance(value, bool):
        return "Yes" if value else "No"

    if isinstance(value, list):
        labels = {option.value: option.label for option in question.options}
        return ", ".join(labels.get(item, item) for item in value)

    if question.answer_type == "single_select":
        labels = {option.value: option.label for option in question.options}
        return labels.get(value, value)

    return value


def generate_project_brief(
    configuration: CompanyConfig,
    answers: AnswerMap,
) -> ProjectBrief:
    evaluation = evaluate_discovery(configuration, answers)

    if not evaluation.can_continue:
        raise IncompleteBriefError(
            list(evaluation.missing_required_question_ids)
        )

    questions_by_id = {
        question.id: question for question in configuration.questions
    }
    project_type_id = answers["project_type"]
    if not isinstance(project_type_id, str):
        raise AnswerValidationError([])

    project_types = {
        project_type.id: project_type
        for project_type in configuration.project_types
    }
    project_type = project_types[project_type_id]

    sections: list[BriefSection] = []
    open_questions: list[OpenQuestion] = []

    for question_id in evaluation.visible_question_ids:
        question = questions_by_id[question_id]
        answer = answers.get(question_id)

        if answer is None or answer == "" or answer == []:
            sections.append(
                BriefSection(
                    question_id=question.id,
                    label=question.label,
                    answer_type=question.answer_type,
                    value=None,
                    status="needs_clarification",
                )
            )
            open_questions.append(
                OpenQuestion(
                    question_id=question.id,
                    label=question.label,
                    reason="No answer was provided. Confirm this detail during discovery.",
                )
            )
            continue

        sections.append(
            BriefSection(
                question_id=question.id,
                label=question.label,
                answer_type=question.answer_type,
                value=_format_answer(question, answer),
                status="confirmed",
            )
        )

    summary_question = questions_by_id.get("business_problem")
    summary = "Not provided; clarification is required."
    if summary_question is not None:
        summary_answer = answers.get(summary_question.id)
        if isinstance(summary_answer, str) and summary_answer.strip():
            summary = summary_answer.strip()

    return ProjectBrief(
        configuration_id=configuration.id,
        schema_version=configuration.schema_version,
        company_name=configuration.company_name,
        title=f"{project_type.label} — project discovery brief",
        project_type_id=project_type.id,
        project_type_label=project_type.label,
        summary=summary,
        sections=sections,
        open_questions=open_questions,
        assumptions=[],
    )
