const express = require('express');
const { db, hashPassword } = require('../db');
const { requireAuth, requireRole, logAudit } = require('../auth');

const router = express.Router();

function normalizeEstado(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s || s === 'ACTIVO' || s === 'MATRICULADO') return 'MATRICULADO';
  if (s === 'INSCRITO' || s === 'PREINSCRITO' || s === 'PENDIENTE') return 'INSCRITO';
  if (s === 'RETIRADO') return 'RETIRADO';
  if (s === 'DESERTOR') return 'DESERTOR';
  if (s === 'EGRESADO' || s === 'GRADUADO') return 'EGRESADO';
  if (s === 'ELIMINADO' || s === 'INACTIVO') return 'ELIMINADO';
  return s;
}

// GET /api/sinac/students - Read-only enriched listing matching SINAC filters (non-destructive)
router.get('/sinac/students', requireAuth, (req, res) => {
  const {
    anio = '',
    estado = 'MATRICULADO',
    grado = '',
    grupo = '',
    sede = '',
    search = '',
    page = '1',
    limit = '100',
  } = req.query;

  const allRows = db
    .prepare('SELECT * FROM students ORDER BY apellido ASC, nombre ASC, id ASC')
    .all();

  const usersMap = new Map();
  const studentUsers = db
    .prepare("SELECT id, username, active, email, phone FROM users WHERE role = 'ESTUDIANTE'")
    .all();
  for (const u of studentUsers) usersMap.set(String(u.username).trim(), u);

  const enrichedAll = allRows.map((r) => {
    const estNorm = normalizeEstado(r.estado);
    const u = usersMap.get(String(r.identificacion).trim()) || null;
    let acudientes = [];
    try {
      acudientes = JSON.parse(r.acudientes_json || '[]');
    } catch {
      acudientes = [];
    }
    return {
      ...r,
      estado_display: estNorm,
      acudientes,
      has_user: Boolean(u),
      user_active: u ? Boolean(u.active) : false,
      usuario_estudiante: u ? u.username : `estudiante${r.id}`,
      fecha_registro: String(r.created_at || '').slice(0, 10),
    };
  });

  // Summary counts across all rows (respecting selected year if provided)
  const yearScope = anio && anio !== 'TODOS'
    ? enrichedAll.filter((r) => String(r.anio_lectivo) === String(anio))
    : enrichedAll;

  const summary_by_estado = {
    TODOS: yearScope.length,
    MATRICULADO: 0,
    INSCRITO: 0,
    RETIRADO: 0,
    DESERTOR: 0,
    EGRESADO: 0,
    ELIMINADO: 0,
  };
  for (const r of yearScope) {
    if (summary_by_estado[r.estado_display] !== undefined) {
      summary_by_estado[r.estado_display]++;
    }
  }

  // Distinct years & grades for dropdowns
  const yearsSet = new Set(['2026', '2027']);
  const gradosSet = new Set();
  const sedesSet = new Set();
  for (const r of enrichedAll) {
    if (r.anio_lectivo) yearsSet.add(String(r.anio_lectivo));
    if (r.grado) gradosSet.add(String(r.grado));
    if (r.sede) sedesSet.add(String(r.sede));
  }

  // Apply filters
  const q = String(search || '').trim().toLowerCase();
  const filtered = yearScope.filter((r) => {
    if (estado && estado !== 'TODOS' && r.estado_display !== String(estado).toUpperCase()) return false;
    if (grado && grado !== 'TODOS' && String(r.grado) !== String(grado)) return false;
    if (grupo && grupo !== 'TODOS' && String(r.grupo) !== String(grupo)) return false;
    if (sede && sede !== 'TODOS' && String(r.sede) !== String(sede)) return false;
    if (q) {
      const hay = `${r.id} ${r.identificacion} ${r.apellido} ${r.nombre} ${r.grado} ${r.grupo} ${r.sede}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Count "Estudiantes Nuevos" (inscritos o creados recientemente en el año filtrado)
  const nuevosCount = filtered.filter((r) => r.estado_display === 'INSCRITO').length;

  const total = filtered.length;
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = limit === 'TODOS' ? Math.max(total, 1) : Math.max(1, Math.min(500, Number(limit) || 100));
  const totalPages = Math.max(1, Math.ceil(total / limitNum));
  const safePage = Math.min(pageNum, totalPages);
  const start = (safePage - 1) * limitNum;
  const students = filtered.slice(start, start + limitNum);

  res.json({
    students,
    total,
    nuevosCount,
    page: safePage,
    limit: limitNum,
    totalPages,
    summary_by_estado,
    years: Array.from(yearsSet).sort().reverse(),
    grados: Array.from(gradosSet),
    sedes: Array.from(sedesSet).sort(),
  });
});

// PUT /api/sinac/students/:id - Update single student safely without wiping fields
router.put('/sinac/students/:id', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'AUXILIAR'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM students WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Estudiante no encontrado.' });

  const {
    tipo_documento,
    identificacion,
    nombre,
    apellido,
    anio_lectivo,
    grado,
    grupo,
    especialidad,
    sede,
    estado,
    rh,
    acudientes,
    notif_whatsapp_autorizado,
    notif_whatsapp_telefono,
  } = req.body || {};

  db.prepare(`
    UPDATE students
    SET tipo_documento=?, identificacion=?, nombre=?, apellido=?, anio_lectivo=?, grado=?, grupo=?, especialidad=?, sede=?, estado=?, rh=?, acudientes_json=?, notif_whatsapp_autorizado=?, notif_whatsapp_telefono=?
    WHERE id=?
  `).run(
    tipo_documento ?? existing.tipo_documento ?? 'TI',
    String(identificacion ?? existing.identificacion).trim(),
    String(nombre ?? existing.nombre).trim().toUpperCase(),
    String(apellido ?? existing.apellido).trim().toUpperCase(),
    String(anio_lectivo ?? existing.anio_lectivo),
    grado ?? existing.grado,
    grupo ?? existing.grupo,
    especialidad ?? existing.especialidad,
    sede ?? existing.sede,
    estado ?? existing.estado,
    rh ?? existing.rh ?? '',
    acudientes !== undefined ? JSON.stringify(acudientes) : existing.acudientes_json,
    notif_whatsapp_autorizado !== undefined ? (notif_whatsapp_autorizado ? 1 : 0) : Number(existing.notif_whatsapp_autorizado || 0),
    notif_whatsapp_telefono !== undefined ? String(notif_whatsapp_telefono).trim() : (existing.notif_whatsapp_telefono || ''),
    id
  );

  logAudit(req.user.username, 'UPDATE_STUDENT_SINAC', 'Gestión de Estudiantes SINAC', `ID ${id} · ${estado || existing.estado}`);
  res.json({ ok: true });
});

// POST /api/sinac/students/bulk-action - Bulk state change or group change (soft-delete only!)
router.post('/sinac/students/bulk-action', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'AUXILIAR'), (req, res) => {
  const { ids = [], action = '', grado = '', grupo = '', sede = '' } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Debes seleccionar al menos un estudiante.' });
  }
  const cleanIds = ids.map(Number).filter((n) => Number.isFinite(n) && n > 0);
  if (!cleanIds.length) return res.status(400).json({ error: 'IDs inválidos.' });

  const stateMap = {
    MATRICULADO: 'MATRICULADO',
    INSCRITO: 'INSCRITO',
    DESMATRICULAR: 'INSCRITO',
    RETIRADO: 'RETIRADO',
    DESERTOR: 'DESERTOR',
    EGRESADO: 'EGRESADO',
    ELIMINADO: 'ELIMINADO',
  };

  let affected = 0;
  if (stateMap[action]) {
    const stmt = db.prepare('UPDATE students SET estado = ? WHERE id = ?');
    for (const id of cleanIds) {
      affected += stmt.run(stateMap[action], id).changes;
    }
    logAudit(req.user.username, 'BULK_STATE_STUDENT', 'Gestión de Estudiantes SINAC', `${action} -> ${affected} estudiante(s)`);
    return res.json({ ok: true, affected, action: stateMap[action] });
  }

  if (action === 'CAMBIAR_GRUPO') {
    const stmt = db.prepare('UPDATE students SET grado = COALESCE(NULLIF(?, ""), grado), grupo = COALESCE(NULLIF(?, ""), grupo), sede = COALESCE(NULLIF(?, ""), sede) WHERE id = ?');
    for (const id of cleanIds) {
      affected += stmt.run(grado || '', grupo || '', sede || '', id).changes;
    }
    logAudit(req.user.username, 'BULK_GROUP_STUDENT', 'Gestión de Estudiantes SINAC', `Cambio grupo -> ${affected} estudiante(s)`);
    return res.json({ ok: true, affected, action: 'CAMBIAR_GRUPO' });
  }

  return res.status(400).json({ error: `Acción masiva no reconocida: ${action}` });
});

// GET /api/sinac/students/:id/expediente - Complete dossier for official certificates & fichas
router.get('/sinac/students/:id/expediente', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(id);
  if (!student) return res.status(404).json({ error: 'Estudiante no encontrado.' });

  let acudientes = [];
  try {
    acudientes = JSON.parse(student.acudientes_json || '[]');
  } catch {
    acudientes = [];
  }

  const grades = db.prepare(`
    SELECT g.*, s.nombre AS materia_nombre, s.area AS materia_area
    FROM grades_records g
    LEFT JOIN subjects s ON s.id = g.subject_id
    WHERE g.student_id = ?
    ORDER BY g.periodo ASC, s.area ASC, s.nombre ASC
  `).all(id);

  const validNotas = grades.map((g) => Number(g.nota_final || g.nota_parcial || 0)).filter((n) => n > 0);
  const promedio = validNotas.length
    ? Number((validNotas.reduce((a, b) => a + b, 0) / validNotas.length).toFixed(2))
    : 0;

  const observador = db.prepare(`
    SELECT * FROM observador_entries
    WHERE student_id = ? OR identificacion = ?
    ORDER BY fecha DESC, id DESC
  `).all(id, student.identificacion);

  const portalUser = db.prepare(`
    SELECT id, username, role, active, email, phone, created_at
    FROM users
    WHERE username = ?
  `).get(student.identificacion);

  const seatRequest = db.prepare(`
    SELECT * FROM seat_requests
    WHERE documento = ?
    ORDER BY id DESC
    LIMIT 1
  `).get(student.identificacion);

  const enrollmentDocuments = db.prepare(`
    SELECT * FROM enrollment_documents
    WHERE documento_estudiante = ?
    ORDER BY obligatorio DESC, id DESC
  `).all(student.identificacion);

  const rector = db.prepare(`
    SELECT display_name, cargo, signature_data
    FROM users
    WHERE role = 'DIRECTIVO' AND cargo LIKE '%Rector%' AND active = 1
    LIMIT 1
  `).get();

  const secretaria = db.prepare(`
    SELECT display_name, cargo, signature_data
    FROM users
    WHERE (cargo LIKE '%Secretar%' OR role = 'AUXILIAR') AND active = 1
    LIMIT 1
  `).get();

  const coordinador = db.prepare(`
    SELECT display_name, cargo, signature_data
    FROM users
    WHERE role = 'DIRECTIVO' AND cargo LIKE '%Coordinad%' AND active = 1
    LIMIT 1
  `).get();

  res.json({
    student: {
      ...student,
      estado_display: normalizeEstado(student.estado),
      acudientes,
    },
    grades,
    promedio,
    observador,
    portalUser: portalUser || null,
    seatRequest: seatRequest || null,
    enrollmentDocuments,
    signatories: {
      rector: rector || null,
      secretaria: secretaria || null,
      coordinador: coordinador || null,
    },
  });
});

// POST /api/sinac/students/:id/reset-password - Ensure portal user exists & reset pwd to documento
router.post('/sinac/students/:id/reset-password', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'AUXILIAR'), (req, res) => {
  const id = Number(req.params.id);
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(id);
  if (!student) return res.status(404).json({ error: 'Estudiante no encontrado.' });

  const username = String(student.identificacion).trim();
  const tempPwd = username;
  const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username);

  if (existingUser) {
    db.prepare('UPDATE users SET password_hash = ?, active = 1 WHERE id = ?').run(hashPassword(tempPwd), existingUser.id);
  } else {
    db.prepare(`
      INSERT INTO users (username, password_hash, role, firstname, lastname, display_name, cargo, sede, active)
      VALUES (?, ?, 'ESTUDIANTE', ?, ?, ?, ?, ?, 1)
    `).run(
      username,
      hashPassword(tempPwd),
      student.nombre,
      student.apellido,
      `${student.nombre} ${student.apellido}`,
      `Estudiante ${student.grado}`,
      student.sede || 'Principal'
    );
  }

  logAudit(req.user.username, 'RESET_STUDENT_PASSWORD', 'Gestión de Estudiantes SINAC', `${username}`);
  res.json({ ok: true, username, temporary_password: tempPwd });
});

module.exports = router;
