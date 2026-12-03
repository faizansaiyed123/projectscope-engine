import { useMemo, useState } from "react";
import {
  getVisibleQuestionIds,
  isAnswerComplete,
  pruneHiddenAnswers,
} from "../lib/answers";
import { generateProjectBrief } from "../services/discovery";
import type {
  AnswerMap,
  AnswerValue,
  CompanyConfiguration,
  DiscoveryQuestion,
  ProjectBrief,
} from "../types/discovery";
import { BriefReview } from "./BriefReview";
import { QuestionField } from "./QuestionField";

interface DiscoveryWizardProps {
  configuration: CompanyConfiguration;
  apiBaseUrl?: string;
}

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

function getQuestionProgress(
  visibleQuestions: DiscoveryQuestion[],
  currentQuestionId: string,
): number {
  const index = visibleQuestions.findIndex(
    (question) => question.id === currentQuestionId,
  );
  return index >= 0 ? index : 0;
}

export function DiscoveryWizard({
  configuration,
  apiBaseUrl,
}: DiscoveryWizardProps) {
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [currentQuestionId, setCurrentQuestionId] = useState("project_type");
  const [generatedBrief, setGeneratedBrief] = useState<ProjectBrief | null>(null);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [navigationError, setNavigationError] = useState<string | null>(null);

  // Conditional visibility is deterministic, so derive it from the loaded
  // configuration and current answers without making background API requests.
  const visibleQuestions = useMemo(() => {
    const visibleIds = new Set(getVisibleQuestionIds(configuration, answers));
    return configuration.questions.filter((question) => visibleIds.has(question.id));
  }, [configuration, answers]);

  const currentIndex = getQuestionProgress(visibleQuestions, currentQuestionId);
  const currentQuestion = visibleQuestions[currentIndex];
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] : undefined;
  // Required-field feedback is derived from the current input, not a potentially
  // stale server response that is still being refreshed in the background.
  const isCurrentRequiredMissing =
    currentQuestion?.required === true && !isAnswerComplete(currentAnswer);
  const progressPercent =
    visibleQuestions.length > 0
      ? ((currentIndex + (generatedBrief ? 1 : 0)) / visibleQuestions.length) * 100
      : 0;

  function updateAnswer(questionId: string, value: AnswerValue) {
    const nextAnswers = pruneHiddenAnswers(configuration, {
      ...answers,
      [questionId]: value,
    });

    setAnswers(nextAnswers);
    setGeneratedBrief(null);
    setNavigationError(null);
  }

  function handleBack() {
    if (currentIndex > 0) {
      setCurrentQuestionId(visibleQuestions[currentIndex - 1].id);
      setNavigationError(null);
    }
  }

  async function handleContinue() {
    if (!currentQuestion || isGeneratingBrief) {
      return;
    }

    if (isCurrentRequiredMissing) {
      setNavigationError("Please answer this required question before continuing.");
      return;
    }

    // Question progression and conditional visibility are resolved locally.
    // The backend is called only once, when the visitor requests the final brief.
    const nextQuestion = visibleQuestions[currentIndex + 1];

    if (nextQuestion) {
      setCurrentQuestionId(nextQuestion.id);
      setNavigationError(null);
      return;
    }

    setIsGeneratingBrief(true);
    setNavigationError(null);

    try {
      // The brief endpoint performs authoritative server-side answer validation,
      // including required fields, options, hidden questions and configuration IDs.
      const brief = await generateProjectBrief(
        configuration.id,
        answers,
        undefined,
        apiBaseUrl,
      );
      setGeneratedBrief(brief);
    } catch (error) {
      setNavigationError(
        error instanceof Error
          ? error.message
          : "The project brief could not be generated. Please try again.",
      );
    } finally {
      setIsGeneratingBrief(false);
    }
  }
  function handleEditBrief() {
    setGeneratedBrief(null);
    setCurrentQuestionId(
      visibleQuestions[visibleQuestions.length - 1]?.id ?? "project_type",
    );
  }

  function handleRestart() {
    setAnswers({});
    setCurrentQuestionId("project_type");
    setGeneratedBrief(null);
    setNavigationError(null);
  }

  if (generatedBrief) {
    return (
      <BriefReview
        brief={generatedBrief}
        submissionEndpoint={configuration.submission_endpoint}
        onBack={handleEditBrief}
        onRestart={handleRestart}
      />
    );
  }

  const answeredCount = visibleQuestions.filter((question) =>
    isAnswerComplete(answers[question.id]),
  ).length;
  const totalCount = visibleQuestions.length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="ProjectScope home">
          <BrandMark />
          <span>ProjectScope</span>
        </a>
        <div className="topbar-meta">
          <span className="topbar-company">
            Preview for {configuration.company_name}
          </span>
          <span className="topbar-divider" />
          <span className="secure-label">
            <span className="secure-dot" />
            Answers stay in this session
          </span>
        </div>
      </header>

      <main className="wizard-layout">
        <aside className="context-panel">
          <div className="context-topline">
            <span className="context-label">PROJECT DISCOVERY</span>
            <span className="context-version">01 / {configuration.schema_version}</span>
          </div>
          <div className="context-content">
            <p className="eyebrow">A BETTER FIRST CONVERSATION</p>
            <h1>Start with the problem. Shape the right solution.</h1>
            <p className="context-copy">
              A few thoughtful questions help the {configuration.company_name}
              team understand what you need before the first conversation.
            </p>
            <div className="context-divider" />
            <div className="context-points">
              <div className="context-point">
                <span className="point-number">01</span>
                <div>
                  <strong>Tell us what matters</strong>
                  <p>Explain the challenge in your own words.</p>
                </div>
              </div>
              <div className="context-point">
                <span className="point-number">02</span>
                <div>
                  <strong>Only relevant questions</strong>
                  <p>The next questions adapt to your project.</p>
                </div>
              </div>
              <div className="context-point">
                <span className="point-number">03</span>
                <div>
                  <strong>Clear next steps</strong>
                  <p>Review a structured, editable pre-discovery brief.</p>
                </div>
              </div>
            </div>
          </div>
          <div className="context-footer">
            <span className="privacy-lock" aria-hidden="true">⌑</span>
            <p>{configuration.privacy_notice}</p>
          </div>
        </aside>

        <section className="form-panel" aria-label="Project discovery questions">
          <div className="form-panel-heading">
            <div>
              <p className="eyebrow">LET'S GET TO KNOW YOUR PROJECT</p>
              <h2>A little context goes a long way.</h2>
            </div>
            <div className="step-counter" aria-live="polite">
              <strong>{String(currentIndex + 1).padStart(2, "0")}</strong>
              <span>/ {String(totalCount).padStart(2, "0")}</span>
            </div>
          </div>

          <div
            className="progress-track"
            role="progressbar"
            aria-label="Discovery progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progressPercent)}
          >
            <span style={{ width: `${progressPercent}%` }} />
          </div>

          {currentQuestion ? (
            <div className="question-area" key={currentQuestion.id}>
              <div className="question-step-label">
                QUESTION {String(currentIndex + 1).padStart(2, "0")}
              </div>
              <QuestionField
                question={currentQuestion}
                value={currentAnswer}
                onChange={(value) => updateAnswer(currentQuestion.id, value)}
                disabled={isGeneratingBrief}
              />
            </div>
          ) : (
            <div className="loading-questions" role="status">
              <span className="loading-spinner" />
              <span>Preparing your questions...</span>
            </div>
          )}

          {navigationError && (
            <p className="navigation-error" role="alert">
              {navigationError}
            </p>
          )}

          <div className="form-navigation">
            <button
              className="button button--secondary"
              type="button"
              onClick={handleBack}
              disabled={
                currentIndex === 0 ||
                !currentQuestion ||
                isGeneratingBrief
              }
            >
              <span aria-hidden="true">←</span>
              Back
            </button>
            <button
              className="button button--primary"
              type="button"
              onClick={handleContinue}
              disabled={
                !currentQuestion ||
                isGeneratingBrief ||
                (currentQuestion.required && isCurrentRequiredMissing)
              }
            >
              {isGeneratingBrief
                ? "Preparing brief..."
                : currentIndex === totalCount - 1
                  ? "Generate project brief"
                  : "Continue"}
              <span aria-hidden="true">→</span>
            </button>
          </div>

          <p className="form-footnote">
            You can move back and update your answers at any time.
          </p>

          <div className="form-bottomline">
            <span>POWERED BY PROJECTSCOPE ENGINE</span>
            <span>{answeredCount} of {totalCount} answered</span>
          </div>
        </section>
      </main>
    </div>
  );
}
