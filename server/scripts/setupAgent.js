/**
 * Pushes the system prompt and all tool webhook definitions to your ElevenLabs agent.
 * Run once after initial setup, and any time you change the prompt or tool URLs.
 *
 * Usage:
 *   npm run setup
 *
 * Requires in .env:
 *   ELEVENLABS_API_KEY
 *   ELEVENLABS_AGENT_ID
 *   NGROK_URL   (e.g. https://abc123.ngrok-free.app)
 */

import 'dotenv/config';
import { buildPrompt } from '../src/prompt.js';

const { ELEVENLABS_API_KEY, ELEVENLABS_AGENT_ID, NGROK_URL } = process.env;

if (!ELEVENLABS_API_KEY || !ELEVENLABS_AGENT_ID || !NGROK_URL) {
  console.error('Missing required env vars: ELEVENLABS_API_KEY, ELEVENLABS_AGENT_ID, NGROK_URL');
  process.exit(1);
}

const base = NGROK_URL.replace(/\/$/, '');

const tools = [
  {
    type: 'webhook',
    name: 'log_consent',
    description: 'Logs recording or TCPA consent from the caller. Call at Stage 1 (call_recording) and Stage 10 (tcpa_sms, tcpa_autodial).',
    api_schema: {
      url: `${base}/tools/log_consent`,
      method: 'POST',
      request_body_schema: {
        type: 'object',
        properties: {
          consent_type: {
            type: 'string',
            description: 'Type of consent: call_recording, tcpa_sms, or tcpa_autodial.',
          },
          granted: {
            type: 'boolean',
            description: 'Whether the caller granted consent.',
          },
          channel: {
            type: 'string',
            description: 'How consent was given. Use "verbal".',
          },
          caller_phone: {
            type: 'string',
            description: 'The caller\'s phone number.',
          },
          transcript_snippet: {
            type: 'string',
            description: 'The portion of the transcript where consent was given or denied.',
          },
        },
        required: ['consent_type', 'granted'],
      },
    },
  },
  {
    type: 'webhook',
    name: 'screen_eligibility',
    description: 'Checks statute of limitations status for routing. Call silently at Stage 9. Never state the result to the caller as a legal conclusion.',
    api_schema: {
      url: `${base}/tools/screen_eligibility`,
      method: 'POST',
      request_body_schema: {
        type: 'object',
        properties: {
          incident_date: {
            type: 'string',
            description: 'Date of the incident in YYYY-MM-DD format.',
          },
          state: {
            type: 'string',
            description: 'Two-letter US state code where the incident occurred.',
          },
          matter_type: {
            type: 'string',
            description: 'Type of matter, e.g. mva, slip_and_fall, dog_bite.',
          },
        },
        required: ['incident_date', 'state'],
      },
    },
  },
  {
    type: 'webhook',
