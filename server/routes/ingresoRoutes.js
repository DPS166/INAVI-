const express = require('express');
const { db, hashPassword } = require('../db');
const { requireAuth, requireRole, logAudit } = require('../auth');
const {
  getIngresoConfig,
  saveIngresoConfig,
  renderMessage,
  enqueueWhatsApp,
  retryWhatsApp,
  normalizePhoneCO,
} = require('../services/whatsappService');

const router = express.Router();

function ensurePorteriaUser() {
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get('porteria');
  if (!exists) {
    db.prepare(`
      INSERT INTO users (username, password_hash, role, firstname, lastname, display_name, cargo, sede, email, phone, active)
      VALUES (?, ?, 'PORTERIA', 'CONTROL', 'PORTERÍA', 'CONTROL DE INGRESO (PORTERÍA)', 'Quiosco de Entrada', 'Principal', 'porteria@institucion.edu.co', '', 1)
    `).run('porteria', hashPassword('porteria123'));
  }
}
ensurePorteriaUser();

function nowLocalParts() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const fecha = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hora = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const hhmm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return { fecha, hora, hhmm, ms: d.getTime() };
}

function resolveJornadaAndEstado(hhmm, cfg) {
  if (cfg.ingreso_jornada_mode === 'UNICA') {
    const limite = cfg.ingreso_hora_limite_manana || '07:10';
    return { jornada: 'UNICA', estado: hhmm <= limite ? 'PUNTUAL' : 'TARDE' };
  }
  const corte = cfg.ingreso_hora_corte_jornada || '12:00';
  if (hhmm < corte) {
    const limite = cfg.ingreso_hora_limite_manana || '07:10';
    return { jornada: 'MAÑANA', estado: hhmm <= limite ? 'PUNTUAL' : 'TARDE' };
  }
  const limite = cfg.ingreso_hora_limite_tarde || '14:10';
  return { jornada: 'TARDE', estado: hhmm <= limite ? 'PUNTUAL' : 'TARDE' };
}

function findPersonByCode(rawCode) {
  const code = String(rawCode || '').trim();
  if (!code) return null;

  // 1. Students first
  const st = db.prepare('SELECT * FROM students WHERE identificacion = ?').get(code);
  if (st) {
    let acudientes = [];
    try {
      acudientes = JSON.parse(st.acudientes_json || '[]');
    } catch {
      acudientes = [];
    }
    const estUpper = String(st.estado || '').toUpperCase();
    const active = !['RETIRADO', 'DESERTOR', 'ELIMINADO', 'INACTIVO'].includes(estUpper);
    return {
      tipo_persona: 'ESTUDIANTE',
      person_id: st.id,
      identificacion: st.identificacion,
      nombre_completo: `${st.apellido} ${st.nombre}`.trim(),
      nombre_corto: `${st.nombre} ${st.apellido}`.trim(),
      grado: st.grado || '',
      grupo: st.grupo || '',
      cargo_sede: `Grado ${st.grado || ''} - Grupo ${st.grupo || ''} · ${st.sede || 'Principal'}`,
      foto_url: st.foto_url || '',
      active,
      estado_persona: st.estado,
      notif_whatsapp_autorizado: Number(st.notif_whatsapp_autorizado || 0) === 1,
      notif_whatsapp_telefono: st.notif_whatsapp_telefono || acudientes[0]?.celular || '',
      acudiente_nombre: acudientes[0]?.nombre || 'Acudiente',
    };
  }

  // 2. Staff users (DOCENTE, DOCENTE_APOYO, DIRECTIVO, AUXILIAR, ADMIN)
  const u = db.prepare("SELECT * FROM users WHERE username = ? AND role NOT IN ('ESTUDIANTE','PORTERIA')").get(code);
  if (u) {
    const tipo = ['DOCENTE', 'DOCENTE_APOYO'].includes(u.role) ? 'DOCENTE' : 'ADMINISTRATIVO';
    return {
      tipo_persona: tipo,
      person_id: u.id,
      identificacion: u.username,
      nombre_completo: u.display_name,
      nombre_corto: u.display_name,
      grado: '',
      grupo: '',
      cargo_sede: `${u.cargo || u.role} · ${u.sede || 'Principal'}`,
      foto_url: '',
      active: Boolean(u.active),
      estado_persona: u.active ? 'Activo' : 'Inactivo',
      notif_whatsapp_autorizado: false,
      notif_whatsapp_telefono: u.phone || '',
      acudiente_nombre: u.display_name,
    };
  }

  return null;
}

