# ProjectScope Engine

**Configurable project discovery and pre-discovery brief generation for software teams.**

ProjectScope helps software companies, agencies, and product studios turn an initial project enquiry into a structured, editable brief. Company-specific JSON profiles define the questions and conditional paths, while a React frontend and FastAPI backend provide a reusable discovery experience that can run independently or be embedded into another website.

[![CI](https://github.com/faizansaiyed123/projectscope-engine/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/faizansaiyed123/projectscope-engine/actions/workflows/ci.yml)

> **Cynbit demonstration profile:** The included Cynbit profile is based on publicly presented service areas. ProjectScope is an independent prototype and is not affiliated with, endorsed by, or connected to Cynbit.

## What it does

- Loads a validated, company-specific configuration from FastAPI.
- Guides visitors through one relevant question at a time.
- Supports single-select, multi-select, short-text, long-text, and boolean answers.
- Evaluates conditional question visibility locally from the loaded configuration, without background API requests while visitors type or navigate.
- Removes answers that become irrelevant when a visitor changes project branches.
- Validates the complete answer set on the backend before generating a brief.
- Produces an editable pre-discovery brief, including unanswered optional questions that need clarification.
- Exports the brief as Markdown and supports a browser print-to-PDF workflow.
- Supports an optional, consent-based handoff directly to a company-configured HTTPS endpoint.
- Builds as a standalone application and as an embeddable Custom Element with Shadow DOM style isolation.

ProjectScope does not generate project costs, delivery dates, feasibility claims, or a final technical specification.

## How it works

1. **Load a company profile:** The frontend retrieves and validates the selected JSON configuration through the API.
2. **Collect project context:** The visitor answers the questions relevant to their selected project type.
3. **Apply conditional logic:** The frontend evaluates visibility locally and removes answers from questions that are no longer applicable.
4. **Validate and generate:** When the visitor requests a brief, the backend validates the complete answer set and generates the structured output.
5. **Review and share:** The visitor can edit the brief, export it, print it to PDF, or explicitly submit it to a configured company endpoint after providing consent.

## Repository structure

```text
projectscope-engine/
├── backend/
│   ├── app/
│   │   ├── briefs/
│   │   ├── configuration/
│   │   ├── configurations/
│   │   ├── discovery/
│   │   └── main.py
│   ├── tests/
│   ├── .env.example
│   ├── Dockerfile
│   └── pyproject.toml
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── lib/
│   │   ├── services/
│   │   ├── types/
│   │   ├── App.tsx
│   │   └── widget.tsx
│   ├── .env.example
│   ├── Dockerfile
│   ├── package.json
│   ├── vite.config.ts
│   └── vite.widget.config.ts
├── docs/
│   └── technical-report.md
├── .github/
│   └── workflows/
│       └── ci.yml
├── compose.yaml
└── render.yaml
```

The frontend and backend are separate applications with independent Dockerfiles. Docker Compose runs both services locally. GitHub Actions runs backend and frontend tests, type-checks and builds both frontend outputs, validates the Compose configuration, and builds both Docker images.

## Technology stack

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript 7, Vite 8 |
| Embedding | Web Components (Custom Element), Shadow DOM |
| Backend | Python 3.11+, FastAPI |
| Schema and request validation | Pydantic |
| Company profiles | Versioned JSON configuration |
| Backend tests | Pytest |
| Frontend tests | Node.js built-in test runner |
| Local orchestration | Docker Compose |
| CI | GitHub Actions |
| Deployment configuration | Vercel (frontend), Render (backend) |

The CI workflow and backend Docker image use Python 3.13. The frontend package requires Node.js 22.12.0 or newer.

## Prerequisites

For the recommended Docker-based setup:

- Docker Engine with the Docker Compose plugin.

For running the applications directly:

- Python 3.11 or newer.
- Node.js 22.12.0 or newer and npm.

## Run locally

### Run both services with Docker Compose

From the repository root:

```bash
docker compose up --build
```

Local endpoints:

| Service | URL |
| --- | --- |
| Frontend | http://localhost:8080 |
| Backend health check | http://localhost:8000/health |
| Interactive API documentation | http://localhost:8000/docs |

Stop the services:

```bash
docker compose down
```

### Run the backend directly

```bash
cd backend
python -m pip install -e ".[dev]"
uvicorn app.main:app --reload
```

Run backend tests from the `backend/` directory:

```bash
pytest
```

The backend reads `CORS_ORIGINS` to define the allowed frontend origins. See `backend/.env.example` for the local default.

### Run the frontend directly

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend reads these Vite environment variables from `frontend/.env.example`:

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | FastAPI base URL | `http://localhost:8000` |
| `VITE_COMPANY_CONFIG_ID` | Company profile to load | `cynbit` |

Run frontend conditional-visibility tests:

```bash
npm test
```

Type-check and build the standalone application and embeddable widget:

```bash
npm run build
```

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | Health check |
| GET | `/v1/configurations/{configuration_id}` | Load a validated company configuration |
| POST | `/v1/configurations/{configuration_id}/evaluate` | Evaluate answer validity, visibility, and required-answer status |
| POST | `/v1/configurations/{configuration_id}/brief` | Validate answers and generate a pre-discovery brief |

The evaluation endpoint is available to API consumers that need server-side visibility and completion results. The standalone questionnaire evaluates the same deterministic visibility rules locally; it does not call the evaluation endpoint while visitors type or move between questions.

The brief endpoint performs authoritative server-side validation of answer types, configured options, conditional visibility, and required fields before generating the brief. Invalid answers or missing required fields return HTTP 422. Unknown configuration IDs return HTTP 404. The application does not persist visitor answers.

### Example: evaluate answers

```bash
curl -X POST http://localhost:8000/v1/configurations/cynbit/evaluate \
  -H "Content-Type: application/json" \
  -d '{"answers":{"project_type":"ai-automation"}}'
```

### Example: generate a brief

```bash
curl -X POST http://localhost:8000/v1/configurations/cynbit/brief \
  -H "Content-Type: application/json" \
  -d '{
    "answers": {
      "project_type": "ai-automation",
      "business_problem": "Customer requests require repeated manual triage.",
      "current_workflow": "A team member reviews each request manually.",
      "users": "Customer support team",
      "desired_outcome": "Reduce repetitive triage work.",
      "ai_workflow": "Classify incoming requests and suggest a response."
    }
  }'
```

## Company configuration

Company-specific profiles are stored in `backend/app/configurations/`.

Included examples:

- `cynbit.json` — a demonstration profile reflecting service areas publicly presented by Cynbit.
- `studio-example.json` — a generic software-studio profile demonstrating how the same engine can be reused.

A profile defines the company name, project types, ordered questions, answer types, option sets, required status, conditional visibility rules, privacy notice, and an optional submission endpoint.

Conditional rules support `equals`, `not_equals`, `contains`, and `in`. Multiple conditions on a question use AND logic. Conditions must reference earlier questions and must be compatible with the controlling question's answer type.

### Company-owned submission endpoint

A company can optionally configure a `submission_endpoint` in its JSON profile:

```json
{
  "submission_endpoint": "https://intake.example.com/projectscope"
}
```

The endpoint must use HTTPS. After the visitor explicitly provides consent, the browser sends the contact details and edited brief directly to that configured destination.

The destination must accept a JSON POST request and allow the website origin through CORS. The payload contains:

- `source`
- `configuration_id`
- `contact` — full name, email, and optional company
- `brief` — the editable pre-discovery brief
- `consent_recorded`

Neither included sample profile has a submission endpoint configured. This prevents the demonstration profiles from sending visitor details to an unverified destination.

## Embed on another website

The frontend build creates the standalone application in `frontend/dist/` and the Web Component bundle at `frontend/dist/widget/projectscope-widget.js`.

After deploying the frontend bundle, add the following to the host website:

```html
<script
  type="module"
  src="https://YOUR-FRONTEND-DOMAIN/widget/projectscope-widget.js"
></script>

<projectscope-widget
  config-id="studio-example"
  api-base-url="https://YOUR-BACKEND-DOMAIN"
></projectscope-widget>
```

The widget accepts the `config-id` and `api-base-url` attributes. Shadow DOM isolates the widget's styles from the host page.

For production embedding, add the host website's exact origin to the backend `CORS_ORIGINS` environment variable. If a company configures its own submission endpoint, that endpoint must separately allow the host website's origin.

## Deployment

The repository includes deployment configuration for a Vercel frontend and a Render backend.

### Vercel — frontend

1. Import the GitHub repository.
2. Set the project Root Directory to `frontend`.
3. Use `npm run build` as the build command.
4. Set the output directory to `dist`.
5. Set `VITE_API_BASE_URL` to the deployed backend URL.
6. Set `VITE_COMPANY_CONFIG_ID` to the profile ID to load, such as `cynbit` or `studio-example`.

The Vite build produces both the standalone application and the embeddable widget bundle.

### Render — backend

The repository includes a root-level `render.yaml` Blueprint for the FastAPI service.

1. In the Render Dashboard, select **New → Blueprint** and connect this GitHub repository.
2. Render reads `render.yaml` and configures the Docker web service.
3. Supply `CORS_ORIGINS` with the exact deployed frontend origin and any approved embed host origins. Do not use a wildcard.
4. Review the Blueprint configuration and create the service.
5. After the `/health` check passes, set the service URL as `VITE_API_BASE_URL` in the Vercel project and redeploy the frontend.

The Blueprint uses `backend/` as the service root directory and `backend/Dockerfile` to build the API. It does not provision a database or require application secrets.

For a manual Render setup, create a Docker Web Service with Root Directory `backend`, Dockerfile Path `./Dockerfile`, Docker Context Directory `.`, and health check path `/health`.

Do not use wildcard CORS origins in production.

## Data handling and privacy

- Answers are held in React state during the active browser session.
- Conditional visibility and obsolete-answer pruning run locally against the loaded configuration. Typing and ordinary question navigation do not generate API requests.
- When the visitor requests a brief, the answer set is sent to the FastAPI brief endpoint for server-side validation and generation.
- The prototype has no database or application-level persistence for visitor answers. The generated brief remains in the browser unless the visitor exports it or explicitly submits it.
- An optional handoff sends the contact details and edited brief directly to the configured company endpoint after consent.
- The company operating that endpoint is responsible for its retention policy, privacy notice, access controls, and CORS policy.

Do not enter passwords, access tokens, secrets, or other credentials into a project discovery form.

## Scope boundaries

This prototype does not include company accounts, a hosted multi-tenant SaaS dashboard, billing, CRM marketplace integrations, long-term answer storage, AI-generated estimates, or autonomous agents.

## Technical documentation

See [`docs/technical-report.md`](docs/technical-report.md) for the problem statement, website analysis, architecture, implementation approach, validation strategy, test results, and limitations.
