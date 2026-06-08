import { Router } from 'express';
import { logToolCall, save } from '../db/mockDb.js';

const router = Router();

router.post('/log_consent', (req, res) => {
  const body = req.body;
  console.log('[tool] log_consent', body);
  logToolCall('log_consent', body);
  save('consents', body);
  res.json({
    ok: true,
    consent_id: `consent_${Date.now()}`,
    message: 'Consent logged',
  });
});

router.post('/screen_eligibility', (req, res) => {
  const { incident_date, state, matter_type } = req.body;
  console.log('[tool] screen_eligibility', req.body);
  logToolCall('screen_eligibility', req.body);

  let sol_status = 'unknown';
  let urgency_flag = 'expired_or_unknown';

  if (incident_date && state) {
    const diffYears =
      (Date.now() - new Date(incident_date).getTime()) / (1000 * 60 * 60 * 24 * 365.25);
    if (diffYears > 3) {
      sol_status = 'expired';
      urgency_flag = 'expired_or_unknown';
    } else if (diffYears >= 2.5) {
      sol_status = 'near';
      urgency_flag = 'near_sol';
    } else {
      sol_status = 'ok';
      urgency_flag = 'none';
    }
  }

