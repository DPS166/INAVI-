const { db } = require('../db');

const DEFAULT_INGRESO_SETTINGS = {
  ingreso_jornada_mode: 'DOS_JORNADAS', // 'UNICA' | 'DOS_JORNADAS'
  ingreso_hora_limite_manana: '07:10',
  ingreso_hora_limite_tarde: '14:10',
  ingreso_hora_corte_jornada: '12:00',
  ingreso_cooldown_min: '5',
  ingreso_permitir_salida: '1',
  ingreso_notif_docentes: '0',
  // Canal SMS (usa las mismas columnas de consentimiento y cola para conservar datos existentes)
  ingreso_wa_provider: 'simulation', // 'simulation' | 'sms_gateway' | 'twilio'
  ingreso_wa_enabled: '1',
  ingreso_wa_webhook_url: 'http://192.168.1.100:8082/', // URL del Gateway SMS en Android (ej. Traccar SMS Gateway)
  ingreso_wa_webhook_key: '', // Token / API Key del Gateway Android
  ingreso_sms_gateway_format: 'traccar', // 'traccar' | 'generic'
  ingreso_wa_phone_id: '', // Twilio Account SID (si usa Twilio)
  ingreso_wa_token: '', // Twilio Auth Token
  ingreso_sms_from: '', // Número Twilio remitente (ej. +15017122661)
  ingreso_wa_template_name: '',
  ingreso_wa_session_label: 'SIM Card Institucional (Android SMS Gateway)',
  ingreso_wa_mensaje_tpl:
    '{colegio}: {estudiante} ({grado}-{grupo}) registro {evento} el {fecha} a las {hora} ({estado}).',
};

function ensureIngresoSettings() {
  const ins = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING');
  for (const [k, v] of Object.entries(DEFAULT_INGRESO_SETTINGS)) {
    ins.run(k, v);
  }
}

function getIngresoConfig() {
  ensureIngresoSettings();
  const rows = db
    .prepare("SELECT key, value FROM settings WHERE key LIKE 'ingreso_%' OR key IN ('institution_name','institution_logo_url','institution_city')")
    .all();
  const cfg = { ...DEFAULT_INGRESO_SETTINGS };
  for (const r of rows) {
    if (r.value !== undefined && r.value !== null) cfg[r.key] = r.value;
  }
  return cfg;
}

function saveIngresoConfig(patch = {}) {
  ensureIngresoSettings();
  const stmt = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  const allowed = new Set(Object.keys(DEFAULT_INGRESO_SETTINGS));
  for (const [k, v] of Object.entries(patch)) {
    if (allowed.has(k)) {
      stmt.run(k, String(v ?? ''));
    }
  }
  return getIngresoConfig();
}

function normalizePhoneCO(raw) {
  const digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.length === 10 && digits.startsWith('3')) return `57${digits}`;
  if (digits.length === 12 && digits.startsWith('57')) return digits;
  return digits;
}

function renderMessage(tpl, vars = {}) {
  return String(tpl || DEFAULT_INGRESO_SETTINGS.ingreso_wa_mensaje_tpl).replace(/\{(\w+)\}/g, (_m, k) =>
    vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ''
  );
}

// Cola asíncrona con pausa entre envíos para proteger la SIM / red móvil
const queue = [];
let processing = false;

