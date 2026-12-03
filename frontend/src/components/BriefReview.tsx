import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { downloadBriefMarkdown } from "../lib/markdown";
import type { BriefSection, OpenQuestion, ProjectBrief } from "../types/discovery";

interface BriefReviewProps {
  brief: ProjectBrief;
  submissionEndpoint: string | null;
  onBack: () => void;
  onRestart: () => void;
}

type SubmissionState = "idle" | "submitting" | "sent" | "error";

export function BriefReview({
  brief,
  submissionEndpoint,
  onBack,
  onRestart,
}: BriefReviewProps) {
  const [summary, setSummary] = useState(brief.summary);
  const [sections, setSections] = useState<BriefSection[]>(brief.sections);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [consent, setConsent] = useState(false);
  const [submissionState, setSubmissionState] =
    useState<SubmissionState>("idle");
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  const openQuestions = useMemo<OpenQuestion[]>(
    () =>
      sections
        .filter((section) => section.value === null || !section.value.trim())
        .map((section) => ({
          question_id: section.question_id,
          label: section.label,
          reason: "No answer was provided. Confirm this detail during discovery.",
        })),
    [sections],
  );

  const editedBrief = useMemo<ProjectBrief>(
    () => ({
      ...brief,
      summary,
      sections: sections.map((section) => ({
        ...section,
        status:
          section.value === null || !section.value.trim()
            ? "needs_clarification"
            : "confirmed",
      })),
      open_questions: openQuestions,
    }),
    [brief, openQuestions, sections, summary],
  );

  function updateSection(questionId: string, value: string) {
    setSections((current) =>
      current.map((section) =>
        section.question_id === questionId ? { ...section, value } : section,
      ),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!submissionEndpoint || !consent) {
      return;
    }

    setSubmissionState("submitting");
    setSubmissionError(null);

    try {
      const response = await fetch(submissionEndpoint, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          source: "projectscope-engine",
          configuration_id: brief.configuration_id,
          contact: {
            full_name: fullName.trim(),
            email: email.trim(),
            company: company.trim() || null,
          },
          brief: editedBrief,
          consent_recorded: true,
        }),
      });

      if (!response.ok) {
        throw new Error(
          `The company endpoint returned HTTP ${response.status}.`,
        );
      }

      setSubmissionState("sent");
    } catch (error) {
      setSubmissionState("error");
      setSubmissionError(
        error instanceof Error
          ? error.message
          : "The brief could not be handed off. Please try again.",
      );
    }
  }

  return (
    <div className="app-shell brief-shell">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="ProjectScope home">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>ProjectScope</span>
        </a>
        <div className="topbar-meta">
          <span className="topbar-company">Pre-discovery brief</span>
          <span className="topbar-divider" />
          <span className="secure-label">Editable before handoff</span>
        </div>
      </header>

      <main className="brief-layout">
        <section className="brief-header">
          <div>
            <p className="eyebrow">YOUR PROJECT, IN ONE PLACE</p>
            <h1>{editedBrief.title}</h1>
            <p>
              Review the details below. You can edit any answer before
              exporting or handing the brief to the configured company endpoint.
            </p>
          </div>
          <div className="brief-header-meta">
            <span>{editedBrief.company_name}</span>
            <span>{editedBrief.project_type_label}</span>
          </div>
        </section>

        <section className="brief-summary-card" aria-labelledby="summary-title">
          <div className="brief-section-heading">
            <div>
              <span className="brief-section-number">01</span>
              <h2 id="summary-title">Project summary</h2>
            </div>
            <span className="brief-status brief-status--confirmed">Editable</span>
          </div>
          <p className="brief-help">
            This summary is based on the problem description you provided.
          </p>
          <textarea
            className="brief-editor brief-editor--summary"
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            rows={4}
            aria-label="Edit project summary"
          />
        </section>

        <section className="brief-sections" aria-labelledby="details-title">
          <div className="brief-section-heading brief-section-heading--main">
            <div>
              <span className="brief-section-number">02</span>
              <h2 id="details-title">Discovery details</h2>
            </div>
            <span className="brief-count">{sections.length} fields</span>
          </div>

          {sections.map((section, index) => (
            <article className="brief-detail" key={section.question_id}>
              <div className="brief-detail-heading">
                <div className="brief-detail-label">
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <h3>{section.label}</h3>
                </div>
                <span
                  className={
                    section.value === null || !section.value.trim()
                      ? "brief-status brief-status--open"
                      : "brief-status brief-status--confirmed"
                  }
                >
                  {section.value === null || !section.value.trim()
                    ? "Needs clarification"
                    : "Confirmed"}
                </span>
              </div>
              <textarea
                className="brief-editor"
                value={section.value ?? ""}
                placeholder="No answer provided yet. Add a detail or leave this open for discussion."
                rows={section.value && section.value.length > 120 ? 4 : 2}
                onChange={(event) =>
                  updateSection(section.question_id, event.target.value)
                }
                aria-label={`Edit ${section.label}`}
              />
            </article>
          ))}
        </section>

        <section className="open-questions-card" aria-labelledby="open-title">
          <div className="brief-section-heading">
            <div>
              <span className="brief-section-number">03</span>
              <h2 id="open-title">Open questions</h2>
            </div>
            <span className="brief-count">{openQuestions.length} remaining</span>
          </div>
          {openQuestions.length ? (
            <ul>
              {openQuestions.map((question) => (
                <li key={question.question_id}>
                  <strong>{question.label}</strong>
                  <span>{question.reason}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="brief-empty-state">
              No unanswered optional questions remain in this discovery session.
            </p>
          )}
        </section>

        <section className="assumptions-card">
          <div className="brief-section-heading">
            <div>
              <span className="brief-section-number">04</span>
              <h2>Assumptions</h2>
            </div>
            <span className="brief-status brief-status--confirmed">None added</span>
          </div>
          <p>
            ProjectScope has not inferred requirements or filled gaps. Any
            unanswered details remain visible as open questions.
          </p>
        </section>

        <section className="brief-notice">
          <span aria-hidden="true">i</span>
          <p>{editedBrief.estimation_notice} This is a pre-discovery brief, not
            a final specification.</p>
        </section>

        <section className="export-panel" aria-label="Brief export and handoff">
          <div className="export-heading">
            <p className="eyebrow">TAKE THE NEXT STEP</p>
            <h2>Keep a copy or share it with the company.</h2>
            <p>
              Your brief remains in this browser until you export it or
              explicitly submit it to a configured company endpoint.
            </p>
          </div>

          <div className="export-actions">
            <button
              className="button button--secondary"
              type="button"
              onClick={() => downloadBriefMarkdown(editedBrief)}
            >
              Export Markdown
            </button>
            <button
              className="button button--primary"
              type="button"
              onClick={() => window.print()}
            >
              Print / Save PDF
            </button>
          </div>

          {submissionEndpoint ? (
            <div className="handoff-panel">
              <h3>Send the brief to {editedBrief.company_name}</h3>
              {submissionState === "sent" ? (
                <div className="handoff-success" role="status">
                  The configured company endpoint accepted the request.
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <div className="handoff-fields">
                    <label>
                      Full name
                      <input
                        value={fullName}
                        onChange={(event) => setFullName(event.target.value)}
                        autoComplete="name"
                        required
                      />
                    </label>
                    <label>
                      Work email
                      <input
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="email"
                        required
                      />
                    </label>
                    <label>
                      Company <span>(optional)</span>
                      <input
                        value={company}
                        onChange={(event) => setCompany(event.target.value)}
                        autoComplete="organization"
                      />
                    </label>
                  </div>
                  <label className="consent-control">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(event) => setConsent(event.target.checked)}
                      required
                    />
                    <span>
                      I agree to send my contact details and this project brief
                      directly to the configured company endpoint.
                    </span>
                  </label>
                  {submissionError && (
                    <p className="handoff-error" role="alert">
                      {submissionError}
                    </p>
                  )}
                  <button
                    className="button button--primary"
                    type="submit"
                    disabled={!consent || submissionState === "submitting"}
                  >
                    {submissionState === "submitting"
                      ? "Sending..."
                      : "Submit project brief"}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="handoff-unconfigured">
              Company submission is not configured for this sample profile.
              Export your brief above; no contact or project details will be sent.
            </div>
          )}
        </section>

        <div className="brief-footer-actions">
          <button className="button button--secondary" type="button" onClick={onBack}>
            Back to discovery
          </button>
          <button className="text-button" type="button" onClick={onRestart}>
            Start a new brief
          </button>
        </div>
      </main>
    </div>
  );
}
