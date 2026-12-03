import { useEffect, useMemo, useRef, useState } from "react";
import { pruneHiddenAnswers } from "../lib/answers";
import { evaluateDiscovery } from "../services/discovery";
import type {
  AnswerMap,
  AnswerValue,
  CompanyConfiguration,
  DiscoveryEvaluation,
  DiscoveryQuestion,
} from "../types/discovery";
import { QuestionField } from "./QuestionField";

interface DiscoveryWizardProps {
  configuration: CompanyConfiguration;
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

function CompletionPanel({
  answeredCount,
  onEdit,
  onRestart,
}: {
  answeredCount: number;
  onEdit: () => void;
  onRestart: () => void;
}) {
  return (
    <section className="completion-panel" aria-labelledby="completion-title">
      <div className="completion-icon" aria-hidden="true">
        <span>✓</span>
      </div>
      <p className="eyebrow">DISCOVERY COMPLETE</p>
      <h1 id="completion-title">You have a clearer starting point.</h1>
      <p className="completion-copy">
        Your answers have been checked for completeness. This prototype has not
        generated a project brief or sent your details to the company.
      </p>
      <div className="completion-stats">
        <div>
          <strong>{answeredCount}</strong>
          <span>Questions answered</span>
        </div>
        <div>
          <strong>0</strong>
          <span>Details submitted</span>
        </div>
      </div>
      <div className="privacy-callout">
        <span className="privacy-symbol" aria-hidden="true">i</span>
        <p>
          Your answers were used to guide and validate this session only. They
          are not saved by this prototype.
        </p>
      </div>
      <div className="completion-actions">
        <button className="button button--secondary" onClick={onEdit} type="button">
          Edit answers
        </button>
        <button className="button button--primary" onClick={onRestart} type="button">
          Start again
        </button>
      </div>
    </section>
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

export function DiscoveryWizard({ configuration }: DiscoveryWizardProps) {
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [evaluation, setEvaluation] = useState<DiscoveryEvaluation | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(true);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);
  const [currentQuestionId, setCurrentQuestionId] = useState("project_type");
  const [isComplete, setIsComplete] = useState(false);
  const [navigationError, setNavigationError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const requestSequence = useRef(0);

  useEffect(() => {
    const sequence = ++requestSequence.current;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      setIsEvaluating(true);
      setEvaluationError(null);

      evaluateDiscovery(configuration.id, answers, controller.signal)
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
  }, [configuration.id, answers, retryCount]);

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
  const isCurrentRequiredMissing =
    currentQuestion?.required === true &&
    evaluation?.missing_required_question_ids.includes(currentQuestion.id) === true;
  const progressPercent = isComplete
    ? 100
    : visibleQuestions.length > 0
      ? ((currentIndex + 1) / visibleQuestions.length) * 100
      : 0;

  function updateAnswer(questionId: string, value: AnswerValue) {
    const nextAnswers = pruneHiddenAnswers(configuration, {
      ...answers,
      [questionId]: value,
    });

    setIsEvaluating(true);
    setAnswers(nextAnswers);
    setIsComplete(false);
    setNavigationError(null);
  }

  function handleBack() {
    if (currentIndex > 0) {
      setCurrentQuestionId(visibleQuestions[currentIndex - 1].id);
      setNavigationError(null);
    }
  }

  function handleContinue() {
    if (!currentQuestion || !evaluation || isEvaluating) {
      return;
    }

    if (isCurrentRequiredMissing) {
      setNavigationError("Please answer this required question before continuing.");
      return;
    }

    const nextQuestion = visibleQuestions[currentIndex + 1];

    if (nextQuestion) {
      setCurrentQuestionId(nextQuestion.id);
      setNavigationError(null);
      return;
    }

    if (!evaluation.can_continue) {
      const firstMissing = visibleQuestions.find((question) =>
        evaluation.missing_required_question_ids.includes(question.id),
      );

      if (firstMissing) {
        setCurrentQuestionId(firstMissing.id);
        setNavigationError("A required answer is still missing.");
        return;
      }
    }

    setIsComplete(true);
    setNavigationError(null);
  }

  function handleEdit() {
    setIsComplete(false);
    setCurrentQuestionId(visibleQuestions[0]?.id ?? "project_type");
    setNavigationError(null);
  }

  function handleRestart() {
    setIsEvaluating(true);
    setAnswers({});
    setCurrentQuestionId("project_type");
    setIsComplete(false);
    setNavigationError(null);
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
            No account needed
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
                  <p>See what is covered and what still needs detail.</p>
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
          {isComplete ? (
            <CompletionPanel
              answeredCount={answeredCount}
              onEdit={handleEdit}
              onRestart={handleRestart}
            />
          ) : (
            <>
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
                    onClick={() => setRetryCount((count) => count + 1)}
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
                  disabled={currentIndex === 0 || !currentQuestion || isEvaluating}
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
                    evaluationError !== null ||
                    (currentQuestion.required && isCurrentRequiredMissing)
                  }
                >
                  {currentIndex === totalCount - 1 ? "Finish discovery" : "Continue"}
                  <span aria-hidden="true">→</span>
                </button>
              </div>

              <p className="form-footnote">
                You can move back and update your answers at any time.
              </p>
            </>
          )}

          <div className="form-bottomline">
            <span>POWERED BY PROJECTSCOPE ENGINE</span>
            <span>
              {answeredCount} of {totalCount} answered
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}
