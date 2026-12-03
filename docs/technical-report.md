# ProjectScope Engine — Technical Report

**Assessment:** Full Stack Developer Intern — Improve Cynbit's Website  
**Candidate:** Faizan Saiyed  
**Date:** 3 December 2026  
**Repository:** https://github.com/faizansaiyed123/projectscope-engine

## 1. Executive summary

ProjectScope is an embeddable, configurable project discovery and pre-discovery brief engine for software companies, agencies, and product studios.

The first demonstration is configured around service areas that Cynbit publicly presents. It improves the start of the project enquiry journey by guiding a visitor through relevant questions, validating requirements, identifying missing details, and generating an editable pre-discovery brief.

The implementation is an independent prototype. It does not modify Cynbit's production website, connect to Cynbit's internal systems, or send visitor data to Cynbit.

## 2. Existing website analysis

The public website reviewed for this assessment:

- Homepage: https://cynbit.in/
- Services: https://cynbit.in/services
- Contact: https://cynbit.in/contact

### User perspective

Cynbit presents a discovery-oriented process and a range of technical services, including AI automation, custom software, cloud/backend systems, and digital growth services.

The contact journey offers a starting point for visitors to describe their requirements. A free-text project message is flexible, but it can leave a visitor unsure what information is useful and may give the delivery team an inconsistent level of detail before an initial conversation.

A visitor who writes "I want an AI automation platform" may not yet know to explain the process being automated, affected users, current tools, data sources, or constraints.

### Developer and business perspective

The service categories differ materially. AI automation, web/mobile development, cloud work, and technical SEO need different follow-up questions. A single fixed form either asks irrelevant questions or fails to collect useful context.

A reusable, configuration-driven intake experience can adapt to a company's services without hardcoding one company's form into the application.

### Improvement opportunity

Add a guided discovery experience that:

1. Starts with the visitor's project category and business problem.
2. Asks relevant follow-up questions based on configured rules.
3. Validates answer types and required fields.
4. Distinguishes confirmed answers from unanswered items.
5. Produces an editable pre-discovery brief for review and optional handoff.

This improves the quality and structure of an initial enquiry. Actual conversion-rate improvement remains a hypothesis until measured on a production website.

## 3. Proposed solution

### Visitor journey

1. The website loads a company-specific configuration.
2. The visitor selects a project category.
3. The engine displays the relevant questions one at a time.
4. The visitor can move backwards and update answers.
5. Conditional visibility is recalculated locally from the loaded configuration as controlling answers change; obsolete branch answers are removed immediately.
6. No evaluation request is sent while the visitor types or moves between questions.
7. The backend validates the complete answer set when the visitor requests the final brief.
8. ProjectScope generates a structured pre-discovery brief.
8. The visitor edits the brief and exports Markdown or opens a print-ready view for saving as PDF.
9. If the company has configured an HTTPS intake endpoint, the visitor can explicitly consent to send their contact details and brief to that endpoint.

### What the brief contains

- Selected project category.
- Visitor's problem statement.
- Confirmed answers, displayed under their configured question labels.
- Unanswered optional questions that need clarification.
- An explicit assumptions section.
- A notice that no costs, schedule, feasibility, or architecture have been inferred.

The output is a pre-discovery brief, not a final specification or delivery estimate.

## 4. Architecture

~~~mermaid
flowchart TD
    A[Company website] --> B[ProjectScope Web Component]
    B --> C[React discovery UI]
    C --> D[FastAPI configuration API]
    D --> E[Pydantic configuration validation]
    C --> F[Local deterministic visibility rules]
    F --> G[Pruned current answer state]
    C --> H[FastAPI brief endpoint]
    H --> I[Structured brief generator]
    I --> J[Editable brief in browser]
    J --> K[Markdown export]
    J --> L[Browser print / Save as PDF]
    J --> M[Optional company-owned HTTPS endpoint]
~~~

### Frontend

- React provides the discovery and brief-review interfaces.
- Conditional visibility and obsolete-answer pruning are derived locally from the loaded configuration, with no per-keystroke or per-question navigation requests.
- TypeScript defines the configuration, answer, evaluation, and brief contracts.
- Vite builds the standalone demonstration and a separate Web Component entry.
- The Web Component mounts React inside Shadow DOM to isolate its styling from a host website.
- The widget accepts config-id and api-base-url attributes.

### Backend

- FastAPI exposes configuration, evaluation, and brief-generation endpoints.
- Pydantic validates configuration and request/response structures.
- The discovery evaluator interprets conditional rules deterministically.
- The brief generator converts validated answers into structured sections without guessing missing information.

### Configuration

Company profiles are versioned JSON files. Each profile defines project categories, questions, answer types, option sets, conditional rules, privacy wording, and an optional submission endpoint.

Two profiles are included:

- cynbit: a Cynbit-oriented assessment demonstration based on publicly presented service areas.
- studio-example: a generic software-studio profile demonstrating reuse by a second company type.

