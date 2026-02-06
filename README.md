# The Librarian

A local-first AI memory system that provides "infinite context" without infinite token costs. Built as a monorepo with a NestJS backend, React frontend, and shared TypeScript types.

**Core Philosophy:**
- 🧠 **Smart Context**: Only loads memory files relevant to the current conversation
- 📝 **Human-Readable**: All memories stored in editable Markdown files
- 🔄 **Self-Organizing**: Background agent maintains and organizes memory automatically
- 💨 **Fast Chat**: Sub-second overhead with streaming responses

## 📁 Project Structure

```
the-librarian/
├── packages/
│   ├── backend/          # NestJS REST API with AI integration
│   ├── frontend/         # React 19 + Vite UI with Tailwind CSS
│   └── shared/           # Shared TypeScript types and interfaces
├── memories/             # Memory storage (markdown files + manifest.json)
├── package.json          # Root workspace configuration
└── tsconfig.json         # Root TypeScript configuration
```

## 🚀 Getting Started

### Prerequisites
- Node.js 22.22.0+ (see `.nvmrc`)
- npm 9+ (for workspace support)
- OpenRouter API key (for AI features)

### Installation

```bash
# Install dependencies for all packages
npm install

# Configure environment variables
cp .env.example .env
# Edit .env and add your OPENROUTER_API_KEY
```

### Development

```bash
# Run both backend and frontend concurrently
npm run dev

# Or run separately:
npm run dev:backend   # NestJS API on http://localhost:8080
npm run dev:frontend  # React app on http://localhost:5173
```

The frontend automatically proxies API requests to the backend during development.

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
**Framework:** NestJS 11 with TypeScript 5.9  
**Port:** 8080 (configurable via `PORT` env var)  
**AI SDK:** Vercel AI SDK v6 with OpenRouter provider

**Implemented Features:**
- ✅ **Streaming Chat API** - Server-Sent Events (SSE) for real-time responses
- ✅ **Smart Context Router** - AI-powered file selection with keyword fallback
- ✅ **Tool-Enabled Agent** - Function calling support (update_memory tool)
- ✅ **Memory Management** - Read/write markdown files with manifest tracking
- ✅ **Gardener Service** - Background process for organizing memories
- ✅ **Inbox System** - Write-ahead log for processing new information

**API Endpoints:**
- `POST /chat` - Stream chat responses with AI (SSE)
- `GET /manifest` - Get list of memory files with descriptions
- `POST /gardener/run` - Trigger memory organization process
- `GET /` - Health check

**Modules:**
- `ChatModule` - Main conversation handling with streaming
- `RouterService` - Context file selection (LLM + keyword matching)
- `MemoryModule` - File system operations for markdown memories
- `GardenerModule` - Inbox processing, file merging, and organization
- `ToolsModule` - Agent tool definitions
- `AiModule` - OpenRouter integration with configurable models

### Frontend (`packages/frontend`)
**Framework:** React 19 with Vite 7  
**Port:** 5173  
**Styling:** Tailwind CSS 4

**Implemented Features:**
- ✅ **Chat Interface** - Clean, dark-mode UI with message history
- ✅ **Real-Time Streaming** - Live updates as AI responds
- ✅ **Memory Context Display** - Shows which memory files are active
- ✅ **Message Input** - Send messages with Enter key support
- ✅ **Streaming Status** - Visual indicator during response generation

**Components:**
- `ChatContainer` - Main chat layout and orchestration
- `MessageList` - Scrollable message history display
- `ChatMessage` - Individual message rendering
- `MessageInput` - User input field with send button

**Hooks:**
- `useChat` - Manages chat state, streaming, and API communication

### Shared (`packages/shared`)
**Purpose:** Shared TypeScript types and interfaces  
**Exports:**
- `ManifestEntry` - Memory file metadata
- `ChatMessage` - Message structure
- `ChatRequest` - API request format
- `ChatResponse` - API response format
- `MemoryDelta` - Memory update structure
- `ChatTextEvent` - SSE text chunk
- `ChatContextEvent` - SSE context update

## 💾 Memory System

### How It Works

The Librarian uses a dual-loop architecture to provide infinite context efficiently:

