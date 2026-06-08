# PI Intake Voice Agent — Local Test Harness

A minimal local test harness for the ElevenLabs Conversational AI personal injury intake voice agent. No database, no auth, no production dependencies — just a working backend with mock tool responses and a simple browser UI to run live voice tests.

---

## What this is

- **Backend** (Node + Express, port 3001): handles the signed-URL fetch, serves the six intake tool endpoints, and keeps an in-memory mock database of every call
- **Frontend** (Next.js, port 3000): browser UI to start/stop a voice conversation, watch events in real time, and inspect all tool calls after the call ends

---

## Prerequisites

- Node.js >= 18
- An ElevenLabs account with a Conversational AI agent configured
- `ngrok` (or similar) to expose the backend to ElevenLabs

---

## Setup

### 1. Backend

```bash
cd voice-agent-test/server
npm install
cp .env.example .env
```
