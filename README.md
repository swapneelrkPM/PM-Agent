# ⚡ PM Agent

An AI-powered, end-to-end Product Manager application. Runs any LLM — cloud or local.

## Features

- **8 sequential PM modules** — Market Research → Competitive Analysis → User Personas → Problem Validation → PRD → User Stories → GTM Strategy → Stakeholder Update
- **Any LLM** — Anthropic Claude, OpenAI, Google Gemini, Hugging Face (free tier), or Ollama (fully local, free)
- **Web search** — Tavily or Brave Search inject live data into Market Research and Competitive Analysis
- **Sequential pipeline** — modules unlock progressively. An AI validation gate after Problem Validation requires your input before execution begins
- **29 guardrails** — prompt injection detection, PII warnings, output validation, retry logic, token budgets, and more
- **Deploy anywhere** — runs locally with `npm run dev` or deploys to Vercel/Netlify with zero config changes

---

## Prerequisites

- Node.js 18.17 or later (`node --version` to check)
- npm 9 or later

---

## Quick Start (Local)

```bash
# 1. Clone the repo
git clone https://github.com/YOUR_USERNAME/pm-agent.git
cd pm-agent

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.local.example .env.local
# Open .env.local and add your API keys (see Configuration section below)

# 4. Start the development server
npm run dev

# 5. Open in browser
# http://localhost:3000
```

---

## Configuration

You can configure API keys in two ways — both work simultaneously:

### Option A: .env.local file (recommended for local dev)

Edit `.env.local` and add your keys:

```env
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=AI...
HUGGINGFACE_API_KEY=hf_...
TAVILY_API_KEY=tvly-...
```

### Option B: Settings panel in the UI

Click **⚙️ Settings** in the app. Keys entered here are saved to your browser's localStorage. These override `.env.local`.

> **You only need keys for the providers you plan to use.**
> Ollama requires no API key at all.

---

## Setting Up Ollama (Local LLM — Free, Offline)

Ollama lets you run large language models entirely on your laptop with no API key.

### 1. Install Ollama

