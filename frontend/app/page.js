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
            Reset Debug Data
          </button>
        </div>

        <section style={s.section}>
          <h2 style={s.sectionTitle}>Event Log</h2>
          <div style={s.logBox}>
            {log.length === 0 && <span style={{ color: '#666' }}>No events yet.</span>}
            {log.map(entry => (
              <div key={entry.id} style={{ color: logColor(entry.type), marginBottom: 3 }}>
                <span style={{ opacity: 0.55 }}>{entry.ts} </span>
                <span style={{ fontWeight: 600 }}>[{entry.type}]</span>{' '}
                {entry.text}
              </div>
            ))}
          </div>
        </section>

        {/* ----- Intake Dashboard ----- */}
        <section style={s.section}>
          <h2 style={s.sectionTitle}>
            Intake Dashboard
            {dbLoading && (
              <span style={{ fontSize: 13, fontWeight: 400, marginLeft: 8 }}>Loading…</span>
            )}
          </h2>

          {!dbSnapshot ? (
            <p style={s.muted}>
              Run a call — this fills in automatically when the agent ends, or click “Refresh Debug Data”.
            </p>
          ) : !latestIntake ? (
            <p style={s.muted}>
              No <code>save_intake</code> recorded yet. The agent calls it at the end of the conversation.
              {toolCallNames.length > 0 && (
                <> Tools fired so far: <strong>{toolCallNames.join(', ')}</strong>.</>
              )}
            </p>
          ) : (
            <>
              {/* Routing + screening summary chips */}
              <div style={s.chipRow}>
                <Chip
                  label="Qualified"
                  value={boolText(latestIntake.routing?.qualified)}
                  tone={latestIntake.routing?.qualified ? 'good' : 'bad'}
                />
                <Chip label="Next step" value={latestIntake.routing?.next_step ?? '—'} />
                <Chip
                  label="Urgency"
                  value={latestIntake.routing?.urgency_flag ?? '—'}
                  tone={urgencyTone(latestIntake.routing?.urgency_flag)}
                />
                {latestEligibility && (
                  <Chip
                    label="SOL"
                    value={latestEligibility.sol_status}
                    tone={solTone(latestEligibility.sol_status)}
                  />
                )}
                {latestConflict && (
                  <Chip
                    label="Conflict"
                    value={latestConflict.status}
                    tone={latestConflict.status === 'clear' ? 'good' : 'bad'}
                  />
                )}
              </div>

              <div style={s.grid}>
                <Card title="Caller" obj={latestIntake.caller} />
                <Card title="Incident" obj={latestIntake.incident} />
                <Card title="Vehicle" obj={latestIntake.vehicle} />
                <Card title="At fault" obj={latestIntake.at_fault} />
                <Card title="Insurance" obj={latestIntake.insurance} />
                <Card title="Treatment" obj={latestIntake.treatment} />
                <Card title="Damages" obj={latestIntake.damages} />
                <InjuriesCard injuries={latestIntake.injuries} />
                <ConsentsCard consents={latestIntake.consents} fallback={consentRecords} />
              </div>
            </>
          )}
        </section>

        {/* ----- Raw JSON (collapsible) ----- */}
        {dbSnapshot && (
          <section style={s.section}>
            <button onClick={() => setShowRaw(v => !v)} style={s.linkBtn}>
              {showRaw ? '▾ Hide' : '▸ Show'} raw /debug/db JSON
            </button>
            {showRaw && <pre style={s.jsonBox}>{JSON.stringify(dbSnapshot, null, 2)}</pre>}
          </section>
        )}
      </div>
    </div>
  );
}

/* ---------- helpers ---------- */

function lastPayload(arr) {
  if (!arr || arr.length === 0) return null;
  return arr[arr.length - 1].payload;
}

function boolText(v) {
  if (v === true) return 'Yes';
  if (v === false) return 'No';
  return '—';
}

function prettyKey(k) {
  return k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function prettyVal(v) {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.length ? v.join(', ') : '—';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/* ---------- presentational components ---------- */

function Chip({ label, value, tone }) {
  const bg = tone === 'good' ? '#d4f4dd' : tone === 'bad' ? '#fde2e1' : tone === 'warn' ? '#fef3cd' : '#e9ecef';
  const fg = tone === 'good' ? '#1b7a3d' : tone === 'bad' ? '#b3261e' : tone === 'warn' ? '#8a6d00' : '#495057';
  return (
    <div style={{ ...s.chip, background: bg, color: fg }}>
