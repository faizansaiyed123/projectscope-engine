from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class BriefModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class BriefSection(BriefModel):
    question_id: str
    label: str
    answer_type: str
    value: str | None
    status: Literal["confirmed", "needs_clarification"]


class OpenQuestion(BriefModel):
    question_id: str
    label: str
    reason: str


class ProjectBrief(BriefModel):
    configuration_id: str
    schema_version: str
    company_name: str
    title: str
    project_type_id: str
    project_type_label: str
    summary: str
    sections: list[BriefSection] = Field(default_factory=list)
    open_questions: list[OpenQuestion] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    estimation_notice: str = (
        "No project cost, timeline, feasibility, or technical design is inferred."
    )