**macOS:**
```bash
brew install ollama
```
Or download from [ollama.com](https://ollama.com/download)

**Linux:**
```bash
curl -fsSL https://ollama.com/install.sh | sh
```

**Windows:**
Download the installer from [ollama.com/download](https://ollama.com/download/windows)

### 2. Start Ollama

```bash
ollama serve
```

Keep this terminal open. Ollama runs on `http://localhost:11434` by default.

### 3. Pull a Model

Choose one based on your hardware:

| Model | Size | RAM Required | Quality |
|-------|------|-------------|---------|
| `llama3.2` | 2GB | 8GB | Good |
| `llama3.1` | 4.7GB | 8GB | Better |
| `mistral` | 4.1GB | 8GB | Good |
| `phi3` | 2.3GB | 8GB | Good (fast) |
| `gemma2` | 5.4GB | 16GB | Better |

```bash
# Pull your chosen model (example)
ollama pull llama3.2
```

### 4. Configure in PM Agent

Open **⚙️ Settings** in the app:
- Select **Ollama (Local)**
- Choose your model from the dropdown
- Endpoint defaults to `http://localhost:11434` — leave as is unless you changed the port

### Ollama CORS Note (Browser → Local Server)

If you access PM Agent from a browser on the same machine, the API route makes the Ollama call server-side — no CORS issues. If you deploy to Vercel/Netlify but want to use your local Ollama, the server cannot reach your local machine. In that case, either run PM Agent locally or set up an Ollama tunnel (not recommended for production).

---

## Free LLM Options

| Provider | Free Tier | Setup |
|----------|-----------|-------|
| Google Gemini | Yes — generous daily quota | Get key at [aistudio.google.com](https://aistudio.google.com) |
| Hugging Face | Yes — Inference API free tier | Get token at [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens) |
| Ollama | Completely free, runs offline | See Ollama setup above |

---

## Free Search Options

| Provider | Free Tier | Setup |
|----------|-----------|-------|
| Tavily | 1,000 searches/month | [app.tavily.com](https://app.tavily.com) |
| Brave Search | 2,000 searches/month | [api.search.brave.com](https://api.search.brave.com) |
| None | Free (no search) | Select "LLM Knowledge Only" in Settings |

---

## Deploying to Vercel

```bash
# 1. Install Vercel CLI
npm i -g vercel

# 2. Deploy
vercel

# 3. Add environment variables in the Vercel dashboard
# Project Settings → Environment Variables
# Add: ANTHROPIC_API_KEY, TAVILY_API_KEY, etc.
```

Or connect your GitHub repo to Vercel for automatic deployments on push.

> **Note:** On Vercel, all API routes run as serverless functions. The app works identically to local — no code changes needed.

---

## Deploying to Netlify

```bash
# 1. Install Netlify CLI
npm i -g netlify-cli

# 2. Build
npm run build

# 3. Deploy
netlify deploy --prod --dir=.next
```

Add environment variables in **Netlify → Site Settings → Environment Variables**.

---

## Project Structure

```
pm-agent/
├── app/
│   ├── page.tsx                  # Main UI — top bar, sidebar, module view
│   ├── layout.tsx                # Root HTML layout with fonts
│   ├── globals.css               # Design tokens + base styles
│   └── api/
│       ├── run-module/route.ts   # Core API — runs any module with guardrails + streaming
│       └── check-viability/route.ts  # Scores problem validation for the gate
├── components/
│   ├── Sidebar.tsx               # Pipeline tracker with lock states
│   ├── ModuleView.tsx            # Input panel + streaming output
│   ├── GateScreen.tsx            # Validation gate with viability scores
│   └── SettingsModal.tsx         # LLM + search provider configuration
├── lib/
│   ├── providers/                # LLM adapter layer (Claude, OpenAI, Gemini, HF, Ollama)
│   ├── search/                   # Search adapters (Tavily, Brave) + context builder
│   ├── guardrails/               # Input validation, injection detection, output validation
│   └── modules/                  # Module definitions + system prompts
├── store/
│   └── useProjectStore.ts        # Zustand state — project, pipeline, settings
├── .env.local.example            # Environment variable template
└── README.md
```

---

## Guardrails Summary

29 guardrails implemented across 6 layers:

| Layer | Guardrails |
|-------|-----------|
| Input | Length limits, prompt injection detection, PII detection, token budget, request size limit |
| System Prompt | Role locking, format enforcement, scope constraint, hallucination mitigation |
| Output | Section validation, length checks, retry logic (up to 2x), output sanitization |
| Workflow | Sequential lock enforcement, context continuity, validation gate, dead-end detection, stale output marking |
| API & Security | CORS, request size limit, Ollama localhost binding, runtime key isolation |
| Data & Privacy | Keys in localStorage only, privacy notice for external providers, session context scoping |

---

## Adding More Modules

1. Add a new entry to `lib/modules/definitions.ts`
2. Add a system prompt to `lib/modules/prompts.ts`
3. Update the `requires` array to define what must run first

The pipeline, sidebar, and UI automatically pick up new modules.

---

## Troubleshooting

**"Cannot connect to Ollama"**
Run `ollama serve` in a terminal and ensure the model is pulled: `ollama pull llama3.2`

**"Input is too short"**
Inputs must be at least 10 characters. Add more detail to your product idea or problem statement.

**"Request payload too large"**
Shorten your inputs or reduce the additional context field. Max 3,000 characters per field.

**Output is incomplete or cut off**
The app retries automatically (up to 2x). If it still fails, try a more capable model or add more specific context.

**Gemini returns 429 (rate limit)**
You have hit the free tier quota. Wait a few minutes or switch to a different provider.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS + CSS custom properties |
| State | Zustand with localStorage persistence |
| LLM | Custom provider adapters (fetch-based, no SDK dependencies) |
| Search | Tavily / Brave Search REST APIs |
| Deployment | Vercel / Netlify / Local |
