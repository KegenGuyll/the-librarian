# Project: The Librarian

**Concept:** A local-first AI memory system that provides "Infinite Context" without infinite token costs. It decouples memory into two loops: a low-latency "Chat Loop" for reading and a high-latency "Gardener Loop" for writing/organizing.

**Core Philosophy:**

* **Human-Centric:** All memory is stored in readable Markdown (`.md`) files.
* **Dynamic Scope:** The AI only loads files relevant to the *current* turn.
* **Self-Healing:** A background process organizes and rewrites memory to prevent duplicates and contradictions.

---

## 1. System Architecture

The system is split into two asynchronous workflows.

### Loop A: The Fast Loop (Real-Time Interaction)

*Goal: <1s overhead, zero "management" logic during chat.*

1. **State Check:** System identifies `loadedFiles` (what is already in the context window).
2. **The Router (Gatekeeper):**
* **Input:** User Query + Enriched Manifest + List of `loadedFiles`.
* **Logic:** Determines the *Delta*—what new files are needed that aren't already loaded?
* **Safety Net:** Performs a fallback "Grep" search for proper nouns (e.g., "Godzilla") to catch keyword matches the LLM might miss.


3. **Context Injection:**
* Reads content of *new* files only.
* Appends them as System Messages to the chat stream.


4. **Main Agent Response:**
* Generates user reply.
* **Side Effect:** Appends a "Memory Delta" (raw log) to `inbox.md`.



### Loop B: The Slow Loop (The Gardener)

*Goal: Structural integrity, conflict resolution, cost optimization.*
*(Runs Nightly or on 'Commit' trigger)*

1. **Ingest:** Reads `inbox.md` and `manifest.json`.
2. **Sorting & Planning:**
* Maps facts to existing files (e.g., TypeScript update -> `football_sim.md`).
* Identifies need for **New Files** (e.g., Iguana fact -> `pets.md`).


3. **Execution (Smart Merge):**
* **Lazy Compaction:** Checks if the target file is "Dirty" (has enough changes).
* **Rewrite:** If dirty, the LLM rewrites the file content to resolve conflicts (e.g., replacing "Python" with "TypeScript").
* **Create:** Generates new files if topics don't fit existing categories.


4. **Sharding:** If a file exceeds ~2,000 tokens, splits it into logical sub-files (e.g., `football_core.md`, `football_ui.md`).
5. **Manifest Update:** Generates/Updates the 1-sentence description for the Router.
6. **Cleanup:** Wipes `inbox.md`.

---

## 2. Data Structure & Storage

### A. The Enriched Manifest (`manifest.json`)

The brain of the Router. Must contain descriptions to solve ambiguity.

```json
[
  {
    "filename": "project_football.md",
    "description": "Documentation for the football simulation engine. Includes architecture, TypeScript migration status, and core game logic.",
    "last_updated": "2024-02-05",
    "token_count": 1250
  },
  {
    "filename": "pets.md",
    "description": "Details about the user's animals: Dogs (Gunther, Henry) and the Iguana (Godzilla).",
    "last_updated": "2024-02-04",
    "token_count": 300
  }
]

```

### B. The Memory Files (`/memories/*.md`)

Standard Markdown. These are the "Source of Truth."

* **Constraint:** Max ~2k tokens per file (to force Sharding).
* **Format:** Optimized for LLM readability (headers, bullet points).

### C. The Inbox (`inbox.md`)

The write-ahead log.

```text
[2024-02-05] User migrating Football Sim to TypeScript.
[2024-02-05] User asked about Godzilla's diet.

```

---

## 3. Detailed Component Logic

### Component: The Router (Librarian)

**Role:** Prevent "Double Billing" and ensure relevance.

**Prompt Logic:**

> **System:** You are a Context Manager.
> **Available Files:** [Insert Manifest Descriptions]
> **Currently Loaded:** `['project_football.md']` (Do NOT request these again).
> **User Input:** "What about the UI?"
> **Task:**
> 1. Identify intent.
> 2. Select files from Available that match intent AND are NOT in Currently Loaded.
> 3. Return list of filenames to load.
> 
> 

### Component: The Gardener (Editor)

**Role:** The "Compiler" for memory.

**Prompt Logic (Rewrite Mode):**

> **System:** You are a Technical Editor.
> **Task:** Incorporate new facts into the existing documentation.
> **Rule:** New facts override old facts. Resolve conflicts.
> **Old Content:** "Language: Python"
> **New Fact:** "Switch to TypeScript"
> **Output:** "Language: TypeScript (Migrated from Python)"

---

## 4. Implementation Strategy (Tech Stack)

