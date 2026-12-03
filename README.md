# ProjectScope Engine

An embeddable, configurable project discovery and pre-discovery brief engine for software companies, agencies, and product studios.

> **Status:** In development. The repository currently includes a configurable, backend-validated discovery questionnaire. Project brief generation, export, and company submission are not implemented yet.

## Purpose

ProjectScope helps a prospective client explain a business problem through a guided sequence of relevant questions. The same engine can be configured for different software companies, agencies, and product studios.

The first demonstration uses a Cynbit-oriented configuration. This is an independent preview and is not connected to or endorsed by Cynbit.

## Product principles

- Ask questions relevant to the selected project type.
- Keep confirmed answers and missing information distinct.
- Never invent project cost, delivery dates, feasibility, or technical requirements.
- Let visitors move backwards and edit answers.
- Remove answers from conditional branches that no longer apply.
- Do not persist or submit visitor answers during this prototype.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript 7, and Vite 8 |
| Backend | Python 3.13 and FastAPI |
| Validation | Pydantic |
| Discovery configuration | Versioned JSON |
| Backend tests | Pytest |
| Local environment | Separate Dockerfiles with Docker Compose |
| Frontend hosting | Vercel |
| Backend hosting | Render |

The frontend and backend live in separate top-level directories and have independent Dockerfiles.

## Current functionality

- Loads a company-specific discovery configuration from the backend.
- Renders single-select, multi-select, short-text, long-text, and boolean questions.
- Evaluates conditional question visibility through the backend API.
- Shows one applicable question at a time with progress and back/continue navigation.
- Validates required answers and configured options.
- Clears answers when their conditional question is no longer visible.
- Provides an explicit completion state without saving or submitting project details.

## API

- GET /health — service health.
- GET /v1/configurations/{configuration_id} — retrieve a validated company configuration.
- POST /v1/configurations/{configuration_id}/evaluate — evaluate current answers against the configuration.

The evaluation endpoint returns question IDs and completion state only. It does not echo answer text or persist visitor answers.

## Run locally with Docker

From the repository root:

~~~bash
docker compose up --build
~~~

- Frontend: http://localhost:8080
- Backend health check: http://localhost:8000/health
- Interactive API documentation: http://localhost:8000/docs

Stop the services with docker compose down.

## Run the backend tests

~~~bash
cd backend
python -m pip install -e ".[dev]"
pytest
~~~

## Run the frontend in development

Start the backend separately, then run:

~~~bash
cd frontend
npm install
npm run dev
~~~

Environment variables are documented in frontend/.env.example:

- VITE_API_BASE_URL — backend API base URL.
- VITE_COMPANY_CONFIG_ID — company configuration to load; defaults to cynbit.

## Deployment

- **Vercel:** set the project root to frontend. Configure VITE_API_BASE_URL and VITE_COMPANY_CONFIG_ID as build environment variables.
- **Render:** deploy backend/Dockerfile. Set CORS_ORIGINS to the deployed frontend origin.

Do not use wildcard CORS origins in production.

## Development approach

Work is organized into small, reviewable changes. Each change should have a focused purpose, appropriate tests, and a descriptive commit message. Avoid unrelated refactoring and unnecessary dependencies.
