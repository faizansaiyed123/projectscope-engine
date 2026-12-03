import type {
  AnswerMap,
  AnswerValue,
  CompanyConfiguration,
  VisibilityCondition,
} from "../types/discovery";

function isEmptyAnswer(value: AnswerValue): boolean {
  if (typeof value === "string") {
    return value.trim().length === 0;
  }

  if (Array.isArray(value)) {
    return value.length === 0;
  }

  return false;
}

function matchesCondition(
  condition: VisibilityCondition,
  answers: AnswerMap,
): boolean {
  const actual = answers[condition.question_id];

  if (actual === undefined || isEmptyAnswer(actual)) {
    return false;
  }

  const expected = condition.value;

  switch (condition.operator) {
    case "equals":
      return typeof actual === typeof expected && actual === expected;
    case "not_equals":
      return typeof actual === typeof expected && actual !== expected;
    case "contains":
      return (
        Array.isArray(actual) &&
        typeof expected === "string" &&
        actual.includes(expected)
      );
    case "in":
      return (
        typeof actual === "string" &&
        Array.isArray(expected) &&
        expected.includes(actual)
      );
    default:
      return false;
  }
}

/**
 * Resolve conditional question visibility locally from the loaded configuration.
 *
 * This mirrors the backend's ordered, deterministic condition evaluation. Text
 * values are trimmed before they control later questions, matching backend
 * answer normalization. The backend remains authoritative when a brief is
 * submitted; this function exists to keep the questionnaire responsive without
 * making network requests for every field change.
 */
export function getVisibleQuestionIds(
  configuration: CompanyConfiguration,
  answers: AnswerMap,
): string[] {
  const visibleQuestionIds: string[] = [];
  const acceptedAnswers: AnswerMap = {};

  for (const question of configuration.questions) {
    const isVisible = question.visible_when.every((condition) =>
      matchesCondition(condition, acceptedAnswers),
    );

    if (!isVisible) {
      continue;
    }

    visibleQuestionIds.push(question.id);

    if (!Object.hasOwn(answers, question.id)) {
      continue;
    }

    const submittedValue = answers[question.id];
    const normalizedValue =
      typeof submittedValue === "string"
        ? submittedValue.trim()
        : submittedValue;

    if (!isEmptyAnswer(normalizedValue)) {
      acceptedAnswers[question.id] = normalizedValue;
    }
  }

  return visibleQuestionIds;
}

/**
 * Keep only answers belonging to currently visible questions.
 *
 * A branch change removes answers from the old branch before they can be sent to
 * the backend. The final API submission still revalidates the entire answer map.
 */
export function pruneHiddenAnswers(
  configuration: CompanyConfiguration,
  answers: AnswerMap,
): AnswerMap {
  const visibleQuestionIds = new Set(
    getVisibleQuestionIds(configuration, answers),
  );
  const visibleAnswers: AnswerMap = {};

  for (const question of configuration.questions) {
    if (
      visibleQuestionIds.has(question.id) &&
      Object.hasOwn(answers, question.id)
    ) {
      visibleAnswers[question.id] = answers[question.id];
    }
  }

  return visibleAnswers;
}

export function isAnswerComplete(value: AnswerValue | undefined): boolean {
  return value !== undefined && !isEmptyAnswer(value);
}