* **Language:** Node.js (TypeScript)
* **AI SDK:** Vercel AI SDK (`ai`).
* **Provider:** OpenRouter (OpenAI-compatible API) via `@openrouter/ai-sdk-provider`.
* **Models:** Configured by environment variables (no hardcoded model IDs).
* **Router Model:** `ROUTER_MODEL` (default: `openai/gpt-4o-mini`).
* **Main Agent Model:** `AGENT_MODEL` (default: `anthropic/claude-sonnet-4`).
* **Gardener Model:** `GARDENER_MODEL` (default: `openai/gpt-4o`).



### Phase 1: The "MVP" (Manual Mode)

1. Build the **Router** that reads a hardcoded `manifest.json`.
2. Build the **Context Injection** that reads files.
3. Stream responses over SSE for low-latency UX.
4. Manually edit the markdown files and manifest to test the "Reading" loop.

### Phase 2: The "Logger" (Inbox)

1. Update Main Agent to output the "Memory Delta" JSON side-effect.
2. Append these deltas to `inbox.md`.

### Phase 3: The "Gardener" (Automation)

1. Write the nightly script.
2. Implement the "Smart Merge" LLM call.
3. Implement the "Manifest Updater" to auto-generate descriptions.

---

## 5. Risk Mitigation & Optimizations

| Risk | Solution |
| --- | --- |
| **"Godzilla Problem"** (Router missing keywords) | **Enriched Manifest:** Descriptions include key entities.<br>

<br>**Hybrid Search:** Fallback `grep` for Proper Nouns in user query. |
| **Memory Inflation** (Cost/Latency) | **Sharding:** Split files >2k tokens.<br>

<br>**Lazy Compaction:** Only rewrite "Dirty" files (files with new data). |
| **Context Rot** (Token Limit) | **Garbage Collection:** If `loadedFiles.length > 3`, Router must suggest a file to UNLOAD. |
| **Schizophrenic Logs** (Conflicting info) | **Rewrite Strategy:** Gardener *rewrites* the file (resolving conflicts) rather than just appending to it. |

---

## 6. Example Workflow Walkthrough

1. **Start:** User opens app. `loadedFiles = []`.
2. **User:** "Let's code on the sim."
3. **Router:** Loads `project_football.md`.
4. **User:** "I want to switch to TypeScript."
5. **Agent:** "Okay, great choice." -> **Log:** `inbox.md` += "Switch Sim to TS".
6. **User:** "What does Godzilla eat?"
7. **Router:** Sees `Godzilla` in `pets.md` description. Loads `pets.md`.
8. **Context:** Now holds `[project_football.md, pets.md]`.
9. **Night:** Gardener reads `inbox`, sees the TS change. Opens `project_football.md`, changes "Python" to "TypeScript", updates Manifest description. Clears Inbox.

## Mermaid Diagram

```mermaid
graph TD
    %% FAST LOOP: Real-time interaction
    subgraph Fast_Loop ["FAST LOOP (Real-Time Chat)"]
        direction TB
        User([User Input]) --> Router{Router AI + Grep}
        
        %% Inputs to Router
        SessionState[("Session State<br/>Loaded Files")] -.-> Router
        Manifest[("Enriched Manifest<br/>Descriptions")] -.-> Router
        
        %% Router Logic
        Router -->|1. Calculate Delta: Required minus Loaded| ContextLoader[Context Injection]
        
        %% Context Loading
        Files[("Markdown Files<br/>Source of Truth")] -.->|Read Content| ContextLoader
        ContextLoader -->|2. Inject System Prompt| MainAgent[Main Agent LLM]
        
        %% Agent Execution
        User --> MainAgent
        MainAgent -->|3. Reply| Output([User Output])
        MainAgent -->|4. Side Effect: Log Fact| Inbox[("Inbox.md<br/>Write-Ahead Log")]
    end

    %% SLOW LOOP: Background maintenance
    subgraph Slow_Loop ["SLOW LOOP (The Gardener)"]
        direction TB
        Cron((Nightly Trigger)) --> Gardener{Gardener AI}
        
        %% Gardener Inputs
        Inbox --> Gardener
        Manifest --> Gardener
        Files --> Gardener
        
        %% Gardener Actions
        Gardener -->|1. Smart Merge or Rewrite| Files
        Gardener -->|2. Create New Files| Files
        Gardener -->|3. Shard if over 2k Tokens| Files
        Gardener -->|4. Update Descriptions| Manifest
        Gardener -->|5. Clear| Inbox
    end

    %% Styling for visual clarity
    style Fast_Loop fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
    style Slow_Loop fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px
    style Inbox fill:#fff9c4,stroke:#fbc02d,stroke-width:2px,stroke-dasharray: 5 5
    style Manifest fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
    style Files fill:#e0f7fa,stroke:#006064,stroke-width:2px
```    