# AI Matrix — Frontend Web Application

> High-performance, modern web application for the **AI Matrix** autonomous RAG, Custom Agents, and Model Context Protocol (MCP) platform.

[![Vite](https://img.shields.io/badge/Vite-5.3+-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![React](https://img.shields.io/badge/React-18.3+-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4+-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4+-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![TanStack Query](https://img.shields.io/badge/TanStack_Query-5.107+-FF4154?logo=reactquery&logoColor=white)](https://tanstack.com/query/latest)
[![Clerk](https://img.shields.io/badge/Clerk-Auth-6C47FF?logo=clerk&logoColor=white)](https://clerk.com/)
[![Vitest](https://img.shields.io/badge/Vitest-2.1+-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)

---


## Architecture Overview

Following the platform's architectural decoupling, this repository houses exclusively the **frontend client application** for the AI Matrix ecosystem. The application is completely decoupled from the server and communicates with the **[AI-Matrix-backend](../AI-Matrix-backend)** service over REST APIs and Server-Sent Events (SSE).

```
                      ┌──────────────────────────────────────────────┐
                      │          AI Matrix Web Application           │
                      │   (React 18, Vite 5, TypeScript, Tailwind)   │
                      └───────┬──────────────────────────────┬───────┘
                              │                              │
                    HTTP REST │ (JSON DTOs)       SSE Stream │ (Real-time Token & Run Events)
                              ▼                              ▼
                      ┌──────────────────────────────────────────────┐
                      │             Fastify 5 API Gateway            │
                      │            (AI-Matrix-backend)               │
                      └───────┬──────────────┬──────────────┬────────┘
                              │              │              │
                              ▼              ▼              ▼
                      ┌──────────────┐ ┌───────────┐ ┌───────────────┐
                      │  PostgreSQL  │ │  MongoDB  │ │ Qdrant Vector│
                      │   (Prisma)   │ │(Mongoose) │ │   Database    │
                      └──────────────┘ └───────────┘ └───────────────┘
```

### The AI Matrix Ecosystem

| Repository | Responsibility |
|---|---|
| **AI-Matrix** *(this repo)* | Production web client: home dashboard, agent studio & playground, chat interface, connector marketplace, crawler manager, semantic search, and org charts. |
| **[AI-Matrix-backend](../AI-Matrix-backend)** | Fastify 5 API gateway, LangChain RAG agent, Qdrant vector ingestion, AES-256 vault, and MCP runtime. |
| **ai-matrix-chrome-extension** | In-browser extension for on-the-fly content capture and assistant interactions. |
| **matrix-cli** | Developer CLI tool for managing crawlers, connections, and vector collections from terminal. |
| **matrix-slack-bot** | Slack bot integration forwarding team questions to the autonomous RAG agent. |

---

## Core Capabilities & Features

### 1. Home Dashboard (`/`)
- **Quick Prompt Launcher**: Start a new conversation directly from the home view with an optional agent selector.
- **Workspace Telemetry Cards**: Priority tasks, daily schedule/calendar events, and "Around the Org" highlights.

### 2. AI Agents Studio & Playground (`/agents`, `/agents/new`, `/agents/:agentId`, `/agents/:agentId/playground`)
- **Multi-Section Agent Builder**: Configure Basic Info, Model Provider & parameters, Knowledge Base bindings, reusable Skills, MCP Tool Grants, Memory settings, and Advanced execution policies.
- **Versioning & Lifecycle**: Save drafts, validate configurations, publish versions, duplicate agents, rollback to prior versions, revoke versions, and archive agents.
- **Reusable Skills (`src/api/skill.ts`)**: Create, version, validate, publish, and test modular prompt skills that agents can dynamically load (`skill_load` SSE event).
- **Interactive Agent Playground**: Test agents in real time alongside a live execution activity panel.

### 3. Autonomous Conversational RAG Chat (`/chat`, `/chat/:chatId`)
- **Server-Sent Events (SSE) Streaming**: Low-latency token and execution event streaming powered by `@microsoft/fetch-event-source` with cancellation controls.
- **Human-in-the-Loop (HITL) Approvals**: Interactive approval prompts (`approval_required` SSE events) allowing users to approve or reject sensitive tool calls mid-run and resume execution seamlessly.
- **Rich Markdown, Math & Diagrams**: Full markdown parsing via `streamdown` and `react-markdown`, math notation via **KaTeX** (`@streamdown/math`), diagrams via **Mermaid** (`@streamdown/mermaid`), and code syntax highlighting (`@streamdown/code`) with copy controls.
- **Execution Visibility**: Vertical steppers, `thinking-orbs` status indicators, real-time tool call inspection, connection issue banners, and citation badges linking back to source URLs.
- **Multi-Thread Persistence**: Create, switch, search (`SearchChatModal`), and delete conversation threads.

### 4. Connector & MCP Marketplace (`/connector`)
- **Model Context Protocol (MCP)**: Discover, register, and manage remote MCP servers using Streamable HTTP, Legacy HTTP SSE, or stdio transports.
- **Native Integrations**: Out-of-the-box support for Slack, Gmail, GitHub, and custom REST API endpoints.
- **OAuth 2.0 PKCE Flow**: In-browser authorization code flow with automatic query parameter parsing and status feedback via **Sonner Toasts**.
- **Automated Tool Discovery & Explorer**: Automatic synchronization of remote tool capabilities following credential authorization, plus in-browser tool testing.
- **Brandfetch Autocomplete**: Company domain and logo lookup via `src/services/brandfetch.ts`.

### 5. Knowledge Base & Web Crawler Hub (`/knowledge-base`, `/knowledge-base/:crawlerId`)
- **Crawler Management**: Configure recursive sitemap crawling with XML index parsing, host whitelisting, and regex include/exclude filters.
- **Live Run Telemetry**: Real-time status monitoring (`PENDING`, `RUNNING`, `COMPLETED`, `CANCELLED`, `INTERRUPTED`) and dedicated crawler detail view (`/knowledge-base/:crawlerId`).
- **Storage Quota & Chunk Explorer**: Visual capacity indicators for Qdrant storage budgets and inspection of token-chunked documents, content hashes, and embedding statuses.

### 6. Semantic Search Engine (`/search`)
- **Instant Vector Retrieval**: Sub-second semantic search against Qdrant vector collections.
- **Score Threshold Filtering & Pagination**: Filter results by cosine similarity confidence scores with paginated results.
- **Deep Attribution**: Inspect match score, text previews, page titles, and canonical links.

### 7. Organization Visualizer (`/org`, `/org/:id`)
- **Interactive Hierarchy Chart**: Dynamic corporate or team structure visualization powered by `d3-org-chart`.
- **Node Filtering & Inspection**: Search and navigate by department, title, or individual with zoom/fit controls.

### 8. Authentication, Theme & Design System
- **Clerk Authentication & SSO (`/login`, `/sso-callback`)**: Protected routes powered by `@clerk/react`, with automatic JWT attachment and a local development bypass when `VITE_CLERK_PUBLISHABLE_KEY` is omitted.
- **Dark & Light Mode**: Zero-flash theme toggling with cross-tab synchronization via `BroadcastChannel`.
- **Accessible UI Primitives**: Radix UI primitives (`@radix-ui/react-select`, `@radix-ui/react-tooltip`) and Shadcn-inspired components.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Build & Runtime** | [Vite 5](https://vitejs.dev/), [React 18](https://react.dev/), [TypeScript 5](https://www.typescriptlang.org/) |
| **Styling & Icons** | [Tailwind CSS 3](https://tailwindcss.com/), [Lucide React](https://lucide.dev/), [Class Variance Authority](https://cva.style/) |
| **Animation** | [Motion](https://motion.dev/), `thinking-orbs` |
| **State & Data Fetching** | [TanStack React Query v5](https://tanstack.com/query/latest), [Zustand 5](https://zustand-demo.pmnd.rs/) |
| **Routing** | [React Router 6](https://reactrouter.com/) |
| **Authentication** | [Clerk React SDK (`@clerk/react`)](https://clerk.com/docs) (with local mock fallback) |
| **Streaming & Markdown** | `@microsoft/fetch-event-source`, `streamdown` (`@streamdown/code`, `@streamdown/math`, `@streamdown/mermaid`), `react-markdown`, `remark-gfm`, `katex` |
| **Data Visualization** | `d3-org-chart` |
| **Notification System** | [Sonner](https://sonner.emilkowal.ski/) |
| **Testing** | [Vitest](https://vitest.dev/), [React Testing Library](https://testing-library.com/), [MSW](https://mswjs.io/) |

---

## Project Structure

```
AI-Matrix/
├── docs/
│   └── screenshots/        # Application UI screenshots
├── public/                 # Static assets and icons
├── src/
│   ├── api/                # API client layer & endpoint definitions
│   │   ├── agent.ts        # Agent CRUD, versions, KB/skill/tool bindings
│   │   ├── chat.ts         # Chat threads & message history
│   │   ├── client.ts       # Centralized ApiClient with auth & workspace headers
│   │   ├── connector.ts    # MCP & integration catalog endpoints
│   │   ├── knowledgeBase.ts# Crawlers, schedules & chunk endpoints
│   │   ├── run.ts          # SSE streaming, agent runs & HITL approvals
│   │   ├── search.ts       # Semantic vector search API
│   │   └── skill.ts        # Reusable skills CRUD, validation & publishing
│   ├── assets/             # Brand graphics and background overlays
│   ├── components/         # Modular React components
│   │   ├── agents/         # Agent cards, builder sections, playground panel, versions
│   │   ├── approvals/      # HITL approval request cards & action controls
│   │   ├── auth/           # Protected routes & Clerk auth wrappers
│   │   ├── chat/           # Chat interface, message list, steppers, citations
│   │   ├── connectors/     # Connector cards, tool explorer, OAuth callback banner
│   │   ├── crawler/        # Crawler forms, status indicators, schedule cards
│   │   ├── home/           # Dashboard calendar, events, and priority task cards
│   │   ├── search/         # Search bar, results grid, match filters
│   │   ├── skills/         # Skill management & editor components
│   │   └── ui/             # Shadcn-inspired UI component library
│   ├── constants/          # Application-wide constants
│   ├── context/            # Global React contexts (AuthContext, ThemeContext)
│   ├── hooks/              # Custom TanStack Query & utility hooks
│   ├── layouts/            # MainLayout (SidebarNav, Header, MobileNav, UserProfile)
│   ├── pages/              # Top-level route pages (Home, Chat, Agents, Builder, Playground, KB, CrawlerDetail, Connector, Search, Org, About, Login, SSOCallback)
│   ├── routes/             # React Router route hierarchy & lazy loading
│   ├── services/           # External client integrations (Brandfetch)
│   ├── store/              # Zustand global client state (chatStore)
│   ├── test/               # Vitest & React Testing Library specs
│   ├── types/              # TypeScript interfaces & DTOs
│   ├── utils/              # Helper utilities (cn, agentHelpers, date formatters)
│   ├── App.tsx             # Root application setup (Providers, Router, Toaster)
│   ├── index.css           # Global Tailwind CSS definitions & CSS variables
│   └── main.tsx            # Application entry point
├── .env.example            # Environment template
├── package.json            # Dependencies and npm scripts
├── tailwind.config.js      # Tailwind theme configuration
├── tsconfig.json           # TypeScript configuration
├── vite.config.ts          # Vite configuration & path aliases
└── vitest.config.ts        # Vitest test configuration
```

---

## Getting Started

### Prerequisites
- **Node.js**: `v18.0.0` or higher (Node.js 20+ LTS recommended)
- **Package Manager**: `npm` (v9+) or `pnpm` (v8+)
- **Backend Service**: Running instance of **[AI-Matrix-backend](../AI-Matrix-backend)** (default: `http://localhost:3000`)

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/<your-username>/AI-Matrix.git
   cd AI-Matrix
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create a `.env` file in the project root based on `.env.example`:
   ```bash
   cp .env.example .env
   ```

   Update the configuration variables:
   ```env
   # URL of the running AI-Matrix-backend service
   VITE_API_BASE_URL=http://localhost:3000

   # Optional: Clerk Publishable Key (leave empty to bypass auth in local development)
   VITE_CLERK_PUBLISHABLE_KEY=pk_test_...

   # Optional: Brandfetch Client ID for company domain/logo autocomplete
   VITE_BRAND_FETCH=your_brandfetch_client_id
   ```

### Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server at `http://localhost:5173` with HMR. |
| `npm run build` | Type-check (`tsc`) and build the optimized production bundle into `dist/`. |
| `npm run preview` | Preview the production build locally. |
| `npm run typecheck` | Run TypeScript compiler checks (`tsc --noEmit`). |
| `npm run test` | Run the Vitest unit/component test suite once. |
| `npm run test:watch` | Run Vitest in interactive watch mode. |

---

## Backend & API Integration

The frontend automatically resolves the backend base URL via `VITE_API_BASE_URL`.

- **REST Endpoints**: All standard CRUD operations (Agents, Skills, Crawlers, Connectors, Threads, Search) target `${VITE_API_BASE_URL}/api/...`.
- **Authentication & Workspace Context**: When Clerk is configured, JWT session tokens (`Authorization: Bearer <token>`) and workspace IDs are automatically attached to outgoing HTTP requests by `ApiClient`. If `VITE_CLERK_PUBLISHABLE_KEY` is omitted, route protection is bypassed for local testing.
- **Server-Sent Events (SSE)**: Conversational chat and the Agent Playground use `@microsoft/fetch-event-source` (`src/api/run.ts`) to stream `init`, `status`, `token`, `skill_load`, `tool_start`, `tool_end`, `approval_required`, `connection_issue`, and `done` events.
- **OAuth Callback Processing**: The `OAuthCallbackBanner` component headlessly intercepts `?connectionId=...&status=success` parameters, triggers automated tool discovery via TanStack mutations, cleans up the browser address bar without page refresh, and displays user status toasts.

---

## License

This project is licensed under the [MIT License](LICENSE).
