from dataclasses import dataclass
from typing import TypeAlias

from app.configuration.models import CompanyConfig, Question, VisibilityCondition

AnswerValue: TypeAlias = str | bool | list[str]
AnswerMap: TypeAlias = dict[str, AnswerValue]

MAX_SHORT_TEXT_LENGTH = 300
MAX_LONG_TEXT_LENGTH = 5_000


@dataclass(frozen=True)
class AnswerIssue:
    question_id: str
    code: str
    message: str


class AnswerValidationError(ValueError):
    def __init__(self, issues: list[AnswerIssue]) -> None:
        self.issues = tuple(issues)
        super().__init__("One or more answers are invalid.")


@dataclass(frozen=True)
class DiscoveryEvaluation:
    visible_question_ids: tuple[str, ...]
    hidden_question_ids: tuple[str, ...]
    required_question_ids: tuple[str, ...]
    missing_required_question_ids: tuple[str, ...]
    answered_question_ids: tuple[str, ...]

    @property
    def can_continue(self) -> bool:
        return not self.missing_required_question_ids


def _condition_matches(condition: VisibilityCondition, answers: AnswerMap) -> bool:
    if condition.question_id not in answers:
        return False

    actual = answers[condition.question_id]
    expected = condition.value

    if condition.operator == "equals":
        return type(actual) is type(expected) and actual == expected
    if condition.operator == "not_equals":
        return type(actual) is type(expected) and actual != expected
    if condition.operator == "contains":
        return (
            isinstance(actual, list)
            and isinstance(expected, str)
            and expected in actual
        )
    if condition.operator == "in":
        return (
            isinstance(actual, str)
            and isinstance(expected, list)
            and actual in expected
        )

    return False


def _is_visible(question: Question, answers: AnswerMap) -> bool:
    return all(
        _condition_matches(condition, answers)
        for condition in question.visible_when
    )


def _validate_answer(
    question: Question,
    value: object,
) -> tuple[AnswerValue | None, str | None]:
    option_values = {option.value for option in question.options}

    if question.answer_type == "single_select":
        if not isinstance(value, str):
            return None, "Expected one selected option."
        if value not in option_values:
            return None, "Select an available option."
        return value, None

    if question.answer_type == "multi_select":
        if not isinstance(value, list) or any(
            not isinstance(item, str) for item in value
        ):
            return None, "Expected a list of selected options."
        if len(value) != len(set(value)):
            return None, "Duplicate selections are not allowed."
        if not set(value).issubset(option_values):
            return None, "One or more selections are not available."
        return value, None

    if question.answer_type == "boolean":
        if type(value) is not bool:
            return None, "Expected a true or false answer."
        return value, None

    if not isinstance(value, str):
        return None, "Expected a text answer."

    normalized = value.strip()
    maximum = (
        MAX_SHORT_TEXT_LENGTH
        if question.answer_type == "short_text"
        else MAX_LONG_TEXT_LENGTH
    )
    if len(normalized) > maximum:
        return None, f"Answer must be {maximum} characters or fewer."
    return normalized, None


def _is_empty(value: AnswerValue) -> bool:
    if isinstance(value, str):
        return not value.strip()
    if isinstance(value, list):
        return not value
    return False


def evaluate_discovery(
    configuration: CompanyConfig,
    answers: AnswerMap | None = None,
) -> DiscoveryEvaluation:
    submitted_answers = answers or {}
    questions_by_id = {question.id: question for question in configuration.questions}
    issues: list[AnswerIssue] = []

    for question_id in submitted_answers:
        if question_id not in questions_by_id:
            issues.append(
                AnswerIssue(
                    question_id=question_id,
                    code="unknown_question",
                    message="This question is not part of the configuration.",
                )
            )

    accepted_answers: AnswerMap = {}
    visible_ids: list[str] = []
    hidden_ids: list[str] = []
    required_ids: list[str] = []
    missing_ids: list[str] = []
    answered_ids: list[str] = []

    for question in configuration.questions:
        is_currently_visible = _is_visible(question, accepted_answers)
        submitted = question.id in submitted_answers

        if not is_currently_visible:
            hidden_ids.append(question.id)
            if submitted:
                issues.append(
                    AnswerIssue(
                        question_id=question.id,
                        code="answer_for_hidden_question",
                        message=(
                            "Remove this answer because the question is "
                            "not currently visible."
                        ),
                    )
                )
            continue

        visible_ids.append(question.id)
        if question.required:
            required_ids.append(question.id)

        if not submitted:
            if question.required:
                missing_ids.append(question.id)
            continue

        normalized, error = _validate_answer(
            question,
            submitted_answers[question.id],
        )
        if error:
            issues.append(
                AnswerIssue(
                    question_id=question.id,
                    code="invalid_answer",
                    message=error,
                )
            )
            if question.required:
                missing_ids.append(question.id)
            continue

        assert normalized is not None
        if _is_empty(normalized):
            if question.required:
                missing_ids.append(question.id)
            continue

        accepted_answers[question.id] = normalized
        answered_ids.append(question.id)

    if issues:
        raise AnswerValidationError(issues)

    return DiscoveryEvaluation(
        visible_question_ids=tuple(visible_ids),
        hidden_question_ids=tuple(hidden_ids),
        required_question_ids=tuple(required_ids),
        missing_required_question_ids=tuple(missing_ids),
        answered_question_ids=tuple(answered_ids),
    )