## 5. API contract

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | /health | Service health |
| GET | /v1/configurations/{configuration_id} | Return a validated company profile |
| POST | /v1/configurations/{configuration_id}/evaluate | Evaluate visibility and required-answer status |
| POST | /v1/configurations/{configuration_id}/brief | Generate a validated pre-discovery brief |

Invalid answers and missing required answers return structured HTTP 422 responses. Unknown configuration IDs return HTTP 404.

The evaluation endpoint remains available for API consumers that need server-side visibility and completion information. The standalone questionnaire resolves conditional visibility locally, without invoking this endpoint during typing or ordinary navigation. The brief endpoint independently reruns backend validation on the complete submitted answer set before returning the visitor's editable brief.

## 6. Validation and correctness

The configuration and discovery layers validate:

- Duplicate project and question IDs.
- Unknown conditional references.
- Forward dependencies and cycles.
- Operator compatibility with answer type.
- Select-option values and duplicate multi-select values.
- Strict answer types, configured options, and text length limits.
- Answers submitted for questions that are no longer visible.
- Required-answer completeness before a brief can be generated.
- HTTPS-only company submission endpoint configuration.

Conditional rules support equals, not_equals, contains, and in. Multiple conditions on one question use AND semantics. An unanswered controlling question does not make a condition true.

## 7. Data handling and privacy

This prototype does not provide a database or application-level persistence for visitor answers.

- Answers stay in React state for the active browser session.
- Conditional visibility and answer pruning are computed locally from the company configuration; no API call is made for individual keystrokes or ordinary question navigation.
- The final brief request sends the answer set to the API for authoritative validation and generation; the API does not write it to a database.
- The brief is held in browser memory and can be downloaded by the visitor.
- Company handoff is disabled unless a company explicitly configures an HTTPS endpoint.
- When configured, the browser sends contact details and the brief directly to that endpoint only after visitor consent.

The company operating the endpoint must provide its own privacy notice, CORS configuration, retention policy, access control, and submission handling.

## 8. Deployment

### Frontend

Deploy the frontend directory to Vercel. The build outputs:

- dist/ — standalone demonstration.
- dist/widget/projectscope-widget.js — embeddable Web Component bundle.

Build-time variables:

- VITE_API_BASE_URL
- VITE_COMPANY_CONFIG_ID

### Backend

The repository includes a Render Blueprint (render.yaml) for the Docker-based FastAPI service. It uses backend as the root directory, backend/Dockerfile as its Dockerfile, and /health as its health check. The Blueprint requests CORS_ORIGINS during initial service creation so the exact frontend origin can be entered without committing a deployment-specific domain.

Docker Compose runs both services locally.

## 9. Testing strategy

Backend tests cover health, configuration validation, conditional question evaluation, answer validation, API error handling, brief generation, open-question reporting, and reuse of a second company profile. Frontend rule tests cover local visibility for all four condition operators, boolean false values, text normalization, and removal of answers from hidden branches.

The GitHub Actions workflow ran successfully for the submitted main-branch commit.

Verified CI results:
- Backend: 37 tests passed on Python 3.13.
- Frontend: TypeScript strict type-check passed.
- Standalone application: Vite production build passed.
- Embeddable Web Component: Vite production build passed.
- Docker Compose: configuration validation passed.
- Backend Docker image: build passed.
- Frontend Docker image: build passed.

The successful source and container verification workflow is available at:
https://github.com/faizansaiyed123/projectscope-engine/actions/runs/47038443512

The backend job reported one Starlette deprecation warning related to the httpx-based TestClient integration. The frontend widget build reported a deprecation warning for Rollup's inlineDynamicImports option. Neither warning caused the CI run to fail and both should be reviewed during maintenance.

## 10. Results and limitations

### Delivered in this prototype

- Separate React/Vite frontend and FastAPI backend.
- Dockerfiles and Docker Compose setup.
- Configurable Cynbit and generic studio profiles.
- Deterministic conditional question engine.
- Guided visitor questionnaire.
- Editable pre-discovery brief generation.
- Markdown export and browser print-to-PDF workflow.
- Embeddable Web Component with Shadow DOM.
- Optional consent-based company endpoint handoff.
- Tests, CI workflow, README, and this report.

### Explicit limitations

- No production changes were made to cynbit.in.
- No private Cynbit CRM, data, or endpoint was available or used.
- The Cynbit sample does not have a configured submission destination.
- No company dashboard, billing, database, or hosted multi-tenant service is included.
- No conversion uplift is claimed; that requires a production experiment.
- No project cost, timeline, feasibility, or architecture is estimated.
- A configured company intake endpoint must implement the expected JSON contract and allow the host website via CORS.

## 11. Conclusion

ProjectScope addresses the early project-enquiry problem with a working, reusable engineering component rather than a replacement contact form. Its configurable discovery engine, explicit uncertainty handling, editable brief, and independent embedding model make the same codebase adaptable to other software companies and agencies.

The prototype is designed to be demonstrated independently and can be deployed by a company alongside its own website and backend endpoint.
