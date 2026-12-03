import assert from "node:assert/strict";
import test from "node:test";

import {
  getVisibleQuestionIds,
  isAnswerComplete,
  pruneHiddenAnswers,
} from "./answers.ts";

const configuration = {
  id: "rules-test",
  schema_version: "1.0",
  company_name: "Rules Test",
  project_types: [],
  privacy_notice: "Test configuration.",
  submission_endpoint: null,
  questions: [
    {
      id: "project_type",
      label: "Project type",
      answer_type: "single_select",
      required: true,
      options: [
        { value: "ai", label: "AI" },
        { value: "web", label: "Web" },
      ],
      visible_when: [],
    },
    {
      id: "project_summary",
      label: "Project summary",
      answer_type: "short_text",
      required: false,
      options: [],
      visible_when: [],
    },
    {
      id: "ai_details",
      label: "AI details",
      answer_type: "long_text",
      required: false,
      options: [],
      visible_when: [
        { question_id: "project_type", operator: "equals", value: "ai" },
      ],
    },
    {
      id: "non_ai_details",
      label: "Non-AI details",
      answer_type: "long_text",
      required: false,
      options: [],
      visible_when: [
        { question_id: "project_type", operator: "not_equals", value: "ai" },
      ],
    },
    {
      id: "supported_project_details",
      label: "Supported project details",
      answer_type: "long_text",
      required: false,
      options: [],
      visible_when: [
        { question_id: "project_type", operator: "in", value: ["ai", "web"] },
      ],
    },
    {
      id: "platforms",
      label: "Platforms",
      answer_type: "multi_select",
      required: false,
      options: [
        { value: "api", label: "API" },
        { value: "web", label: "Web" },
      ],
      visible_when: [],
    },
    {
      id: "api_details",
      label: "API details",
      answer_type: "long_text",
      required: false,
      options: [],
      visible_when: [
        { question_id: "platforms", operator: "contains", value: "api" },
      ],
    },
    {
      id: "needs_approval",
      label: "Needs approval",
      answer_type: "boolean",
      required: false,
      options: [],
      visible_when: [],
    },
    {
      id: "approval_details",
      label: "Approval details",
      answer_type: "long_text",
      required: false,
      options: [],
      visible_when: [
        { question_id: "needs_approval", operator: "equals", value: false },
      ],
    },
    {
      id: "ready_details",
      label: "Ready details",
      answer_type: "long_text",
      required: false,
      options: [],
      visible_when: [
        { question_id: "project_summary", operator: "equals", value: "ready" },
      ],
    },
  ],
};

test("shows unconditional questions before a controlling answer is provided", () => {
  assert.deepEqual(getVisibleQuestionIds(configuration, {}), [
    "project_type",
    "project_summary",
    "platforms",
    "needs_approval",
  ]);
});

test("supports equals, not_equals, and in visibility operators", () => {
  const visible = getVisibleQuestionIds(configuration, {
    project_type: "ai",
  });

  assert.ok(visible.includes("ai_details"));
  assert.ok(visible.includes("supported_project_details"));
  assert.ok(!visible.includes("non_ai_details"));
});

test("supports contains for multi-select controlling answers", () => {
  const visible = getVisibleQuestionIds(configuration, {
    project_type: "web",
    platforms: ["web", "api"],
  });

  assert.ok(visible.includes("api_details"));
});

test("preserves boolean false as a valid controlling answer", () => {
  const visible = getVisibleQuestionIds(configuration, {
    project_type: "web",
    needs_approval: false,
  });

  assert.ok(visible.includes("approval_details"));
});

test("trims text before using it in dependent visibility conditions", () => {
  const visible = getVisibleQuestionIds(configuration, {
    project_type: "web",
    project_summary: "  ready  ",
  });

  assert.ok(visible.includes("ready_details"));
});

test("removes answers from branches that are no longer visible", () => {
  const answers = {
    project_type: "web",
    ai_details: "Old answer from the AI branch.",
    non_ai_details: "Current branch answer.",
  };

  assert.deepEqual(pruneHiddenAnswers(configuration, answers), {
    project_type: "web",
    non_ai_details: "Current branch answer.",
  });
});

test("treats false as complete but blank text and empty selections as incomplete", () => {
  assert.equal(isAnswerComplete(false), true);
  assert.equal(isAnswerComplete("  "), false);
  assert.equal(isAnswerComplete([]), false);
  assert.equal(isAnswerComplete(undefined), false);
});