#### Fast Loop (Real-Time Chat)
1. **Router** - AI analyzes your query + manifest to select relevant memory files
   - Uses GPT-4o-mini for fast context decisions
   - Falls back to keyword matching for proper nouns
   - Only loads files NOT already in context
2. **Context Injection** - Selected files added to conversation
3. **Agent Response** - Claude Sonnet 4 generates reply
4. **Memory Logging** - New facts written to `inbox.md` via tool calls

#### Slow Loop (The Gardener)
Runs on-demand via `POST /gardener/run`:
1. **Triage** - GPT-4o maps inbox entries to existing files
2. **Merge** - Integrates new facts, resolves conflicts, deduplicates
3. **Describe** - Generates concise descriptions for manifest
4. **Update** - Saves changes and clears inbox

### Storage Structure

All memory files in `memories/`:
- `manifest.json` - Index with file descriptions, paths, token counts
- `inbox.md` - Temporary storage for new information
- `*.md` - Organized memory files (human-readable Markdown)

## 🧪 Testing

### Backend Tests
```bash
npm run test --workspace=packages/backend        # Run all tests
npm run test:watch --workspace=packages/backend  # Watch mode
npm run test:cov --workspace=packages/backend    # Coverage report
npm run test:e2e --workspace=packages/backend    # E2E tests
```

### Linting
```bash
npm run lint              # Lint all packages
npm run lint:backend      # Backend only
npm run lint:frontend     # Frontend only
```

## 📝 Development Notes

### Environment Variables

Create a `.env` file in the root directory:

```bash
# Required
OPENROUTER_API_KEY=your_openrouter_api_key_here

# Optional - Model Configuration (defaults shown)
ROUTER_MODEL=openai/gpt-4o-mini          # Fast context selection
AGENT_MODEL=anthropic/claude-sonnet-4    # Main chat responses
GARDENER_MODEL=openai/gpt-4o             # Memory organization

# Optional - Backend Configuration
PORT=8080                                 # API server port
MEMORIES_PATH=./memories                  # Memory storage location
```

### Workspace Management
- Root-level scripts work across all packages
- Use workspace commands: `npm run <script> --workspace=packages/<name>`
- TypeScript path aliases configured for cross-package imports
- Backend imports shared types: `import { ChatMessage } from '@the-librarian/shared'`

### Memory File Guidelines
- Use Markdown format (`.md` files only)
- Keep files focused on specific topics
- Target ~2000 tokens per file (gardener will split if needed)
- Use descriptive headers and bullet points for LLM readability

## 🔧 Configuration Files

- **`tsconfig.json`** - Root TypeScript configuration
- **`packages/backend/tsconfig.json`** - NestJS-specific config with path aliases
- **`packages/frontend/vite.config.ts`** - Vite build config with API proxy
- **`.nvmrc`** - Node.js version specification (22.22.0+)
- **`.env.example`** - Environment variable template

## 🏗️ Tech Stack Summary

| Layer | Technology | Version |
|-------|-----------|---------|
| **Backend Framework** | NestJS | 11.1.13 |
| **Frontend Framework** | React | 19.2.0 |
| **Build Tool** | Vite | 7.2.4 |
| **Styling** | Tailwind CSS | 4.1.18 |
| **AI SDK** | Vercel AI SDK | 6.0.73 |
| **AI Provider** | OpenRouter | 2.1.1 |
| **Language** | TypeScript | 5.9.3 |
| **Runtime** | Node.js | 22.22.0+ |
| **Package Manager** | npm | 9+ (workspaces) |

## 🎯 How to Use

1. **Start the application:**
   ```bash
   npm run dev
   ```

2. **Open the UI:** Navigate to http://localhost:5173

3. **Chat with your AI:** Ask questions and the system will:
   - Automatically find relevant memory files
   - Stream responses in real-time
   - Remember new information in `inbox.md`

4. **Organize memories (optional):**
   ```bash
   curl -X POST http://localhost:8080/gardener/run
   ```
   This processes the inbox and organizes information into permanent memory files.

## 📚 Architecture Details

For a deep dive into the system architecture, dual-loop design, and implementation details, see [`project_outline.md`](./project_outline.md).

---

Built with 🧠 for infinite context without infinite costs.
