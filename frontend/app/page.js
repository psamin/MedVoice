// The entire page is interactive (voice, state, browser APIs) so we mark it as a client component.
'use client';

import { useState, useCallback } from 'react';
// @elevenlabs/react exports useConversation.
// Returns { startSession, endSession, status, isSpeaking } and accepts event callbacks.
// Docs: https://elevenlabs.io/docs/conversational-ai/libraries/react
import { useConversation } from '@elevenlabs/react';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

export default function Home() {
  const [log, setLog] = useState([]);
  const [dbSnapshot, setDbSnapshot] = useState(null);
  const [dbLoading, setDbLoading] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  function addLog(type, text) {
    setLog(prev => [
      ...prev,
      { id: Date.now() + Math.random(), ts: new Date().toISOString().slice(11, 19), type, text },
    ]);
  }

  // useCallback so the same fn identity can be reused from the disconnect handler.
  const fetchDb = useCallback(async () => {
    setDbLoading(true);
    try {
      const res = await fetch(`${API_BASE}/debug/db`);
      setDbSnapshot(await res.json());
    } catch (err) {
      addLog('error', `DB fetch failed: ${err.message}`);
    } finally {
      setDbLoading(false);
    }
  }, []);

  const { startSession, endSession, status, isSpeaking } = useConversation({
    onConnect: () => addLog('event', 'Connected to ElevenLabs agent.'),
    onDisconnect: () => {
      addLog('event', 'Disconnected. Auto-loading captured intake...');
      // Small delay so the agent's final save_intake webhook reaches the backend
      // before we pull the snapshot.
      setTimeout(() => fetchDb(), 1500);
    },
    // message shape: { message: string, source: 'user' | 'ai' }
    onMessage: (msg) =>
      addLog('message', `[${msg.source ?? 'agent'}] ${msg.message ?? JSON.stringify(msg)}`),
    onError: (err) =>
      addLog('error', typeof err === 'string' ? err : (err?.message ?? JSON.stringify(err))),
  });

  async function handleStart() {
    try {
      addLog('event', 'Requesting microphone permission...');
      await navigator.mediaDevices.getUserMedia({ audio: true });
      addLog('event', 'Microphone granted. Fetching signed URL...');

      const res = await fetch(`${API_BASE}/api/get-signed-url`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `HTTP ${res.status}`);
      }
      const { signedUrl } = await res.json();

      addLog('event', 'Got signed URL. Starting conversation...');
      await startSession({ signedUrl });
    } catch (err) {
      addLog('error', err.message);
    }
  }

  async function handleStop() {
    try {
      await endSession();
    } catch (err) {
      addLog('error', err.message);
    }
  }

  async function handleResetDb() {
    try {
      await fetch(`${API_BASE}/debug/reset`, { method: 'POST' });
      setDbSnapshot(null);
      addLog('event', 'Mock database reset.');
    } catch (err) {
      addLog('error', `DB reset failed: ${err.message}`);
    }
  }

  const isConnected = status === 'connected';
  const isConnecting = status === 'connecting';
  const isBusy = isConnected || isConnecting;

  // Latest record from each collection (records are { id, timestamp, payload }).
  const latestIntake = lastPayload(dbSnapshot?.intakes);
  const latestEligibility = lastPayload(dbSnapshot?.eligibilityChecks);
  const latestConflict = lastPayload(dbSnapshot?.conflicts);
  const consentRecords = (dbSnapshot?.consents ?? []).map(r => r.payload);
  const toolCallNames = (dbSnapshot?.toolCalls ?? []).map(r => r.payload?.toolName);

  return (
    <div style={s.page}>
      <div style={s.card}>
        <h1 style={s.title}>PI Intake Voice Agent — Test Harness</h1>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <span style={{ ...s.badge, background: statusColor(status) }}>
            {status.toUpperCase()}
          </span>
          {isConnected && isSpeaking && (
            <span style={{ ...s.badge, background: '#8e44ad' }}>AGENT SPEAKING</span>
          )}
        </div>

        <div style={s.controls}>
          <button onClick={handleStart} disabled={isBusy} style={s.btn}>
            Start Voice Test
          </button>
          <button
            onClick={handleStop}
            disabled={!isConnected}
            style={{ ...s.btn, background: '#c0392b' }}
          >
            Stop
          </button>
          <button onClick={fetchDb} style={{ ...s.btn, background: '#27ae60' }}>
            Refresh Debug Data
          </button>
          <button onClick={handleResetDb} style={{ ...s.btn, background: '#7f8c8d' }}>
