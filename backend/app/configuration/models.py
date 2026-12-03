from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, model_validator

AnswerType = Literal[
    "single_select",
    "multi_select",
    "short_text",
    "long_text",
    "boolean",
]
ConditionOperator = Literal["equals", "not_equals", "contains", "in"]
ConditionValue = str | bool | list[str]


class ConfigModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class ProjectType(ConfigModel):
    id: str = Field(min_length=1)
    label: str = Field(min_length=1)
    description: str = Field(min_length=1)


class QuestionOption(ConfigModel):
    value: str = Field(min_length=1)
    label: str = Field(min_length=1)


class VisibilityCondition(ConfigModel):
    question_id: str = Field(min_length=1)
    operator: ConditionOperator
    value: ConditionValue

    @model_validator(mode="after")
    def validate_operator_value(self) -> "VisibilityCondition":
        if self.operator == "in" and not isinstance(self.value, list):
            raise ValueError("The 'in' operator requires a list of values.")
        if self.operator != "in" and isinstance(self.value, list):
            raise ValueError(f"The '{self.operator}' operator does not accept a list.")
        if self.operator == "in" and isinstance(self.value, list):
            if not self.value or len(self.value) != len(set(self.value)):
                raise ValueError(
                    "The 'in' operator requires unique, non-empty candidate values."
                )
        return self


class Question(ConfigModel):
    id: str = Field(min_length=1)
    label: str = Field(min_length=1)
    description: str | None = None
    answer_type: AnswerType
    required: bool = False
    options: list[QuestionOption] = Field(default_factory=list)
    visible_when: list[VisibilityCondition] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_options(self) -> "Question":
        values = [option.value for option in self.options]
        if len(values) != len(set(values)):
            raise ValueError(f"Question '{self.id}' contains duplicate option values.")
        if self.answer_type in {"single_select", "multi_select"} and not self.options:
            raise ValueError(f"Question '{self.id}' requires options.")
        if self.answer_type not in {"single_select", "multi_select"} and self.options:
            raise ValueError(f"Question '{self.id}' cannot define options.")
        return self


class CompanyConfig(ConfigModel):
    id: str = Field(min_length=1)
    schema_version: str = Field(min_length=1)
    company_name: str = Field(min_length=1)
    project_types: list[ProjectType] = Field(min_length=1)
    questions: list[Question] = Field(min_length=1)
    privacy_notice: str = Field(min_length=1)
    submission_endpoint: HttpUrl | None = None

    @model_validator(mode="after")
    def validate_references(self) -> "CompanyConfig":
        if (
            self.submission_endpoint is not None
            and self.submission_endpoint.scheme != "https"
        ):
            raise ValueError("Submission endpoints must use HTTPS.")

        project_type_ids = [project_type.id for project_type in self.project_types]
        question_ids = [question.id for question in self.questions]

        if len(project_type_ids) != len(set(project_type_ids)):
            raise ValueError("Project type IDs must be unique.")
        if len(question_ids) != len(set(question_ids)):
            raise ValueError("Question IDs must be unique.")

        question_index = {
            question_id: index for index, question_id in enumerate(question_ids)
        }
        questions_by_id = {question.id: question for question in self.questions}
        project_type_question = questions_by_id.get("project_type")

        if project_type_question is None:
            raise ValueError("A 'project_type' question is required.")
        if question_ids[0] != "project_type":
            raise ValueError("The 'project_type' question must be first.")
        if project_type_question.visible_when:
            raise ValueError("The 'project_type' question cannot be conditional.")
        if project_type_question.answer_type != "single_select":
            raise ValueError("The 'project_type' question must be single-select.")
        if not project_type_question.required:
            raise ValueError("The 'project_type' question must be required.")

        configured_project_options = {
            option.value for option in project_type_question.options
        }
        if configured_project_options != set(project_type_ids):
            raise ValueError(
                "Project type options must match the configured project types."
            )

        for question in self.questions:
            for condition in question.visible_when:
                controlling_question = questions_by_id.get(condition.question_id)
                if controlling_question is None:
                    raise ValueError(
                        f"Question '{question.id}' references unknown question "
                        f"'{condition.question_id}'."
                    )
                if question_index[condition.question_id] >= question_index[question.id]:
                    raise ValueError(
                        f"Question '{question.id}' must only depend on "
                        "an earlier question."
                    )
                self._validate_condition_compatibility(
                    question.id, controlling_question, condition
                )

        return self

    @staticmethod
    def _validate_condition_compatibility(
        dependent_id: str,
        controlling_question: Question,
        condition: VisibilityCondition,
    ) -> None:
        controller_type = controlling_question.answer_type
        option_values = {option.value for option in controlling_question.options}
        value = condition.value

        if condition.operator in {"equals", "not_equals"}:
            if controller_type == "multi_select":
                raise ValueError(
                    f"Question '{dependent_id}' must use 'contains' for "
                    "multi-select conditions."
                )
            if controller_type == "boolean":
                if type(value) is not bool:
                    raise ValueError("Boolean conditions require a boolean value.")
            elif not isinstance(value, str):
                raise ValueError("This condition requires a string value.")
            elif controller_type == "single_select" and value not in option_values:
                raise ValueError(
                    "Condition value is not an option of the controlling question."
                )

        elif condition.operator == "contains":
            if controller_type != "multi_select" or not isinstance(value, str):
                raise ValueError(
                    "The 'contains' operator requires a multi-select question "
                    "and a string value."
                )
            if value not in option_values:
                raise ValueError(
                    "Condition value is not an option of the controlling question."
                )

        elif condition.operator == "in":
            if controller_type != "single_select" or not isinstance(value, list):
                raise ValueError(
                    "The 'in' operator requires a single-select question "
                    "and a list of values."
                )
            if not set(value).issubset(option_values):
                raise ValueError(
                    "Condition values must be valid options of the "
                    "controlling question."
                )
