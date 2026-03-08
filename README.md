# MCP Orchestrator

[![CI](https://github.com/szautkin/mcp-orc/actions/workflows/ci.yml/badge.svg)](https://github.com/szautkin/mcp-orc/actions/workflows/ci.yml)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
![Node.js](https://img.shields.io/badge/node-%3E%3D20-brightgreen)

A web-based deployment orchestrator for [MCP (Model Context Protocol)](https://modelcontextprotocol.io) services. Manage Docker Compose-based services with dependency-aware ordering, real-time health monitoring, and a visual dependency graph.

![Dashboard](https://img.shields.io/badge/React_19-Dashboard-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript)
![Docker](https://img.shields.io/badge/Docker_Compose-Orchestration-2496ED?logo=docker)

## Features

- **Dependency-aware deployment** - topological sort ensures services start in the correct order
- **Real-time status** - SSE-powered live updates during deploy/stop/pause operations
- **Visual dependency graph** - interactive DAG visualization with phase-colored nodes
- **Health monitoring** - container readiness + HTTP health check with configurable retries
- **Deployment profiles** - predefined service sets (Full, Core, Minimal)
- **Bulk operations** - deploy all, stop all, pause all, resume all with one click

## Architecture

```
packages/
  shared/     # Types, service catalog, validation schemas (Zod)
  backend/    # Express API — Docker Compose orchestration, SSE events, health checks
  frontend/   # React 19 + Vite 6 — dashboard, deploy wizard, dependency graph
```

### Tech Stack

| Layer | Stack |
|-------|-------|
| **Frontend** | React 19, Vite 6, TailwindCSS 4, TanStack Query, Zustand, @xyflow/react, dagre |
| **Backend** | Express, execa, Pino, Zod |
| **Shared** | TypeScript types, Kahn's algorithm (topological sort), Zod schemas |

## Prerequisites

- Node.js >= 20
- Docker with Compose v2

## Getting Started

```bash
# Install dependencies
npm install

# Start dev servers (backend :3001, frontend :5173)
npm run dev
```

The dashboard opens at [http://localhost:5173](http://localhost:5173).

## Service Catalog

Services are defined in `packages/shared/src/constants/catalog.ts`. Each service specifies its Docker Compose project, service name, dependencies, port, and health endpoint.

| Service | Port | Dependencies | Tier |
|---------|------|-------------|------|
| Qdrant | 6333 | — | Core |
| RAG Embedder | — | Qdrant | Core |
| RAG API | 3002 | Qdrant | Core |
| MCP Server | 4000 | RAG API | Core |
| MCP Client | 4040 | MCP Server | Recommended |

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start backend + frontend in dev mode |
| `npm run build` | Build backend and frontend |
| `npm run typecheck` | TypeScript type checking across all packages |
| `npm run lint` | Run ESLint |
| `npm run format` | Format code with Prettier |
| `npm test` | Run tests |
| `npm run test:coverage` | Run tests with coverage |

## Configuration

Backend configuration is in `packages/backend/src/config.ts`:

| Setting | Default | Description |
|---------|---------|-------------|
| `port` | 3001 | Backend API port |
| `projectRoot` | repo root | Base path for Docker Compose projects |
| `statusPollInterval` | 10s | Status polling interval |
| `healthCheck.httpRetries` | 15 | HTTP health check retry attempts |
| `healthCheck.httpRetryDelayMs` | 5000 | Delay between health check retries |

## License

[GPL-3.0](LICENSE)