function getTodayCounts(fecha) {
  const rows = db.prepare('SELECT tipo_persona, estado, notif_estado FROM entry_logs WHERE fecha = ?').all(fecha);
  const c = {
    total: rows.length,
    estudiantes: 0,
    docentes: 0,
    administrativos: 0,
    puntuales: 0,
    tardes: 0,
    notif_enviadas: 0,
  };
  for (const r of rows) {
    if (r.tipo_persona === 'ESTUDIANTE') c.estudiantes++;
    else if (r.tipo_persona === 'DOCENTE') c.docentes++;
    else c.administrativos++;
    if (r.estado === 'TARDE') c.tardes++;
    else c.puntuales++;
    if (r.notif_estado === 'ENVIADO') c.notif_enviadas++;
  }
  return c;
}

// POST /api/ingreso/scan - Barcode scan or manual registration (Kiosk + Admin)
router.post('/ingreso/scan', requireAuth, requireRole('PORTERIA', 'ADMIN', 'DIRECTIVO', 'AUXILIAR'), (req, res) => {
  const { code, metodo = 'ESCANER' } = req.body || {};
  const cleanCode = String(code || '').trim();
  if (!cleanCode) return res.status(400).json({ ok: false, status: 'INVALID', message: 'Código vacío.' });

  const cfg = getIngresoConfig();
  const { fecha, hora, hhmm } = nowLocalParts();
  const person = findPersonByCode(cleanCode);

  if (!person) {
    return res.status(404).json({
      ok: false,
      status: 'NOT_FOUND',
      message: `Documento ${cleanCode} no encontrado en la institución.`,
      fecha,
      hora,
      counts: getTodayCounts(fecha),
    });
  }

  if (!person.active) {
    return res.status(403).json({
      ok: false,
      status: 'INACTIVE',
      message: `${person.nombre_corto} se encuentra en estado ${person.estado_persona}.`,
      person,
      fecha,
      hora,
      counts: getTodayCounts(fecha),
    });
  }

  // Check existing record today
  const existing = db
    .prepare('SELECT * FROM entry_logs WHERE identificacion = ? AND fecha = ? ORDER BY id DESC LIMIT 1')
    .get(person.identificacion, fecha);

  const cooldownMin = Math.max(0, Number(cfg.ingreso_cooldown_min ?? 5));
  if (existing) {
    const lastRef = existing.hora_salida || existing.hora_ingreso;
    const lastDate = new Date(`${fecha}T${lastRef}`);
    const nowDate = new Date(`${fecha}T${hora}`);
    const diffMin = (nowDate.getTime() - lastDate.getTime()) / 60000;

    if (diffMin < cooldownMin) {
      return res.json({
        ok: true,
        status: 'DUPLICATE',
        evento: existing.hora_salida ? 'SALIDA' : 'INGRESO',
        message: `${person.nombre_corto} ya registró ${existing.hora_salida ? 'salida' : 'ingreso'} hace menos de ${cooldownMin} min (${lastRef}).`,
        person,
        record: existing,
        fecha,
        hora: lastRef,
        counts: getTodayCounts(fecha),
      });
    }

    // Register exit if allowed and not yet exited
    if (cfg.ingreso_permitir_salida === '1' && !existing.hora_salida) {
      db.prepare('UPDATE entry_logs SET hora_salida = ? WHERE id = ?').run(hora, existing.id);
      const updated = db.prepare('SELECT * FROM entry_logs WHERE id = ?').get(existing.id);

      let notif_estado = updated.notif_estado;
      if (
        cfg.ingreso_wa_enabled === '1' &&
        person.tipo_persona === 'ESTUDIANTE' &&
        person.notif_whatsapp_autorizado &&
        person.notif_whatsapp_telefono
      ) {
        const msg = renderMessage(cfg.ingreso_wa_mensaje_tpl, {
          acudiente: person.acudiente_nombre,
          colegio: cfg.institution_name || 'la institución',
          estudiante: person.nombre_corto,
          grado: person.grado,
          grupo: person.grupo,
          evento: 'SALIDA',
          fecha,
          hora,
          estado: 'Salida registrada',
        });
        enqueueWhatsApp({
          entry_log_id: existing.id,
          destinatario: `${person.acudiente_nombre} (Acud. ${person.nombre_corto})`,
          telefono: person.notif_whatsapp_telefono,
          mensaje: msg,
        });
        notif_estado = 'PENDIENTE';
      }

      return res.json({
        ok: true,
        status: 'SALIDA',
        evento: 'SALIDA',
        message: `¡Hasta pronto, ${person.nombre_corto}!`,
        person,
        record: { ...updated, notif_estado },
        fecha,
        hora,
        counts: getTodayCounts(fecha),
      });
    }
  }

  // Register new INGRESO
  const { jornada, estado } = resolveJornadaAndEstado(hhmm, cfg);
  let notif_estado = 'NO_APLICA';
  if (person.tipo_persona === 'ESTUDIANTE') {
    notif_estado = person.notif_whatsapp_autorizado && person.notif_whatsapp_telefono ? 'PENDIENTE' : 'NO_AUTORIZADO';
  } else if (cfg.ingreso_notif_docentes === '1' && person.notif_whatsapp_telefono) {
    notif_estado = 'PENDIENTE';
  }

  const info = db.prepare(`
    INSERT INTO entry_logs (
      tipo_persona, person_id, identificacion, nombre_completo, grado, grupo, cargo_sede,
      foto_url, fecha, hora_ingreso, estado, jornada, metodo, registrado_por, notif_estado
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    person.tipo_persona,
    person.person_id,
    person.identificacion,
    person.nombre_completo,
    person.grado,
    person.grupo,
    person.cargo_sede,
    person.foto_url,
    fecha,
    hora,
    estado,
    jornada,
    metodo === 'MANUAL' ? 'MANUAL' : 'ESCANER',
    req.user.username,
    notif_estado
  );
  const entryId = Number(info.lastInsertRowid);

  // Enqueue WhatsApp notification if authorized
  if (cfg.ingreso_wa_enabled === '1' && notif_estado === 'PENDIENTE') {
    const msg = renderMessage(cfg.ingreso_wa_mensaje_tpl, {
      acudiente: person.acudiente_nombre,
      colegio: cfg.institution_name || 'la institución',
      estudiante: person.nombre_corto,
      grado: person.grado || person.tipo_persona,
      grupo: person.grupo || '',
      evento: 'INGRESO',
      fecha,
      hora,
      estado: estado === 'TARDE' ? 'Llegada tarde' : 'Puntual',
    });
    enqueueWhatsApp({
      entry_log_id: entryId,
      destinatario:
        person.tipo_persona === 'ESTUDIANTE'
          ? `${person.acudiente_nombre} (Acud. ${person.nombre_corto})`
          : person.nombre_corto,
      telefono: person.notif_whatsapp_telefono,
      mensaje: msg,
    });
  }

  const record = db.prepare('SELECT * FROM entry_logs WHERE id = ?').get(entryId);
  return res.status(201).json({
    ok: true,
    status: 'INGRESO',
    evento: 'INGRESO',
    message: `¡Bienvenido(a), ${person.nombre_corto}!`,
    person,
    record,
    fecha,
    hora,
    counts: getTodayCounts(fecha),
  });
});

// GET /api/ingreso/today - Live summary for Kiosk & Monitor
router.get('/ingreso/today', requireAuth, requireRole('PORTERIA', 'ADMIN', 'DIRECTIVO', 'AUXILIAR'), (_req, res) => {
  const { fecha } = nowLocalParts();
  const recent = db.prepare('SELECT * FROM entry_logs WHERE fecha = ? ORDER BY id DESC LIMIT 12').all(fecha);
  res.json({ fecha, counts: getTodayCounts(fecha), recent });
});

// GET /api/ingreso/logs - Filtered historical report
router.get('/ingreso/logs', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'AUXILIAR'), (req, res) => {
  const {
    fecha_inicio = '',
    fecha_fin = '',
    tipo_persona = '',
    grado = '',
    grupo = '',
    estado = '',
    notif_estado = '',
    search = '',
    limit = '300',
  } = req.query;

  let sql = 'SELECT * FROM entry_logs WHERE 1=1';
  const params = [];
  if (fecha_inicio) { sql += ' AND fecha >= ?'; params.push(fecha_inicio); }
  if (fecha_fin) { sql += ' AND fecha <= ?'; params.push(fecha_fin); }
  if (tipo_persona && tipo_persona !== 'TODOS') { sql += ' AND tipo_persona = ?'; params.push(tipo_persona); }
  if (grado && grado !== 'TODOS') { sql += ' AND grado = ?'; params.push(grado); }
  if (grupo && grupo !== 'TODOS') { sql += ' AND grupo = ?'; params.push(grupo); }
  if (estado && estado !== 'TODOS') { sql += ' AND estado = ?'; params.push(estado); }
  if (notif_estado && notif_estado !== 'TODOS') { sql += ' AND notif_estado = ?'; params.push(notif_estado); }
  if (search) {
    sql += ' AND (identificacion LIKE ? OR nombre_completo LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  sql += ' ORDER BY fecha DESC, hora_ingreso DESC, id DESC LIMIT ?';
  params.push(Math.max(1, Math.min(2000, Number(limit) || 300)));

  const rows = db.prepare(sql).all(...params);
  res.json({ rows, total: rows.length });
});

// GET /api/ingreso/config
router.get('/ingreso/config', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'AUXILIAR', 'PORTERIA'), (_req, res) => {
  const cfg = getIngresoConfig();
  res.json({
    ...cfg,
    ingreso_wa_token_set: Boolean(cfg.ingreso_wa_token),
    ingreso_wa_webhook_key_set: Boolean(cfg.ingreso_wa_webhook_key),
  });
});

// PUT /api/ingreso/config
router.put('/ingreso/config', requireAuth, requireRole('ADMIN', 'DIRECTIVO'), (req, res) => {
  const updated = saveIngresoConfig(req.body || {});
  logAudit(req.user.username, 'UPDATE_INGRESO_CONFIG', 'Control de Ingreso Diario', `Proveedor WA: ${updated.ingreso_wa_provider}`);
  res.json({ ok: true, config: updated });
});

// GET /api/ingreso/whatsapp/logs
router.get('/ingreso/whatsapp/logs', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'AUXILIAR'), (_req, res) => {
  res.json(db.prepare('SELECT * FROM whatsapp_logs ORDER BY id DESC LIMIT 150').all());
});

// POST /api/ingreso/whatsapp/test
router.post('/ingreso/whatsapp/test', requireAuth, requireRole('ADMIN', 'DIRECTIVO'), (req, res) => {
  const { telefono, mensaje } = req.body || {};
  const cleanPhone = normalizePhoneCO(telefono);
  if (!cleanPhone) return res.status(400).json({ error: 'Ingresa un número de WhatsApp válido.' });
  const cfg = getIngresoConfig();
  const body =
    mensaje ||
    `Prueba de conexión desde ${cfg.institution_name || 'Sistema de Información y Control Escolar'} — Notificaciones de asistencia activas.`;
  const logId = enqueueWhatsApp({
    entry_log_id: null,
    destinatario: 'Prueba de Configuración',
    telefono: cleanPhone,
    mensaje: body,
  });
  logAudit(req.user.username, 'TEST_WHATSAPP', 'Control de Ingreso Diario', `Destino ${cleanPhone}`);
  res.json({ ok: true, logId, proveedor: cfg.ingreso_wa_provider });
});

// POST /api/ingreso/whatsapp/:id/retry
router.post('/ingreso/whatsapp/:id/retry', requireAuth, requireRole('ADMIN', 'DIRECTIVO'), async (req, res) => {
  const updated = await retryWhatsApp(Number(req.params.id));
  if (!updated) return res.status(404).json({ error: 'Registro de WhatsApp no encontrado.' });
  res.json({ ok: true, log: updated });
});

module.exports = router;
