# ProjectScope Engine

**Embeddable project discovery and pre-discovery brief engine**

ProjectScope helps software companies, agencies, and product studios turn an initial enquiry into a structured, editable project brief. It uses company-specific JSON configuration, deterministic rules, and a reusable React Web Component.

> **Assessment preview:** The first example profile is based on publicly presented Cynbit service areas. This independent prototype is not connected to or endorsed by Cynbit.

## What it does

- Loads a validated company configuration from FastAPI.
- Presents one relevant question at a time.
- Supports single-select, multi-select, short text, long text, and boolean answers.
- Resolves conditional visibility locally from the loaded configuration, so typing and selecting answers do not trigger background API calls.
- Removes obsolete answers immediately when a visitor changes project branches; the backend revalidates the complete answer set before generating the brief.
- Generates an editable pre-discovery brief from supplied answers.
- Lists unanswered optional questions instead of inventing missing information.
- Exports Markdown and provides a print-ready PDF workflow.
- Supports an optional, consent-based handoff directly to a company's HTTPS endpoint.
- Builds as a standalone page and as an embeddable Custom Element with Shadow DOM style isolation.

The engine does not generate project costs, delivery dates, feasibility claims, or a final technical specification.

## Repository structure

~~~text
projectscope-engine/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── lib/
│   │   ├── services/
│   │   ├── types/
│   │   ├── App.tsx
│   │   └── widget.tsx
│   ├── Dockerfile
│   ├── package.json
│   ├── vite.config.ts
│   └── vite.widget.config.ts
├── backend/
│   ├── app/
│   │   ├── briefs/
│   │   ├── configuration/
│   │   ├── configurations/
│   │   ├── discovery/
│   │   └── main.py
│   ├── tests/
│   ├── Dockerfile
│   └── pyproject.toml
├── docs/
│   └── technical-report.md
├── .github/workflows/
│   └── ci.yml
└── compose.yaml
~~~

Frontend and backend are separate deployable applications with independent Dockerfiles. GitHub Actions verifies the backend tests, frontend application and widget builds, Docker Compose configuration, and both Docker image builds.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript 7, Vite 8 |
| Embedding | Custom Element and Shadow DOM |
| Backend | Python 3.13, FastAPI |
| Schema validation | Pydantic |
| Configuration | Versioned JSON |
| Backend tests | Pytest |
| Local orchestration | Docker Compose |
| Frontend deployment | Vercel |
| Backend deployment | Render |

## Run locally

Start both services from the repository root:

~~~bash
docker compose up --build
~~~

- Frontend preview: http://localhost:8080
- Backend health: http://localhost:8000/health
- OpenAPI documentation: http://localhost:8000/docs

Stop the containers with:

~~~bash
docker compose down
~~~

### Run the backend directly

~~~bash
cd backend
python -m pip install -e ".[dev]"
uvicorn app.main:app --reload
~~~

Run backend tests from the backend directory:

~~~bash
pytest
~~~

Run frontend conditional-rule tests from the frontend directory:

~~~bash
npm test
~~~

### Run the frontend directly

In a separate terminal:

~~~bash
cd frontend
npm install
npm run dev
~~~

The frontend reads these Vite environment variables (see frontend/.env.example):

- VITE_API_BASE_URL — FastAPI base URL.
- VITE_COMPANY_CONFIG_ID — company profile ID; defaults to cynbit.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /health | Health check |
| GET | /v1/configurations/{configuration_id} | Load validated company configuration |
| POST | /v1/configurations/{configuration_id}/evaluate | Evaluate answer validity and conditional visibility |
| POST | /v1/configurations/{configuration_id}/brief | Generate a structured pre-discovery brief |

The evaluation endpoint is available for API consumers that need server-side visibility and completion results. The standalone questionnaire resolves the same deterministic visibility rules locally during interaction; it does not call the evaluation endpoint as the visitor types or moves between questions. The brief endpoint performs authoritative server-side answer validation before creating the output. Neither endpoint persists visitor answers.

Example evaluation request:

~~~bash
curl -X POST http://localhost:8000/v1/configurations/cynbit/evaluate \
  -H "Content-Type: application/json" \
  -d '{"answers":{"project_type":"ai-automation"}}'
~~~

Example brief request:

~~~bash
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
~~~

The brief endpoint rejects invalid answers and incomplete required fields with HTTP 422. Unknown configurations return HTTP 404.

