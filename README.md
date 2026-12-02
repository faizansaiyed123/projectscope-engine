# ProjectScope Engine

An embeddable, configurable project discovery and pre-discovery brief engine for software companies, agencies, and product studios.

> **Status:** In development. The current repository contains the application foundation and backend health check. Discovery workflows are not implemented yet.

## Purpose

ProjectScope helps a prospective client turn an initial business idea into a structured brief that a company's team can review before a discovery conversation.

The engine is intended to be reusable across companies. Each company can provide its own branding, service categories, discovery questions, conditional rules, privacy notice, and submission destination without changing the shared discovery engine.

The first demonstration will use a Cynbit-oriented configuration. The core product will remain company-neutral.

## Product principles

- Guide visitors through relevant questions instead of presenting one generic inquiry form.
- Keep confirmed answers, unanswered items, and assumptions clearly distinguishable.
- Never invent project cost, delivery dates, feasibility, or technical requirements.
- Let visitors review and edit their information before explicitly submitting it.
- Keep company configurations portable and independently deployable.
- Minimize collection and retention of visitor data.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript 7, and Vite 8 |
| Embedding | Web Component with Shadow DOM style isolation (planned) |
| Backend | Python 3.13 and FastAPI |
| Validation | Pydantic through FastAPI |
| Discovery configuration | Versioned JSON (planned) |
| Frontend tests | Vitest (planned) |
| Backend tests | Pytest |
| Local environment | Separate Dockerfiles with Docker Compose |
| Frontend hosting | Vercel |
| Backend hosting | Render |

The frontend and backend live in separate top-level directories and have independent Dockerfiles.

## Repository structure

```text
projectscope-engine/
├── frontend/
│   ├── src/
│   │   ├── services/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── styles.css
│   ├── Dockerfile
│   └── package.json
├── backend/
│   ├── app/
│   │   └── main.py
│   ├── tests/
│   ├── Dockerfile
│   └── pyproject.toml
├── compose.yaml
└── README.md
```

## Run locally with Docker

From the repository root:

```bash
docker compose up --build
```

- Frontend: http://localhost:8080
- Backend health check: http://localhost:8000/health
- Interactive API documentation: http://localhost:8000/docs

Stop the services with `docker compose down`.

## Run backend tests

```bash
cd backend
python -m pip install -e ".[dev]"
pytest
```

## Run frontend development server

Start the backend separately, then run:

```bash
cd frontend
npm install
npm run dev
```

The frontend reads `VITE_API_BASE_URL` from its environment. It defaults to `http://localhost:8000`; see `frontend/.env.example`.

## Deployment configuration

- **Vercel:** set the project root to `frontend` and configure `VITE_API_BASE_URL` with the deployed backend URL.
- **Render:** deploy the `backend/Dockerfile` and set `CORS_ORIGINS` to the deployed frontend origin.

Do not use wildcard CORS origins in production.

## Development approach

Work is organized into small, reviewable changes. Each change should have a focused purpose, appropriate tests, and a descriptive commit message. Avoid unrelated refactoring and unnecessary dependencies.
