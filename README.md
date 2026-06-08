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

Edit `.env`:

```
ELEVENLABS_API_KEY=your_api_key_here
ELEVENLABS_AGENT_ID=your_agent_id_here
PORT=3001
```

Start the backend:

```bash
npm run dev
```

You should see:
```
Voice agent test server running on http://localhost:3001
```

### 2. Frontend

```bash
cd voice-agent-test/frontend
npm install
cp .env.example .env
```

The default `.env` already points to `http://localhost:3001` — no changes needed for local testing.

Start the frontend:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Exposing the backend to ElevenLabs

ElevenLabs needs to reach your tool endpoints over HTTPS. Use ngrok:

```bash
ngrok http 3001
```

Copy the `https://` forwarding URL (e.g. `https://abc123.ngrok-free.app`).

---

## Configuring tool URLs in ElevenLabs

In your ElevenLabs agent settings, add each tool as a webhook with the following URLs. Replace `YOUR_NGROK_URL` with your actual ngrok URL.

| Tool | URL |
|---|---|
| `log_consent` | `https://YOUR_NGROK_URL/tools/log_consent` |
| `screen_eligibility` | `https://YOUR_NGROK_URL/tools/screen_eligibility` |
| `verify_conflict` | `https://YOUR_NGROK_URL/tools/verify_conflict` |
| `transfer_to_human` | `https://YOUR_NGROK_URL/tools/transfer_to_human` |
| `schedule_callback` | `https://YOUR_NGROK_URL/tools/schedule_callback` |
| `save_intake` | `https://YOUR_NGROK_URL/tools/save_intake` |

All tools accept `POST` with a JSON body.

---

## Inspecting tool calls and intake output