## Company configuration

Company-specific content lives in backend/app/configurations/.

Included examples:

- cynbit.json — service areas reflecting Cynbit's public website.
- studio-example.json — a generic software studio profile proving the same engine can be reused.

A configuration defines the company name, project types, ordered questions, answer types, option sets, required status, conditional visibility, privacy notice, and an optional submission endpoint.

Conditions can use equals, not_equals, contains, and in. Multiple conditions on a question use AND logic. Conditions must reference earlier questions and must be compatible with the controlling question's answer type.

### Company-owned submission endpoint

A company can optionally set submission_endpoint in its configuration:

~~~json
{
  "submission_endpoint": "https://intake.example.com/projectscope"
}
~~~

The endpoint must use HTTPS. The browser sends the contact details and edited brief directly to this configured destination only after the visitor explicitly checks the consent control.

The destination must accept a JSON POST and allow the website origin through CORS. The expected payload contains:

- source
- configuration_id
- contact (full_name, email, and optional company)
- brief (the editable pre-discovery brief)
- consent_recorded

No default endpoint is supplied for the Cynbit or studio example configuration. This prevents the assessment preview from sending visitor details to an unverified destination.

## Embed on another website

The standard frontend build creates the standalone application in frontend/dist/ and the Web Component bundle at frontend/dist/widget/projectscope-widget.js.

After deployment, add the following to a host page:

~~~html
<script
  type="module"
  src="https://YOUR-VERCEL-DOMAIN/widget/projectscope-widget.js"
></script>

<projectscope-widget
  config-id="studio-example"
  api-base-url="https://YOUR-RENDER-BACKEND.onrender.com"
></projectscope-widget>
~~~

The widget reads config-id and api-base-url attributes. Shadow DOM keeps the widget's styles separate from the host page.

For production embedding, add the host website's exact origin to the backend CORS_ORIGINS environment variable. If a company configures its own submission endpoint, that endpoint must separately allow the host website origin.

## Deployment

### Vercel — frontend

1. Import the GitHub repository.
2. Set the project Root Directory to frontend.
3. Use npm run build as the build command.
4. Set the output directory to dist.
5. Set VITE_API_BASE_URL to the deployed Render backend URL.
6. Set VITE_COMPANY_CONFIG_ID to cynbit for the assessment preview, or another configuration ID.

Vercel builds the standalone demo and the embeddable bundle in the same build.

### Render — backend

The repository includes a root-level render.yaml Blueprint for the FastAPI service.

1. In the Render Dashboard, choose **New → Blueprint** and connect this GitHub repository.
2. Render detects render.yaml and previews a Docker web service named projectscope-api.
3. Supply CORS_ORIGINS when prompted. Use the exact deployed Vercel origin and any explicitly approved embed host origins; do not enter a wildcard.
4. Review the Blueprint plan and create the service.
5. Wait for the /health check to pass, then copy the service's onrender.com URL into VITE_API_BASE_URL in the Vercel project and redeploy the frontend.

The Blueprint sets backend as the service root directory and uses the separate backend/Dockerfile. It does not create a database or ask for unnecessary secrets.

For a manual alternative, create a Docker Web Service from the repository with Root Directory backend, Dockerfile Path ./Dockerfile, Docker Context Directory ., and health check path /health.

Do not use wildcard CORS origins in production.

## Data handling and privacy boundaries

- Answers are held in React state for the current browser session.
- Conditional visibility and obsolete-answer pruning run locally against the loaded configuration; typing and selecting choices do not generate API requests.
- The final answer set is sent to the brief endpoint once, where the backend revalidates answer types, configured options, visibility, and required fields. There is no database or application-level answer persistence.
- The brief remains in the browser unless the visitor exports it or explicitly submits it.
- The optional handoff goes directly to the configured company endpoint after consent.
- The company is responsible for the destination's retention, privacy notice, access controls, and CORS policy.

Do not enter passwords, access tokens, secrets, or other credentials into a project discovery form.

## Scope boundaries

Not included in this assessment prototype: company accounts, a hosted multi-tenant SaaS dashboard, billing, CRM marketplace integrations, long-term answer storage, AI-generated estimates, or autonomous agents.

## Assessment documentation

See docs/technical-report.md for the problem statement, website analysis, architecture, implementation approach, validation strategy, results, and limitations.
