const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { db, UPLOAD_DIR } = require('../db');
const { requireAuth, requireRole, logAudit } = require('../auth');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}_${safe}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 15 * 1024 * 1024 } });

// --- Student Attendance ---
router.get('/attendance/students', requireAuth, (req, res) => {
  const { anio = '', grado = '', grupo = '', fecha = '' } = req.query;
  let sql = 'SELECT * FROM attendance_students WHERE 1=1';
  const params = [];
  if (anio) { sql += ' AND anio_lectivo = ?'; params.push(anio); }
  if (grado) { sql += ' AND grado = ?'; params.push(grado); }
  if (grupo) { sql += ' AND grupo = ?'; params.push(grupo); }
  if (fecha) { sql += ' AND fecha = ?'; params.push(fecha); }
  sql += ' ORDER BY fecha DESC, id DESC';
  const rows = db.prepare(sql).all(...params).map((r) => ({ ...r, detalles: JSON.parse(r.detalles_json || '[]') }));
  res.json(rows);
});

router.post('/attendance/students', requireAuth, (req, res) => {
  const { fecha, asignatura, anio_lectivo = '2026', grado, grupo, detalles = [] } = req.body || {};
  if (!fecha || !asignatura || !grado || !grupo) {
    return res.status(400).json({ error: 'Fecha, asignatura, grado y grupo son obligatorios.' });
  }
  const hora = new Date().toTimeString().slice(0, 5);
  const info = db.prepare(`
    INSERT INTO attendance_students (fecha, asignatura, anio_lectivo, grado, grupo, registrado_por, hora, detalles_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(fecha, asignatura, anio_lectivo, grado, grupo, req.user.display_name, hora, JSON.stringify(detalles));
  logAudit(req.user.username, 'CREATE', 'Control de Asistencia', `${grado}-${grupo} (${fecha})`);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/attendance/students/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM attendance_students WHERE id = ?').run(Number(req.params.id));
  logAudit(req.user.username, 'DELETE', 'Control de Asistencia', `ID ${req.params.id}`);
  res.json({ ok: true });
});

// --- Teacher Attendance ---
router.get('/attendance/teachers', requireAuth, (req, res) => {
  const { sede = '', fecha = '' } = req.query;
  let sql = 'SELECT * FROM attendance_teachers WHERE 1=1';
  const params = [];
  if (sede && sede !== 'Todas las sedes') { sql += ' AND sede = ?'; params.push(sede); }
  if (fecha) { sql += ' AND fecha = ?'; params.push(fecha); }
  sql += ' ORDER BY fecha DESC, id DESC';
  const rows = db.prepare(sql).all(...params).map((r) => ({ ...r, detalles: JSON.parse(r.detalles_json || '[]') }));
  res.json(rows);
});

router.post('/attendance/teachers', requireAuth, (req, res) => {
  const { fecha, sede = 'Principal', detalles = [] } = req.body || {};
  const hora = new Date().toTimeString().slice(0, 5);
  const info = db.prepare(`
    INSERT INTO attendance_teachers (fecha, sede, registrado_por, hora, detalles_json)
    VALUES (?, ?, ?, ?, ?)
  `).run(fecha || new Date().toISOString().slice(0, 10), sede, req.user.display_name, hora, JSON.stringify(detalles));
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/attendance/teachers/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM attendance_teachers WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// --- Documents & Planes de Estudio ---
router.get('/documents/config', requireAuth, (_req, res) => {
  const types = db.prepare('SELECT * FROM document_types ORDER BY id ASC').all();
  const extensions = db.prepare('SELECT * FROM allowed_extensions ORDER BY extension ASC').all();
  const periods = db.prepare('SELECT * FROM document_periods ORDER BY id DESC').all();
  res.json({ types, extensions, periods });
});

router.post('/documents/types', requireAuth, (req, res) => {
  const { nombre, descripcion = '', obligatorio = 0 } = req.body || {};
  if (!nombre) return res.status(400).json({ error: 'Nombre obligatorio.' });
  const info = db.prepare('INSERT INTO document_types (nombre, descripcion, obligatorio, activo) VALUES (?, ?, ?, 1)').run(nombre, descripcion, obligatorio ? 1 : 0);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/documents/types/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM document_types WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

router.get('/documents/missing-teachers', requireAuth, (_req, res) => {
  const teachers = db.prepare("SELECT id, username, display_name, cargo, sede FROM users WHERE role IN ('DOCENTE', 'DOCENTE_APOYO') AND active = 1").all();
  const docs = db.prepare('SELECT uploaded_by, COUNT(*) AS total FROM uploaded_documents GROUP BY uploaded_by').all();
  const map = new Map(docs.map((d) => [d.uploaded_by, d.total]));
  res.json(teachers.map((t) => ({ ...t, docs_subidos: map.get(t.display_name) || 0 })));
});

router.get('/documents', requireAuth, (req, res) => {
  const { subject_id = '', tipo = '' } = req.query;
  let sql = 'SELECT * FROM uploaded_documents WHERE 1=1';
  const params = [];
  if (subject_id) { sql += ' AND subject_id = ?'; params.push(Number(subject_id)); }
  if (tipo) { sql += ' AND tipo_documento = ?'; params.push(tipo); }
  sql += ' ORDER BY id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/documents', requireAuth, upload.single('file'), (req, res) => {
  const { tipo_documento = 'Plan de Área', periodo = 'Periodo 1 - 2026', subject_id = null, descripcion = '', mock_filename } = req.body || {};
  const file = req.file;
  const filename = file ? file.filename : (mock_filename || `documento_${Date.now()}.pdf`);
  const originalName = file ? file.originalname : (mock_filename || 'Documento_Institucional.pdf');
  const sizeBytes = file ? file.size : 1024;
  const mimeType = file ? file.mimetype : 'application/pdf';

  const info = db.prepare(`
    INSERT INTO uploaded_documents (filename, original_name, size_bytes, mime_type, storage_type, tipo_documento, periodo, subject_id, descripcion, uploaded_by)
    VALUES (?, ?, ?, ?, 'Local', ?, ?, ?, ?, ?)
  `).run(filename, originalName, sizeBytes, mimeType, tipo_documento, periodo, subject_id ? Number(subject_id) : null, descripcion, req.user.display_name);
  logAudit(req.user.username, 'UPLOAD', 'Subir Documentos', originalName);
  res.status(201).json({ id: Number(info.lastInsertRowid), filename, original_name: originalName });
});

router.get('/documents/:id/download', requireAuth, (req, res) => {
  const doc = db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(Number(req.params.id));
  if (!doc) return res.status(404).json({ error: 'Documento no encontrado.' });
  const filePath = path.join(UPLOAD_DIR, doc.filename);
  if (fs.existsSync(filePath)) {
    return res.download(filePath, doc.original_name);
  }
  // Fallback for seeded demo document
  res.setHeader('Content-Disposition', `attachment; filename="${doc.original_name}"`);
  res.type('text/plain').send(`IE Juan Bautista Migani - Soporte Documental\nArchivo: ${doc.original_name}\nTipo: ${doc.tipo_documento}\nPeriodo: ${doc.periodo}\nSubido por: ${doc.uploaded_by}\nDescripción: ${doc.descripcion}\n`);
});

router.delete('/documents/:id', requireAuth, (req, res) => {
  const doc = db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(Number(req.params.id));
  if (doc) {
    const filePath = path.join(UPLOAD_DIR, doc.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    db.prepare('DELETE FROM uploaded_documents WHERE id = ?').run(doc.id);
  }
  res.json({ ok: true });
});

// --- Terna de Convivencia ---
router.get('/discipline', requireAuth, (_req, res) => {
  res.json(db.prepare('SELECT * FROM discipline_reports ORDER BY id DESC').all());
});

router.post('/discipline', requireAuth, (req, res) => {
  const { docente_encargado, semana, fecha_envio, sede = 'Principal', estado = 'Enviado', aspectos_positivos = '', aspectos_mejorar = '', compromisos = '', casos_especiales = '' } = req.body || {};
  const info = db.prepare(`
    INSERT INTO discipline_reports (docente_encargado, semana, fecha_envio, sede, estado, aspectos_positivos, aspectos_mejorar, compromisos, casos_especiales)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(docente_encargado || req.user.display_name, semana, fecha_envio || new Date().toISOString().slice(0, 10), sede, estado, aspectos_positivos, aspectos_mejorar, compromisos, casos_especiales);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/discipline/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM discipline_reports WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// --- Justificaciones Inasistencias ---
router.get('/justifications', requireAuth, (req, res) => {
  const { search = '', date = '' } = req.query;
  let sql = 'SELECT * FROM justifications WHERE 1=1';
  const params = [];
  if (req.user.role === 'ESTUDIANTE') {
    sql += ' AND (identificacion = ? OR estudiante_nombre LIKE ?)';
    params.push(req.user.username, `%${req.user.firstname}%`);
  }
  if (search) {
    sql += ' AND (estudiante_nombre LIKE ? OR CAST(id AS TEXT) = ? OR curso LIKE ?)';
    params.push(`%${search}%`, search, `%${search}%`);
  }
  if (date) { sql += ' AND fecha_inicio <= ? AND fecha_fin >= ?'; params.push(date, date); }
  sql += ' ORDER BY id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/justifications', requireAuth, (req, res) => {
  const { estudiante_nombre, identificacion = '', curso, fecha_inicio, fecha_fin, dias = 1, motivo, fecha_autorizacion } = req.body || {};
  const isStudent = req.user.role === 'ESTUDIANTE';
  const estado = isStudent ? 'Pendiente' : 'Autorizada';
  const info = db.prepare(`
    INSERT INTO justifications (estudiante_nombre, identificacion, curso, fecha_inicio, fecha_fin, dias, motivo, fecha_autorizacion, autorizado_por, estado)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    estudiante_nombre || req.user.display_name,
    identificacion || (isStudent ? req.user.username : ''),
    curso || '11° - 01',
    fecha_inicio,
    fecha_fin,
    Number(dias),
    motivo,
    fecha_autorizacion || new Date().toISOString().slice(0, 10),
    isStudent ? 'Por revisar' : req.user.display_name,
    estado
  );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/justifications/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM justifications WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// --- AAE (Acuerdo de Aula) ---
router.get('/aae', requireAuth, (req, res) => {
  const { year = '', cedula = '' } = req.query;
  let sql = 'SELECT * FROM aae_agreements WHERE 1=1';
  const params = [];
  if (year) { sql += " AND strftime('%Y', fecha) = ?"; params.push(year); }
  if (cedula) { sql += ' AND (cedula LIKE ? OR profesor LIKE ?)'; params.push(`%${cedula}%`, `%${cedula}%`); }
  sql += ' ORDER BY id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/aae', requireAuth, (req, res) => {
  const { fecha, cedula, profesor, asignatura, grado, periodo = '1', observaciones = '', acuerdos_texto = '' } = req.body || {};
  const today = new Date().toISOString().slice(0, 10);
  const info = db.prepare(`
    INSERT INTO aae_agreements (fecha, cedula, profesor, asignatura, grado, periodo, observaciones, acuerdos_texto, firmado, fecha_firma)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(fecha || today, cedula || req.user.username, profesor || req.user.display_name, asignatura, grado, periodo, observaciones, acuerdos_texto, today);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/aae/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM aae_agreements WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// --- Actas (Titularidad, Reunión Área, Reuniones Varias, Padres, Comisiones Evaluación) ---
router.get('/actas/:categoria', requireAuth, (req, res) => {
  const { categoria } = req.params;
  const { search = '', fecha = '', grado = '' } = req.query;
  let sql = 'SELECT * FROM actas WHERE categoria = ?';
  const params = [categoria];
  if (search) {
    sql += ' AND (numero_acta LIKE ? OR titulo_area_tipo LIKE ? OR elaboro LIKE ? OR objetivo LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (fecha) { sql += ' AND fecha = ?'; params.push(fecha); }
  if (grado) { sql += ' AND grado = ?'; params.push(grado); }
  sql += ' ORDER BY fecha DESC, id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/actas/:categoria', requireAuth, (req, res) => {
  const { categoria } = req.params;
  const { numero_acta, fecha, titulo_area_tipo, grado = '', periodo = '1', elaboro, objetivo = '', desarrollo = '', compromisos = '', asistentes = '' } = req.body || {};
  const num = numero_acta || `ACT-${Date.now().toString().slice(-4)}`;
  const info = db.prepare(`
    INSERT INTO actas (categoria, numero_acta, fecha, titulo_area_tipo, grado, periodo, elaboro, usuario, objetivo, desarrollo, compromisos, asistentes, firmado)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(categoria, num, fecha || new Date().toISOString().slice(0, 10), titulo_area_tipo, grado, periodo, elaboro || req.user.display_name, req.user.username, objetivo, desarrollo, compromisos, asistentes);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/actas/:categoria/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM actas WHERE id = ? AND categoria = ?').run(Number(req.params.id), req.params.categoria);
  res.json({ ok: true });
});

// --- PIAR & Docente de Apoyo ---
router.get('/piar', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM piar_cases ORDER BY id DESC').all().map((r) => ({
    ...r,
    seguimientos: JSON.parse(r.seguimientos_json || '[]'),
  }));
  res.json(rows);
});

router.post('/piar', requireAuth, (req, res) => {
  const { estudiante_nombre, identificacion = '', anio_lectivo = '2026', grado, grupo = '01', nee, docente_apoyo, entorno = '', ajustes = '', recomendaciones = '', observaciones = '' } = req.body || {};
  const info = db.prepare(`
    INSERT INTO piar_cases (estudiante_nombre, identificacion, anio_lectivo, grado, grupo, nee, docente_apoyo, entorno, ajustes, recomendaciones, observaciones, seguimientos_json, estado)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 'Activo')
  `).run(estudiante_nombre, identificacion, anio_lectivo, grado, grupo, nee, docente_apoyo || req.user.display_name, entorno, ajustes, recomendaciones, observaciones);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.put('/piar/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM piar_cases WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'PIAR no encontrado.' });
  const { entorno, ajustes, recomendaciones, observaciones, estado } = req.body || {};
  db.prepare('UPDATE piar_cases SET entorno=?, ajustes=?, recomendaciones=?, observaciones=?, estado=? WHERE id=?')
    .run(entorno ?? existing.entorno, ajustes ?? existing.ajustes, recomendaciones ?? existing.recomendaciones, observaciones ?? existing.observaciones, estado ?? existing.estado, id);
  res.json({ ok: true });
});

router.post('/piar/:id/seguimiento', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM piar_cases WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Caso PIAR no encontrado.' });
  const seguimientos = JSON.parse(existing.seguimientos_json || '[]');
  seguimientos.unshift({
    fecha: req.body?.fecha || new Date().toISOString().slice(0, 10),
    docente: req.user.display_name,
    detalle: req.body?.detalle || '',
  });
  db.prepare('UPDATE piar_cases SET seguimientos_json = ? WHERE id = ?').run(JSON.stringify(seguimientos), id);
  res.json({ ok: true, seguimientos });
});

router.delete('/piar/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM piar_cases WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// --- Incidentes Docentes ---
router.get('/incidents', requireAuth, (req, res) => {
  const { cedula = '' } = req.query;
  let sql = 'SELECT * FROM teacher_incidents WHERE 1=1';
  const params = [];
  if (['DOCENTE', 'DOCENTE_APOYO'].includes(req.user.role)) {
    // Privacidad: el docente solo ve las incidencias donde está implicado
    sql += ' AND cedula = ?';
    params.push(req.user.username);
  } else if (cedula) {
    sql += ' AND (cedula LIKE ? OR docente_nombre LIKE ?)';
    params.push(`%${cedula}%`, `%${cedula}%`);
  }
  sql += ' ORDER BY id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/incidents', requireAuth, (req, res) => {
  const { fecha, cedula, docente_nombre, sede = 'Principal', tipo_incidente, descripcion, acciones_tomadas = '', estado = 'En Revisión' } = req.body || {};
  const isTeacher = ['DOCENTE', 'DOCENTE_APOYO'].includes(req.user.role);
  const targetCedula = isTeacher ? req.user.username : (cedula || req.user.username);
  const targetNombre = isTeacher ? req.user.display_name : (docente_nombre || req.user.display_name);
  const info = db.prepare(`
    INSERT INTO teacher_incidents (fecha, cedula, docente_nombre, sede, tipo_incidente, descripcion, acciones_tomadas, estado)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(fecha || new Date().toISOString().slice(0, 10), targetCedula, targetNombre, sede, tipo_incidente, descripcion, acciones_tomadas, estado);
  logAudit(req.user.username, 'CREATE_INCIDENT', 'Incidentes Docentes', `${targetCedula} - ${tipo_incidente}`);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.put('/incidents/:id', requireAuth, requireRole('ADMIN', 'DIRECTIVO'), (req, res) => {
  const id = Number(req.params.id);
  db.prepare('UPDATE teacher_incidents SET estado = ?, acciones_tomadas = COALESCE(?, acciones_tomadas) WHERE id = ?')
    .run(req.body?.estado || 'Resuelto', req.body?.acciones_tomadas ?? null, id);
  logAudit(req.user.username, 'UPDATE_INCIDENT', 'Incidentes Docentes', `ID ${id} -> ${req.body?.estado || 'Resuelto'}`);
  res.json({ ok: true });
});

router.delete('/incidents/:id', requireAuth, requireRole('ADMIN', 'DIRECTIVO'), (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM teacher_incidents WHERE id = ?').run(id);
  logAudit(req.user.username, 'DELETE_INCIDENT', 'Incidentes Docentes', `ID ${id}`);
  res.json({ ok: true });
});

// --- Permisos Docentes ---
router.get('/permissions', requireAuth, (req, res) => {
  const { cedula = '', estado = '' } = req.query;
  let sql = 'SELECT * FROM teacher_permissions WHERE 1=1';
  const params = [];
  if (['DOCENTE', 'DOCENTE_APOYO'].includes(req.user.role)) {
    sql += ' AND cedula = ?';
    params.push(req.user.username);
  } else if (cedula) {
    sql += ' AND (cedula LIKE ? OR nombres LIKE ?)';
    params.push(`%${cedula}%`, `%${cedula}%`);
  }
  if (estado) { sql += ' AND estado = ?'; params.push(estado); }
  sql += ' ORDER BY id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/permissions', requireAuth, (req, res) => {
  const { cedula, nombres, cargo, motivo, duracion, desde, hora_inicio, hora_fin, observaciones = '' } = req.body || {};
  const radicado = `PERM-2026-${Math.floor(100 + Math.random() * 900)}`;
  const info = db.prepare(`
    INSERT INTO teacher_permissions (radicado, fecha_solicitud, cedula, nombres, cargo, motivo, duracion, desde, hora_inicio, hora_fin, observaciones, estado)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente')
  `).run(radicado, new Date().toISOString().slice(0, 10), cedula || req.user.username, nombres || req.user.display_name, cargo || req.user.cargo, motivo, duracion, desde, hora_inicio, hora_fin, observaciones);
  res.status(201).json({ id: Number(info.lastInsertRowid), radicado });
});

router.put('/permissions/:id/decision', requireAuth, (req, res) => {
  if (!['ADMIN', 'DIRECTIVO'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Solo Dirección o Administración puede aprobar o negar permisos.' });
  }
  const { estado, justificacion_respuesta = '' } = req.body || {};
  if (!['Aprobado', 'Negado', 'Pendiente'].includes(estado)) {
    return res.status(400).json({ error: 'Estado inválido.' });
  }
  db.prepare('UPDATE teacher_permissions SET estado = ?, justificacion_respuesta = ? WHERE id = ?').run(estado, justificacion_respuesta, Number(req.params.id));
  logAudit(req.user.username, `PERMISSION_${estado.toUpperCase()}`, 'Permisos Docentes', `ID ${req.params.id}`);
  res.json({ ok: true });
});

router.delete('/permissions/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM teacher_permissions WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// --- Incapacidades / Licencias ---
router.get('/leaves', requireAuth, (req, res) => {
  const { anio = '' } = req.query;
  let sql = 'SELECT * FROM teacher_leaves WHERE 1=1';
  const params = [];
  if (anio) { sql += ' AND anio = ?'; params.push(anio); }
  sql += ' ORDER BY id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/leaves', requireAuth, (req, res) => {
  const { anio = '2026', nombres, cargo, motivo, duracion, desde, hasta, observaciones = '' } = req.body || {};
  const info = db.prepare(`
    INSERT INTO teacher_leaves (fecha_solicitud, anio, nombres, cargo, motivo, duracion, desde, hasta, observaciones, usuario)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(new Date().toISOString().slice(0, 10), anio, nombres || req.user.display_name, cargo || req.user.cargo, motivo, duracion, desde, hasta, observaciones, req.user.username);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/leaves/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM teacher_leaves WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// --- Formatos Atención a Padres ---
router.get('/attentions', requireAuth, (req, res) => {
  const { fecha = '', profesor = '' } = req.query;
  let sql = 'SELECT * FROM parent_attentions WHERE 1=1';
  const params = [];
  if (fecha) { sql += ' AND fecha = ?'; params.push(fecha); }
  if (profesor) { sql += ' AND profesor LIKE ?'; params.push(`%${profesor}%`); }
  sql += ' ORDER BY fecha DESC, id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/attentions', requireAuth, (req, res) => {
  const { fecha, hora = '08:00', profesor, estudiante, acudiente, grado, motivo, acuerdos = '' } = req.body || {};
  const info = db.prepare(`
    INSERT INTO parent_attentions (fecha, hora, profesor, estudiante, acudiente, grado, motivo, acuerdos)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(fecha || new Date().toISOString().slice(0, 10), hora, (profesor || req.user.display_name).toUpperCase(), estudiante.toUpperCase(), acudiente.toUpperCase(), grado, motivo, acuerdos);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/attentions/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM parent_attentions WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// --- Autorizaciones Uso de Imágenes ---
router.get('/image-auth', requireAuth, (req, res) => {
  const { grado = '', search = '' } = req.query;
  let sql = 'SELECT * FROM image_authorizations WHERE 1=1';
  const params = [];
  if (grado) { sql += ' AND grado = ?'; params.push(grado); }
  if (search) { sql += ' AND (estudiante LIKE ? OR acudiente LIKE ? OR documento_estudiante LIKE ?)'; params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
  sql += ' ORDER BY id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/image-auth', requireAuth, (req, res) => {
  const { fecha, estudiante, documento_estudiante, grado, acudiente, documento_acudiente, autoriza = 'Sí', observaciones = '' } = req.body || {};
  const info = db.prepare(`
    INSERT INTO image_authorizations (fecha, estudiante, documento_estudiante, grado, acudiente, documento_acudiente, autoriza, observaciones)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(fecha || new Date().toISOString().slice(0, 10), estudiante.toUpperCase(), documento_estudiante, grado, acudiente.toUpperCase(), documento_acudiente, autoriza, observaciones);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/image-auth/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM image_authorizations WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// --- Evaluación Desempeño 1278 ---
// --- Evaluación Desempeño 1278 (Autoevaluación + Evidencias por Link/Archivo + Validación Rector/Coordinador) ---
const evalStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = (file.originalname.split('.').pop() || 'pdf').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    cb(null, `eval1278_${Date.now()}.${ext}`);
  },
});
const evalUpload = multer({ storage: evalStorage, limits: { fileSize: 10 * 1024 * 1024 } });

function evalLevel(score) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) return 'Pendiente';
  const n = Number(score);
  if (n >= 90) return 'Sobresaliente';
  if (n >= 60) return 'Satisfactorio';
  return 'No Satisfactorio';
}

router.get('/evaluations', requireAuth, (req, res) => {
  const { anio = '', docente_cedula = '', estado = '' } = req.query;
  const isTeacher = ['DOCENTE', 'DOCENTE_APOYO'].includes(req.user.role);
  let sql = 'SELECT * FROM performance_evaluations WHERE 1=1';
  const params = [];
  if (isTeacher) {
    sql += ' AND docente_cedula = ?';
    params.push(req.user.username);
  } else if (docente_cedula) {
    sql += ' AND (docente_cedula LIKE ? OR docente_nombre LIKE ?)';
    params.push(`%${docente_cedula}%`, `%${docente_cedula}%`);
  }
  if (anio) { sql += ' AND anio = ?'; params.push(anio); }
  if (estado) { sql += ' AND estado = ?'; params.push(estado); }
  sql += ' ORDER BY anio DESC, docente_nombre ASC, id DESC';
  const rows = db.prepare(sql).all(...params);
  res.json(rows);
});

router.get('/evaluations/summary', requireAuth, (req, res) => {
  const isTeacher = ['DOCENTE', 'DOCENTE_APOYO'].includes(req.user.role);
  const { anio = '' } = req.query;
  let sql = 'SELECT * FROM performance_evaluations WHERE 1=1';
  const params = [];
  if (isTeacher) {
    sql += ' AND docente_cedula = ?';
    params.push(req.user.username);
  }
  if (anio) { sql += ' AND anio = ?'; params.push(anio); }
  const rows = db.prepare(sql).all(...params);

  const byTeacher = new Map();
  for (const r of rows) {
    const key = `${r.anio}|${r.docente_cedula}`;
    if (!byTeacher.has(key)) {
      byTeacher.set(key, {
        anio: r.anio,
        docente_cedula: r.docente_cedula,
        docente_nombre: r.docente_nombre,
        cargo: r.cargo,
        total_competencias: 0,
        validadas: 0,
        auto_sum: 0,
        auto_cnt: 0,
        final_sum: 0,
        final_cnt: 0,
      });
    }
    const g = byTeacher.get(key);
    g.total_competencias++;
    if (r.autoevaluacion_puntaje !== null && r.autoevaluacion_puntaje !== undefined && r.autoevaluacion_puntaje !== '') {
      g.auto_sum += Number(r.autoevaluacion_puntaje);
      g.auto_cnt++;
    }
    if (r.estado === 'Validada' || r.estado === 'Evaluado') {
      g.validadas++;
      if (r.puntaje !== null && r.puntaje !== undefined) {
        g.final_sum += Number(r.puntaje);
        g.final_cnt++;
      }
    }
  }

  const summary = Array.from(byTeacher.values()).map((g) => {
    const promedio_auto = g.auto_cnt ? Number((g.auto_sum / g.auto_cnt).toFixed(2)) : null;
    const promedio_final = g.final_cnt ? Number((g.final_sum / g.final_cnt).toFixed(2)) : null;
    return {
      anio: g.anio,
      docente_cedula: g.docente_cedula,
      docente_nombre: g.docente_nombre,
      cargo: g.cargo,
      total_competencias: g.total_competencias,
      validadas: g.validadas,
      pendientes: g.total_competencias - g.validadas,
      promedio_auto,
      promedio_final,
      nivel_final: evalLevel(promedio_final),
    };
  });

  res.json(summary);
});

router.post('/evaluations', requireAuth, evalUpload.single('archivo'), (req, res) => {
  const {
    anio = '2026',
    docente_cedula,
    docente_nombre,
    cargo,
    competencia,
    evidencia = '',
    evidencia_url = '',
    autoevaluacion_puntaje,
    autoevaluacion_justificacion = '',
    observaciones = '',
  } = req.body || {};

  if (!competencia) {
    return res.status(400).json({ error: 'Debes seleccionar una competencia.' });
  }
  const hasEvidence = String(evidencia || '').trim() || String(evidencia_url || '').trim() || Boolean(req.file);
  if (!hasEvidence) {
    return res.status(400).json({ error: 'Agrega un enlace de evidencia, descripción o archivo adjunto.' });
  }

  const isTeacher = ['DOCENTE', 'DOCENTE_APOYO'].includes(req.user.role);
  const targetCedula = isTeacher ? req.user.username : (docente_cedula || req.user.username);
  const targetNombre = isTeacher ? req.user.display_name : (docente_nombre || req.user.display_name);
  const targetCargo = cargo || req.user.cargo || 'Docente Aula 1278';

  const autoScore =
    autoevaluacion_puntaje !== undefined && autoevaluacion_puntaje !== '' && autoevaluacion_puntaje !== null
      ? Math.min(100, Math.max(0, Number(autoevaluacion_puntaje)))
      : null;

  const archivoUrl = req.file ? `/uploads/${req.file.filename}` : '';
  const archivoNombre = req.file ? req.file.originalname : '';

  const info = db.prepare(`
    INSERT INTO performance_evaluations (
      anio, docente_cedula, docente_nombre, cargo, competencia,
      evidencia, evidencia_url, archivo_url, archivo_nombre,
      autoevaluacion_puntaje, autoevaluacion_justificacion,
      puntaje, observaciones, estado, fecha
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'Pendiente Validación', ?)
  `).run(
    anio,
    targetCedula,
    targetNombre,
    targetCargo,
    competencia,
    String(evidencia || '').trim() || String(evidencia_url || '').trim() || archivoNombre,
    String(evidencia_url || '').trim(),
    archivoUrl,
    archivoNombre,
    autoScore,
    String(autoevaluacion_justificacion || '').trim(),
    String(observaciones || '').trim(),
    new Date().toISOString().slice(0, 10)
  );

  logAudit(req.user.username, 'CREATE_EVAL_1278', 'Evaluación 1278', `${targetCedula} - ${competencia}`);
  res.status(201).json({ id: Number(info.lastInsertRowid), archivo_url: archivoUrl, archivo_nombre: archivoNombre });
});

router.put('/evaluations/:id/evaluate', requireAuth, requireRole('ADMIN', 'DIRECTIVO'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM performance_evaluations WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Registro no encontrado.' });

  const puntaje = Number(req.body?.puntaje);
  if (Number.isNaN(puntaje) || puntaje < 0 || puntaje > 100) {
    return res.status(400).json({ error: 'La valoración final debe estar entre 0 y 100.' });
  }
  const estado = req.body?.estado === 'Requiere Ajustes' ? 'Requiere Ajustes' : 'Validada';
  const observaciones = req.body?.observaciones ?? existing.observaciones ?? '';

  db.prepare(`
    UPDATE performance_evaluations
    SET puntaje = ?, observaciones = ?, estado = ?, evaluado_por = ?, fecha_evaluacion = ?
    WHERE id = ?
  `).run(puntaje, observaciones, estado, req.user.display_name, new Date().toISOString().slice(0, 10), id);

  logAudit(req.user.username, 'EVALUATE_1278', 'Evaluación 1278', `ID ${id} -> ${puntaje} (${estado})`);
  res.json({ ok: true, puntaje, estado, nivel: evalLevel(puntaje) });
});

router.delete('/evaluations/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM performance_evaluations WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Registro no encontrado.' });

  const isEvaluator = ['ADMIN', 'DIRECTIVO'].includes(req.user.role);
  if (!isEvaluator) {
    if (existing.docente_cedula !== req.user.username || existing.estado === 'Validada') {
      return res.status(403).json({ error: 'No tienes permiso para eliminar esta evaluación.' });
    }
  }
  db.prepare('DELETE FROM performance_evaluations WHERE id = ?').run(id);
  logAudit(req.user.username, 'DELETE_EVAL_1278', 'Evaluación 1278', `ID ${id}`);
  res.json({ ok: true });
});

// --- Proceso Electoral ---
router.get('/elections', requireAuth, (_req, res) => {
  const elections = db.prepare('SELECT * FROM elections ORDER BY id DESC').all();
  const candidates = db.prepare('SELECT * FROM election_candidates ORDER BY tarjeton_num ASC').all();
  const stats = db.prepare('SELECT * FROM election_grade_stats').all();
  res.json(elections.map((e) => ({
    ...e,
    candidates: candidates.filter((c) => c.election_id === e.id),
    grade_stats: stats.filter((s) => s.election_id === e.id),
  })));
});

router.post('/elections', requireAuth, (req, res) => {
  const { titulo, cargo, anio = '2026', fecha_inicio, fecha_fin, total_habilitados = 775 } = req.body || {};
  const info = db.prepare(`
    INSERT INTO elections (titulo, cargo, anio, estado, fecha_inicio, fecha_fin, total_habilitados)
    VALUES (?, ?, ?, 'Activa', ?, ?, ?)
  `).run(titulo, cargo, anio, fecha_inicio, fecha_fin, Number(total_habilitados));
  const electionId = Number(info.lastInsertRowid);
  db.prepare(`INSERT INTO election_candidates (election_id, nombre, grado, tarjeton_num, propuesta, votos) VALUES (?, 'VOTO EN BLANCO', 'Institucional', '00', 'Voto en blanco reglamentario', 0)`).run(electionId);
  for (const [g, h] of [['Transición - 3°', 160], ['4° - 5°', 135], ['6° - 7°', 145], ['8° - 9°', 170], ['10° - 11°', 165]]) {
    db.prepare('INSERT INTO election_grade_stats (election_id, grado, habilitados, votos_emitidos) VALUES (?, ?, ?, 0)').run(electionId, g, h);
  }
  res.status(201).json({ id: electionId });
});

router.post('/elections/:id/candidates', requireAuth, (req, res) => {
  const electionId = Number(req.params.id);
  const { nombre, grado, tarjeton_num, propuesta = '' } = req.body || {};
  const info = db.prepare('INSERT INTO election_candidates (election_id, nombre, grado, tarjeton_num, propuesta, votos) VALUES (?, ?, ?, ?, ?, 0)').run(electionId, nombre.toUpperCase(), grado, tarjeton_num, propuesta);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.post('/elections/:id/vote', requireAuth, (req, res) => {
  const electionId = Number(req.params.id);
  const { candidate_id, grado_grupo = '10° - 11°' } = req.body || {};
  if (req.user.role === 'ESTUDIANTE') {
    const already = db.prepare('SELECT id FROM student_votes WHERE election_id = ? AND username = ?').get(electionId, req.user.username);
    if (already) {
      return res.status(409).json({ error: 'Ya ejerciste tu derecho al voto en esta elección.' });
    }
    db.prepare('INSERT INTO student_votes (election_id, username, candidate_id) VALUES (?, ?, ?)').run(electionId, req.user.username, Number(candidate_id));
  }
  db.prepare('UPDATE election_candidates SET votos = votos + 1 WHERE id = ? AND election_id = ?').run(Number(candidate_id), electionId);
  db.prepare('UPDATE election_grade_stats SET votos_emitidos = votos_emitidos + 1 WHERE election_id = ? AND grado = ?').run(electionId, grado_grupo);
  res.json({ ok: true });
});

router.put('/elections/:id/toggle', requireAuth, (req, res) => {
  const el = db.prepare('SELECT estado FROM elections WHERE id = ?').get(Number(req.params.id));
  if (!el) return res.status(404).json({ error: 'Elección no encontrada.' });
  const next = el.estado === 'Activa' ? 'Finalizada' : 'Activa';
  db.prepare('UPDATE elections SET estado = ? WHERE id = ?').run(next, Number(req.params.id));
  res.json({ ok: true, estado: next });
});

// --- Misión Excelencia (ICFES) ---
router.get('/icfes', requireAuth, (_req, res) => {
  const questions = db.prepare('SELECT * FROM icfes_questions ORDER BY id DESC').all();
  const exams = db.prepare('SELECT * FROM icfes_exams ORDER BY id DESC').all().map((ex) => ({
    ...ex,
    question_ids: JSON.parse(ex.question_ids_json || '[]'),
  }));
  const results = db.prepare('SELECT r.*, e.titulo AS exam_titulo FROM icfes_results r JOIN icfes_exams e ON e.id = r.exam_id ORDER BY r.id DESC').all();
  res.json({ questions, exams, results });
});

router.post('/icfes/questions', requireAuth, (req, res) => {
  const { area, competencia, grado = '11°', enunciado, opcion_a, opcion_b, opcion_c, opcion_d, respuesta_correcta } = req.body || {};
  const info = db.prepare(`
    INSERT INTO icfes_questions (area, competencia, grado, enunciado, opcion_a, opcion_b, opcion_c, opcion_d, respuesta_correcta, docente)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(area, competencia, grado, enunciado, opcion_a, opcion_b, opcion_c, opcion_d, respuesta_correcta, req.user.display_name);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.post('/icfes/exams', requireAuth, (req, res) => {
  const { titulo, area, grado = '11°', question_ids = [], duracion_min = 60 } = req.body || {};
  const info = db.prepare(`
    INSERT INTO icfes_exams (titulo, area, grado, question_ids_json, duracion_min, created_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(titulo, area, grado, JSON.stringify(question_ids), Number(duracion_min), req.user.display_name);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.post('/icfes/exams/:id/submit', requireAuth, (req, res) => {
  const examId = Number(req.params.id);
  const { estudiante_nombre, identificacion, answers = {} } = req.body || {};
  const exam = db.prepare('SELECT * FROM icfes_exams WHERE id = ?').get(examId);
  if (!exam) return res.status(404).json({ error: 'Prueba no encontrada.' });
  const qIds = JSON.parse(exam.question_ids_json || '[]');
  let score = 0;
  for (const qId of qIds) {
    const q = db.prepare('SELECT respuesta_correcta FROM icfes_questions WHERE id = ?').get(Number(qId));
    if (q && answers[qId] === q.respuesta_correcta) score++;
  }
  db.prepare(`
    INSERT INTO icfes_results (exam_id, estudiante_nombre, identificacion, puntaje, total_preguntas, fecha)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(examId, estudiante_nombre || req.user.display_name, identificacion || req.user.username, score, qIds.length, new Date().toISOString().slice(0, 10));
  res.json({ ok: true, puntaje: score, total: qIds.length });
});

// --- Solicitudes de Cupo ---
router.get('/cupos', requireAuth, (req, res) => {
  const { nombre = '', estado = '', grado = '', anio = '' } = req.query;
  let sql = 'SELECT * FROM seat_requests WHERE 1=1';
  const params = [];
  if (nombre) { sql += ' AND (estudiante LIKE ? OR documento LIKE ?)'; params.push(`%${nombre}%`, `%${nombre}%`); }
  if (estado) { sql += ' AND estado = ?'; params.push(estado); }
  if (grado) { sql += ' AND grado = ?'; params.push(grado); }
  if (anio) { sql += ' AND anio_lectivo = ?'; params.push(anio); }
  sql += ' ORDER BY id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/cupos', requireAuth, (req, res) => {
  const { estudiante, documento, grado, anio_lectivo = '2026', acudiente, telefono, tiene_boletin = 1, observaciones = '' } = req.body || {};
  const info = db.prepare(`
    INSERT INTO seat_requests (estudiante, documento, grado, anio_lectivo, acudiente, telefono, fecha_solicitud, estado, tiene_boletin, observaciones)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Pendiente', ?, ?)
  `).run(estudiante.toUpperCase(), documento, grado, anio_lectivo, acudiente.toUpperCase(), telefono, new Date().toISOString().slice(0, 10), tiene_boletin ? 1 : 0, observaciones);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.put('/cupos/:id/status', requireAuth, (req, res) => {
  const { estado, observaciones } = req.body || {};
  db.prepare('UPDATE seat_requests SET estado = ?, observaciones = COALESCE(?, observaciones) WHERE id = ?').run(estado, observaciones ?? null, Number(req.params.id));
  res.json({ ok: true });
});

router.delete('/cupos/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM seat_requests WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

module.exports = router;
