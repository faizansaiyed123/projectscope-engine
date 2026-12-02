# ProjectScope Engine

An embeddable, configurable project discovery and pre-discovery brief engine for software companies, agencies, and product studios.

> **Status:** In development. This repository is being built incrementally; planned capabilities are not yet implemented.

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

## Planned technical architecture

| Area | Technology |
| --- | --- |
| Frontend | React, TypeScript, and Vite |
| Embedding | Web Component with Shadow DOM style isolation |
| Backend | Python and FastAPI |
| Validation | Pydantic |
| Discovery configuration | Versioned JSON |
| Frontend tests | Vitest |
| Backend tests | Pytest |
| Local environment | Separate Dockerfiles with Docker Compose orchestration |
| Frontend hosting | Vercel |
| Backend hosting | Render |

The frontend and backend will live in separate top-level directories and will have independent Dockerfiles and deployment configurations.

## Planned repository layout

```text
projectscope-engine/
├── frontend/
│   ├── src/
│   ├── tests/
│   └── Dockerfile
├── backend/
│   ├── app/
│   ├── tests/
│   └── Dockerfile
├── compose.yaml
└── README.md
```

This is the intended structure, not a claim that all components already exist.

## Development approach

Work is organized into small, reviewable changes. Each change should have a focused purpose, appropriate tests, and a descriptive commit message. Avoid unrelated refactoring and unnecessary dependencies.