async function dispatchSMS(logId) {
  const row = db.prepare('SELECT * FROM whatsapp_logs WHERE id = ?').get(logId);
  if (!row) return;
  const cfg = getIngresoConfig();
  const provider = cfg.ingreso_wa_provider || 'simulation';
  const phoneDigits = normalizePhoneCO(row.telefono);
  const phonePlus = phoneDigits ? `+${phoneDigits}` : '';

  if (!phoneDigits) {
    db.prepare("UPDATE whatsapp_logs SET estado = 'ERROR', respuesta = 'Número celular inválido' WHERE id = ?").run(logId);
    if (row.entry_log_id) db.prepare("UPDATE entry_logs SET notif_estado = 'ERROR' WHERE id = ?").run(row.entry_log_id);
    return;
  }

  try {
    let status = 'ENVIADO';
    let detail = '';

    if (provider === 'simulation') {
      status = 'ENVIADO';
      detail = '[SIMULACIÓN SMS] Mensaje registrado en cola (no enviado a la SIM).';
    } else if (provider === 'sms_gateway') {
      if (!cfg.ingreso_wa_webhook_url) {
        throw new Error('Falta la URL del Gateway SMS de tu celular Android.');
      }
      const headers = { 'Content-Type': 'application/json' };
      if (cfg.ingreso_wa_webhook_key) {
        headers['Authorization'] = cfg.ingreso_wa_webhook_key;
        headers['x-api-key'] = cfg.ingreso_wa_webhook_key;
      }
      // Formato compatible con Traccar SMS Gateway y webhooks genéricos
      const body =
        cfg.ingreso_sms_gateway_format === 'traccar'
          ? { to: phonePlus, message: row.mensaje }
          : { to: phonePlus, phone: phoneDigits, message: row.mensaje, destinatario: row.destinatario };

      const resp = await fetch(cfg.ingreso_wa_webhook_url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
      const text = await resp.text();
      if (!resp.ok) throw new Error(`Gateway SMS ${resp.status}: ${text.slice(0, 180)}`);
      detail = `SMS enviado vía Gateway Android (${resp.status})`;
    } else if (provider === 'twilio') {
      const sid = cfg.ingreso_wa_phone_id;
      const token = cfg.ingreso_wa_token;
      const from = cfg.ingreso_sms_from;
      if (!sid || !token || !from) {
        throw new Error('Faltan Account SID, Auth Token o número remitente de Twilio.');
      }
      const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`;
      const form = new URLSearchParams({ To: phonePlus, From: from, Body: row.mensaje });
      const auth = Buffer.from(`${sid}:${token}`).toString('base64');
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      const text = await resp.text();
      if (!resp.ok) throw new Error(`Twilio ${resp.status}: ${text.slice(0, 180)}`);
      detail = `SMS enviado vía Twilio (${resp.status})`;
    } else {
      throw new Error(`Proveedor SMS no reconocido: ${provider}`);
    }

    db.prepare("UPDATE whatsapp_logs SET estado = ?, proveedor = ?, respuesta = ?, sent_at = datetime('now') WHERE id = ?").run(
      status,
      provider,
      detail,
      logId
    );
    if (row.entry_log_id) {
      db.prepare('UPDATE entry_logs SET notif_estado = ? WHERE id = ?').run(status, row.entry_log_id);
    }
  } catch (err) {
    db.prepare("UPDATE whatsapp_logs SET estado = 'ERROR', proveedor = ?, respuesta = ? WHERE id = ?").run(
      provider,
      String(err.message || err).slice(0, 240),
      logId
    );
    if (row.entry_log_id) {
      db.prepare("UPDATE entry_logs SET notif_estado = 'ERROR' WHERE id = ?").run(row.entry_log_id);
    }
  }
}

async function processQueue() {
  if (processing) return;
  processing = true;
  while (queue.length > 0) {
    const id = queue.shift();
    await dispatchSMS(id);
    if (queue.length > 0) {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  processing = false;
}

function enqueueWhatsApp({ entry_log_id = null, destinatario = '', telefono = '', mensaje = '' }) {
  const cfg = getIngresoConfig();
  const cleanPhone = normalizePhoneCO(telefono);
  if (!cleanPhone) return null;
  const info = db
    .prepare(
      'INSERT INTO whatsapp_logs (entry_log_id, destinatario, telefono, mensaje, proveedor, estado) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(entry_log_id, destinatario, cleanPhone, mensaje, cfg.ingreso_wa_provider || 'simulation', 'PENDIENTE');
  const logId = Number(info.lastInsertRowid);
  queue.push(logId);
  processQueue().catch(() => {});
  return logId;
}

async function retryWhatsApp(logId) {
  db.prepare("UPDATE whatsapp_logs SET estado = 'PENDIENTE', respuesta = 'Reintentando...' WHERE id = ?").run(logId);
  await dispatchSMS(logId);
  return db.prepare('SELECT * FROM whatsapp_logs WHERE id = ?').get(logId);
}

module.exports = {
  DEFAULT_INGRESO_SETTINGS,
  ensureIngresoSettings,
  getIngresoConfig,
  saveIngresoConfig,
  normalizePhoneCO,
  renderMessage,
  enqueueWhatsApp,
  retryWhatsApp,
};
