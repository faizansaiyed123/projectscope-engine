export type AnswerType =
  | "single_select"
  | "multi_select"
  | "short_text"
  | "long_text"
  | "boolean";

export type ConditionOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "in";

export type AnswerValue = string | boolean | string[];
export type AnswerMap = Record<string, AnswerValue>;
export type ConditionValue = string | boolean | string[];

export interface ProjectType {
  id: string;
  label: string;
  description: string;
}

export interface QuestionOption {
  value: string;
  label: string;
}

export interface VisibilityCondition {
  question_id: string;
  operator: ConditionOperator;
  value: ConditionValue;
}

export interface DiscoveryQuestion {
  id: string;
  label: string;
  description: string | null;
  answer_type: AnswerType;
  required: boolean;
  options: QuestionOption[];
  visible_when: VisibilityCondition[];
}

export interface CompanyConfiguration {
  id: string;
  schema_version: string;
  company_name: string;
  project_types: ProjectType[];
  questions: DiscoveryQuestion[];
  privacy_notice: string;
  submission_endpoint: string | null;
}

export interface DiscoveryEvaluation {
  visible_question_ids: string[];
  hidden_question_ids: string[];
  required_question_ids: string[];
  missing_required_question_ids: string[];
  answered_question_ids: string[];
  can_continue: boolean;
}

export interface BriefSection {
  question_id: string;
  label: string;
  answer_type: string;
  value: string | null;
  status: "confirmed" | "needs_clarification";
}

export interface OpenQuestion {
  question_id: string;
  label: string;
  reason: string;
}

export interface ProjectBrief {
  configuration_id: string;
  schema_version: string;
  company_name: string;
  title: string;
  project_type_id: string;
  project_type_label: string;
  summary: string;
  sections: BriefSection[];
  open_questions: OpenQuestion[];
  assumptions: string[];
  estimation_notice: string;
}
