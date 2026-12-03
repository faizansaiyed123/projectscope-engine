import { useEffect, useMemo, useRef, useState } from "react";
import { isAnswerComplete, pruneHiddenAnswers } from "../lib/answers";
import { evaluateDiscovery, generateProjectBrief } from "../services/discovery";
import type {
  AnswerMap,
  AnswerValue,
  CompanyConfiguration,
  DiscoveryEvaluation,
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
  const [evaluation, setEvaluation] = useState<DiscoveryEvaluation | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(true);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);
  const [currentQuestionId, setCurrentQuestionId] = useState("project_type");
  const [generatedBrief, setGeneratedBrief] = useState<ProjectBrief | null>(null);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [isContinuing, setIsContinuing] = useState(false);
  const [navigationError, setNavigationError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const requestSequence = useRef(0);

  useEffect(() => {
    const sequence = ++requestSequence.current;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      // Background validation must not disable navigation while a visitor types.
      setEvaluationError(null);

      evaluateDiscovery(
        configuration.id,
        answers,
        controller.signal,
        apiBaseUrl,
      )
        .then((result) => {
          if (sequence === requestSequence.current) {
            setEvaluation(result);
            setIsEvaluating(false);
          }
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted || sequence !== requestSequence.current) {
            return;
          }

          setEvaluationError(
            error instanceof Error
              ? error.message
              : "We could not validate your answers. Please try again.",
          );
          setIsEvaluating(false);
        });
    }, 180);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [configuration.id, answers, apiBaseUrl, retryCount]);

  const visibleQuestions = useMemo(() => {
    if (!evaluation) {
      return [];
    }

    const visibleIds = new Set(evaluation.visible_question_ids);
    return configuration.questions.filter((question) => visibleIds.has(question.id));
  }, [configuration.questions, evaluation]);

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
    setEvaluationError(null);
    setNavigationError(null);
  }

  function handleBack() {
    if (currentIndex > 0) {
      setCurrentQuestionId(visibleQuestions[currentIndex - 1].id);
      setNavigationError(null);
    }
  }

  async function handleContinue() {
    if (
      !currentQuestion ||
      !evaluation ||
      isEvaluating ||
      isContinuing ||
      isGeneratingBrief
    ) {
      return;
    }

    if (isCurrentRequiredMissing) {
      setNavigationError("Please answer this required question before continuing.");
      return;
    }

    // Validate the latest answers on click. Background validation is intentionally
    // non-blocking, so it may still be processing the most recent keystroke.
    const sequence = ++requestSequence.current;
    setIsContinuing(true);
    setNavigationError(null);

    try {
      const latestEvaluation = await evaluateDiscovery(
        configuration.id,
        answers,
        undefined,
        apiBaseUrl,
      );

      if (sequence !== requestSequence.current) {
        return;
      }

      setEvaluation(latestEvaluation);

      const latestVisibleIds = new Set(latestEvaluation.visible_question_ids);
      const latestVisibleQuestions = configuration.questions.filter((question) =>
        latestVisibleIds.has(question.id),
      );
      const latestCurrentIndex = latestVisibleQuestions.findIndex(
        (question) => question.id === currentQuestion.id,
      );

      if (latestCurrentIndex < 0) {
        const firstVisible = latestVisibleQuestions[0];
        if (firstVisible) {
          setCurrentQuestionId(firstVisible.id);
        }
        return;
      }

      const nextQuestion = latestVisibleQuestions[latestCurrentIndex + 1];

      if (nextQuestion) {
        setCurrentQuestionId(nextQuestion.id);
        return;
      }

      if (!latestEvaluation.can_continue) {
        const firstMissing = latestVisibleQuestions.find((question) =>
          latestEvaluation.missing_required_question_ids.includes(question.id),
        );

        if (firstMissing) {
          setCurrentQuestionId(firstMissing.id);
          setNavigationError("A required answer is still missing.");
        } else {
          setNavigationError(
            "We could not confirm that all required answers are complete. Please try again.",
          );
        }
        return;
      }

      setIsGeneratingBrief(true);
      const brief = await generateProjectBrief(
        configuration.id,
        answers,
        undefined,
        apiBaseUrl,
      );

      if (sequence === requestSequence.current) {
        setGeneratedBrief(brief);
      }
    } catch (error) {
      if (sequence === requestSequence.current) {
        setNavigationError(
          error instanceof Error
            ? error.message
            : "We could not validate your answers. Please try again.",
        );
      }
    } finally {
      setIsContinuing(false);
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
    setIsEvaluating(true);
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

  const answeredCount = evaluation?.answered_question_ids.length ?? 0;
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

          {evaluationError && (
            <div className="inline-error" role="alert">
              <p>{evaluationError}</p>
              <button
                className="text-button"
                onClick={() => {
                  setIsEvaluating(true);
                  setRetryCount((count) => count + 1);
                }}
                type="button"
              >
                Retry
              </button>
            </div>
          )}

          {currentQuestion ? (
            <div className="question-area" key={currentQuestion.id}>
              <div className="question-step-label">
                QUESTION {String(currentIndex + 1).padStart(2, "0")}
              </div>
              <QuestionField
                question={currentQuestion}
                value={currentAnswer}
                onChange={(value) => updateAnswer(currentQuestion.id, value)}
                disabled={isContinuing || isGeneratingBrief}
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
                isEvaluating ||
                isContinuing ||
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
                isEvaluating ||
                isContinuing ||
                isGeneratingBrief ||
                evaluationError !== null ||
                (currentQuestion.required && isCurrentRequiredMissing)
              }
            >
              {isGeneratingBrief
                ? "Preparing brief..."
                : isContinuing
                  ? "Checking answers..."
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
