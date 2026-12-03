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

export function pruneHiddenAnswers(
  configuration: CompanyConfiguration,
  answers: AnswerMap,
): AnswerMap {
  const visibleAnswers: AnswerMap = {};
  const conditionAnswers: AnswerMap = {};

  for (const question of configuration.questions) {
    const isVisible = question.visible_when.every((condition) =>
      matchesCondition(condition, conditionAnswers),
    );

    if (!isVisible || !Object.hasOwn(answers, question.id)) {
      continue;
    }

    const value = answers[question.id];
    visibleAnswers[question.id] = value;

    if (!isEmptyAnswer(value)) {
      conditionAnswers[question.id] = value;
    }
  }

  return visibleAnswers;
}

export function isAnswerComplete(value: AnswerValue | undefined): boolean {
  return value !== undefined && !isEmptyAnswer(value);
}
