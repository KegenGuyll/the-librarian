# The Librarian

A local-first AI memory system with infinite context. This is a monorepo with NestJS backend, Vite frontend, and shared types.

## 📁 Project Structure

```
the-librarian/
├── packages/
│   ├── backend/          # NestJS REST API
│   ├── frontend/         # Vite + React UI
│   └── shared/           # Shared TypeScript types
├── memories/             # Memory files (markdown + manifest)
├── package.json          # Root workspace config
└── tsconfig.json         # Root TypeScript config
```

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ (see `.nvmrc`)
- npm 9+ (for workspace support)

### Installation

```bash
# Install dependencies for all packages
npm install
```

### Development

```bash
# Run both backend and frontend
npm run dev

# Or separately:
npm run dev:backend   # Backend on http://localhost:3000
npm run dev:frontend  # Frontend on http://localhost:5173
```

### Building

```bash
# Build all packages
npm run build

# Or separately:
npm run build:backend
npm run build:frontend
```

## 📦 Packages

### Backend (`packages/backend`)
- **Framework:** NestJS
- **Port:** 3000
- **Features:**
  - REST API for chat and memory management
  - LangChain integration (Router, Agent, Gardener)
  - File system for memory storage

**Key Routes (to be implemented):**
- `POST /api/chat` - Send message and get response
- `GET /api/manifest` - Get current memory manifest
- `POST /api/gardener/run` - Trigger gardening process

### Frontend (`packages/frontend`)
- **Framework:** Vite + React
- **Port:** 5173
- **Features:**
  - Chat interface
  - Memory browser
  - Real-time updates

### Shared (`packages/shared`)
- **Purpose:** Shared TypeScript types and interfaces
- Used by both backend and frontend

## 💾 Memory System

All memory files stored in `memories/`:
- `manifest.json` - Index of all memory files
- `inbox.md` - Write-ahead log (processed nightly)
- `*.md` - Individual memory files

## 🛠 Next Steps

1. **Router Module** - Implement the Context Manager that identifies needed files
2. **Agent Module** - Chain LLM calls for the main chat loop
3. **Gardener Module** - Implement the background organizing process
4. **Chat API** - Build the main `/api/chat` endpoint
5. **Frontend UI** - Build chat interface and memory browser

## 📝 Development Notes

### Environment Variables
Copy `.env.example` to `.env` in each package and fill in your API keys:
- `packages/backend/.env` - Add OpenAI/Anthropic keys
- `packages/frontend/.env` - Add API URL

### Workspace Management
- Use `npm run` instead of `cd packages/xxx && npm run`
- TypeScript paths are configured for easy imports
- Backend can import from shared: `import { ChatMessage } from '@shared'`

## 🔧 Configuration

- **Root tsconfig:** Base TypeScript settings
- **Backend tsconfig:** NestJS-specific config with path aliases
- **Frontend vite.config:** Proxy to backend API in dev mode
- **.nvmrc:** Specifies Node.js version (18.17.0)

---

Happy coding! 🧠
