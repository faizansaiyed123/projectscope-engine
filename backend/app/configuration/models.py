from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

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

    @model_validator(mode="after")
    def validate_references(self) -> "CompanyConfig":
        project_type_ids = [project_type.id for project_type in self.project_types]
        question_ids = [question.id for question in self.questions]

        if len(project_type_ids) != len(set(project_type_ids)):
            raise ValueError("Project type IDs must be unique.")
        if len(question_ids) != len(set(question_ids)):
            raise ValueError("Question IDs must be unique.")

        question_index = {
            question_id: index for index, question_id in enumerate(question_ids)
        }
        project_type_question = next(
            (question for question in self.questions if question.id == "project_type"),
            None,
        )

        if project_type_question is None:
            raise ValueError("A 'project_type' question is required.")

        if project_type_question.answer_type != "single_select":
            raise ValueError("The 'project_type' question must be single-select.")

        if {option.value for option in project_type_question.options} != set(project_type_ids):
            raise ValueError("Project type options must match the configured project types.")

        for question in self.questions:
            for condition in question.visible_when:
                if condition.question_id not in question_index:
                    raise ValueError(
                        f"Question '{question.id}' references unknown question "
                        f"'{condition.question_id}'."
                    )
                if question_index[condition.question_id] >= question_index[question.id]:
                    raise ValueError(
                        f"Question '{question.id}' must only depend on an earlier question."
                    )

        return self
