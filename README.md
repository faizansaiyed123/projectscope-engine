# ProjectScope Engine

An embeddable, configurable project discovery and pre-discovery brief engine for software companies, agencies, and product studios.

> **Status:** In development. The backend currently provides validated company configurations and a deterministic discovery rule evaluator. The visitor-facing questionnaire is not implemented yet.

## Purpose

ProjectScope helps a prospective client turn an initial business idea into a structured brief that a company's team can review before a discovery conversation.

The engine is intended to be reusable across companies. Each company can provide its own branding, service categories, discovery questions, conditional rules, privacy notice, and submission destination without changing the shared discovery engine.

The first demonstration uses a Cynbit-oriented configuration. The core product remains company-neutral.

## Product principles

- Guide visitors through relevant questions instead of presenting one generic inquiry form.
- Keep confirmed answers, unanswered items, and assumptions clearly distinguishable.
- Never invent project cost, delivery dates, feasibility, or technical requirements.
- Let visitors review and edit their information before explicitly submitting it.
- Keep company configurations portable and independently deployable.
- Do not persist visitor answers during discovery evaluation.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript 7, and Vite 8 |
| Embedding | Web Component with Shadow DOM style isolation (planned) |
| Backend | Python 3.13 and FastAPI |
| Validation | Pydantic |
| Discovery configuration | Versioned JSON |
| Frontend tests | Vitest (planned) |
| Backend tests | Pytest |
| Local environment | Separate Dockerfiles with Docker Compose |
| Frontend hosting | Vercel |
| Backend hosting | Render |

The frontend and backend live in separate top-level directories and have independent Dockerfiles.

## Configuration model

Company-specific discovery behavior is defined as JSON and validated by Pydantic before it is exposed through the API. A configuration contains project types, ordered questions, answer types, select options, required fields, conditional visibility rules, and a privacy notice.

Supported answer types are single_select, multi_select, short_text, long_text, and boolean.

Conditional rules support equals, not_equals, contains, and in. Multiple conditions on one question are combined with AND semantics. Conditions must refer to an earlier question and use an operator compatible with that question's answer type. An unanswered controlling question does not satisfy a condition, including not_equals.

The initial Cynbit configuration is based on publicly presented service areas: AI automation, web/mobile software, cloud systems, and technical SEO. It is an assessment demonstration, not a configuration supplied or approved by Cynbit.

## Discovery evaluation

The evaluator is deterministic and stateless. It receives a configuration and the current answer map, then returns visible and hidden question IDs, required questions, missing required answers, and whether the visitor can continue. It does not generate project estimates or infer missing answers.

Answers for unknown or currently hidden questions are rejected. This means the frontend must clear answers when a visitor changes a selection and a previously visible branch becomes hidden.

Text answers are trimmed and limited to 300 characters for short text and 5,000 characters for long text. Selected values must match configured options, and duplicate multi-select values are rejected.

Evaluation requests are processed by the configured backend in memory. This API does not persist visitor answers. The company should disclose this processing in the notice shown to visitors.

## API

- GET /health — service health.
- GET /v1/configurations/{configuration_id} — retrieve a validated company configuration.
- POST /v1/configurations/{configuration_id}/evaluate — evaluate current answers against the configuration.

Example request:

~~~json
{
  "answers": {
    "project_type": "ai-automation",
    "business_problem": "Customer requests require repeated manual triage."
  }
}
~~~

Example command:

~~~bash
curl -X POST http://localhost:8000/v1/configurations/cynbit/evaluate \
  -H "Content-Type: application/json" \
  -d '{"answers":{"project_type":"ai-automation"}}'
~~~

The response contains question IDs and completion state only; it does not echo visitor answers. Invalid, unknown, or stale hidden-question answers return a structured 422 response. Unknown configurations return 404.

## Repository structure

~~~text
projectscope-engine/
├── frontend/
│   ├── src/
│   ├── Dockerfile
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── configuration/
│   │   ├── configurations/
│   │   ├── discovery/
│   │   └── main.py
│   ├── tests/
│   ├── Dockerfile
│   └── pyproject.toml
├── compose.yaml
└── README.md
~~~

## Run locally with Docker

From the repository root:

~~~bash
docker compose up --build
~~~

- Frontend: http://localhost:8080
- Backend health check: http://localhost:8000/health
- Interactive API documentation: http://localhost:8000/docs

Stop the services with docker compose down.

## Run backend tests

~~~bash
cd backend
python -m pip install -e ".[dev]"
pytest
~~~

## Run frontend development server

Start the backend separately, then run:

~~~bash
cd frontend
npm install
npm run dev
~~~

The frontend reads VITE_API_BASE_URL from its environment. It defaults to http://localhost:8000; see frontend/.env.example.

## Deployment configuration

- **Vercel:** set the project root to frontend and configure VITE_API_BASE_URL with the deployed backend URL.
- **Render:** deploy the backend/Dockerfile and set CORS_ORIGINS to the deployed frontend origin.

Do not use wildcard CORS origins in production.

## Development approach

Work is organized into small, reviewable changes. Each change should have a focused purpose, appropriate tests, and a descriptive commit message. Avoid unrelated refactoring and unnecessary dependencies.
