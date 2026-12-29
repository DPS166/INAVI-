const express = require('express');
const multer = require('multer');
const { db, UPLOAD_DIR, hashPassword, verifyPassword } = require('../db');
const { COOKIE_NAME, signToken, requireAuth, requireRole, logAudit, isTeacherScoped, teacherHasAssignment } = require('../auth');

const router = express.Router();

const logoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = (file.originalname.split('.').pop() || 'png').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    cb(null, `school_logo_${Date.now()}.${ext}`);
  },
});
const logoUpload = multer({ storage: logoStorage, limits: { fileSize: 5 * 1024 * 1024 } });

const noveltyStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = (file.originalname.split('.').pop() || 'pdf').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    cb(null, `novedad_${Date.now()}.${ext}`);
  },
});
const noveltyUpload = multer({ storage: noveltyStorage, limits: { fileSize: 10 * 1024 * 1024 } });

const calcDesempeno = (n) => (n >= 4.6 ? 'Superior' : n >= 4.0 ? 'Alto' : n >= 3.0 ? 'Básico' : 'Bajo');

// --- Public Config & Health ---
router.get('/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

router.get('/public/config', (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const cfg = {};
  for (const r of rows) cfg[r.key] = r.value;
  res.json(cfg);
});

// --- Auth ---
router.post('/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Ingresa usuario y contraseña.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(String(username).trim());
  if (!user || !user.active || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
  }
  const token = signToken({ userId: user.id, role: user.role, exp: Date.now() + 1000 * 60 * 60 * 12 });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE === 'true',
    maxAge: 1000 * 60 * 60 * 12,
  });
  logAudit(user.username, 'LOGIN', 'Autenticación', `Inicio de sesión (${user.role})`);
  const { password_hash, ...safeUser } = user;
  res.json({ user: safeUser });
});

router.post('/auth/logout', (req, res) => {
  res.clearCookie(COOKIE_NAME);
  res.json({ ok: true });
});

router.post('/auth/forgot-password', (req, res) => {
  const { identifier } = req.body || {};
  if (!identifier) {
    return res.status(400).json({ error: 'Ingresa tu usuario o correo electrónico.' });
  }
  const user = db.prepare('SELECT username, email, display_name FROM users WHERE username = ? OR email = ?').get(String(identifier).trim(), String(identifier).trim());
  logAudit(String(identifier).trim(), 'PASSWORD_RECOVERY', 'Autenticación', user ? 'Solicitud procesada en modo local' : 'Solicitud no encontrada');
  res.json({
    ok: true,
    message: user
      ? `Solicitud registrada para ${user.display_name}. En modo local, solicita al administrador restablecer tu clave desde Gestión de Usuarios.`
      : 'Si la cuenta existe, se enviaron las instrucciones de recuperación.',
  });
});

router.get('/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// --- Portal Boletines (Public lookup by student document) ---
router.get('/public/boletines/:documento', (req, res) => {
  const doc = String(req.params.documento || '').trim();
  const anio = String(req.query.anio || '2026');
  const periodo = String(req.query.periodo || '1');
  const student = db.prepare('SELECT * FROM students WHERE identificacion = ?').get(doc);
  if (!student) {
    return res.status(404).json({ error: 'No se encontró un estudiante matriculado con ese número de documento.' });
  }
  const grades = db.prepare(`
    SELECT g.*, s.nombre AS asignatura, s.area, s.intensidad_horaria
    FROM grades_records g
    JOIN subjects s ON s.id = g.subject_id
    WHERE g.student_id = ? AND g.anio_lectivo = ? AND g.periodo = ?
    ORDER BY s.nombre ASC
  `).all(student.id, anio, periodo);

  const avg = grades.length
    ? Number((grades.reduce((acc, g) => acc + Number(g.nota_final || 0), 0) / grades.length).toFixed(2))
    : 0;

  res.json({
    student: { ...student, acudientes: JSON.parse(student.acudientes_json || '[]') },
    anio,
    periodo,
    promedio: avg,
    desempeno_general: grades.length ? calcDesempeno(avg) : 'Sin calificaciones',
    grades,
  });
});

// --- Dashboard Summary & Badges ---
router.get('/dashboard/summary', requireAuth, (req, res) => {
  const isTeacher = ['DOCENTE', 'DOCENTE_APOYO'].includes(req.user.role);
  const permisosPendientes = isTeacher
    ? db.prepare("SELECT COUNT(*) AS c FROM teacher_permissions WHERE estado = 'Pendiente' AND cedula = ?").get(req.user.username).c
    : db.prepare("SELECT COUNT(*) AS c FROM teacher_permissions WHERE estado = 'Pendiente'").get().c;
  const incidentesPendientes = isTeacher
    ? db.prepare("SELECT COUNT(*) AS c FROM teacher_incidents WHERE estado != 'Resuelto' AND cedula = ?").get(req.user.username).c
    : db.prepare("SELECT COUNT(*) AS c FROM teacher_incidents WHERE estado != 'Resuelto'").get().c;
  const talentoPermisosBadge = permisosPendientes + incidentesPendientes;
  const cuposPendientes = isTeacher
    ? 0
    : db.prepare("SELECT COUNT(*) AS c FROM seat_requests WHERE estado = 'Pendiente'").get().c;
  const docSeen = db.prepare("SELECT last_seen_at FROM user_read_state WHERE user_id = ? AND key = 'documents_seen'").get(req.user.id);
  const documentosNuevos = docSeen
    ? db.prepare('SELECT COUNT(*) AS c FROM uploaded_documents WHERE datetime(created_at) > datetime(?)').get(docSeen.last_seen_at).c
    : db.prepare("SELECT COUNT(*) AS c FROM uploaded_documents WHERE datetime(created_at) >= datetime('now', '-7 days')").get().c;
  const justSeen = db.prepare("SELECT last_seen_at FROM user_read_state WHERE user_id = ? AND key = 'justifications_seen'").get(req.user.id);
  const justificacionesPendientes = justSeen
    ? db.prepare('SELECT COUNT(*) AS c FROM justifications WHERE datetime(created_at) > datetime(?)').get(justSeen.last_seen_at).c
    : db.prepare("SELECT COUNT(*) AS c FROM justifications WHERE estado = 'Pendiente'").get().c;
  const novedadesPendientes = isTeacher
    ? db
        .prepare("SELECT COUNT(*) AS c FROM grade_novelties WHERE estado = 'Pendiente' AND (docente_username = ? OR docente = ?)")
        .get(req.user.username, req.user.display_name).c
    : db.prepare("SELECT COUNT(*) AS c FROM grade_novelties WHERE estado = 'Pendiente'").get().c;
  const estudiantesActivos = db.prepare("SELECT COUNT(*) AS c FROM students WHERE estado = 'Activo'").get().c;
  const docentesActivos = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role IN ('DOCENTE', 'DOCENTE_APOYO') AND active = 1").get().c;
  const asignaturasTotal = db.prepare('SELECT COUNT(*) AS c FROM subjects').get().c;
  const mensajesNoLeidos = db.prepare('SELECT COUNT(*) AS c FROM scholar_messages WHERE leido = 0').get().c;
  const piarActivos = db.prepare("SELECT COUNT(*) AS c FROM piar_cases WHERE estado = 'Activo'").get().c;
  const eleccionesActivas = db.prepare("SELECT COUNT(*) AS c FROM elections WHERE estado = 'Activa'").get().c;
  const firmaRegistrada = Boolean(req.user.signature_data && req.user.signature_data.length > 20);

  res.json({
    permisosPendientes,
    incidentesPendientes,
    talentoPermisosBadge,
    cuposPendientes,
    documentosNuevos,
    justificacionesPendientes,
    novedadesPendientes,
    estudiantesActivos,
    docentesActivos,
    asignaturasTotal,
    mensajesNoLeidos,
    piarActivos,
    eleccionesActivas,
    firmaRegistrada,
    gruposActivos: 29,
  });
});

router.post('/notifications/mark-seen', requireAuth, (req, res) => {
  const key = String(req.body?.key || '').trim();
  const allowedKeys = new Set(['documents_seen', 'justifications_seen']);
  if (!allowedKeys.has(key)) {
    return res.status(400).json({ error: 'Clave de notificación no válida.' });
  }
  db.prepare(`
    INSERT INTO user_read_state (user_id, key, last_seen_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(user_id, key) DO UPDATE SET last_seen_at = datetime('now')
  `).run(req.user.id, key);
  res.json({ ok: true });
});

// --- Profile & Signature ---
router.post('/profile/signature', requireAuth, (req, res) => {
  const { signatureData } = req.body || {};
  db.prepare('UPDATE users SET signature_data = ? WHERE id = ?').run(signatureData || '', req.user.id);
  logAudit(req.user.username, signatureData ? 'SAVE_SIGNATURE' : 'CLEAR_SIGNATURE', 'Registrar Firma', 'Actualización de firma digital');
  res.json({ ok: true, signature_data: signatureData || '' });
});

router.put('/profile/account', requireAuth, (req, res) => {
  const { firstname, lastname, email, phone, password } = req.body || {};
  const fn = String(firstname || req.user.firstname).trim();
  const ln = String(lastname || req.user.lastname).trim();
  const display = `${fn} ${ln}`.trim();
  db.prepare('UPDATE users SET firstname = ?, lastname = ?, display_name = ?, email = ?, phone = ? WHERE id = ?')
    .run(fn, ln, display, email ?? req.user.email, phone ?? req.user.phone, req.user.id);
  if (password && String(password).trim().length >= 4) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(String(password).trim()), req.user.id);
  }
  logAudit(req.user.username, 'UPDATE_ACCOUNT', 'Configuración', 'Actualización de perfil');
  const updated = db.prepare('SELECT id, username, role, firstname, lastname, display_name, cargo, sede, email, phone, signature_data, active FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: updated });
});

// --- Settings ---
router.get('/settings', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const cfg = {};
  for (const r of rows) cfg[r.key] = r.value;
  res.json(cfg);
});

router.put('/settings', requireAuth, requireRole('ADMIN'), (req, res) => {
  const updates = req.body || {};
  const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const [k, v] of Object.entries(updates)) {
    upsert.run(k, String(v ?? ''));
  }
  logAudit(req.user.username, 'UPDATE_SETTINGS', 'Configuración', 'Parámetros institucionales y tema actualizados');
  res.json({ ok: true });
});

router.post('/settings/logo', requireAuth, requireRole('ADMIN'), logoUpload.single('logo'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Selecciona una imagen válida (PNG, JPG, SVG o WEBP).' });
  }
  const logoUrl = `/uploads/${req.file.filename}`;
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run('institution_logo_url', logoUrl);
  logAudit(req.user.username, 'UPLOAD_LOGO', 'Identidad Institucional', logoUrl);
  res.json({ ok: true, institution_logo_url: logoUrl });
});

// --- Users (Fixes HTTP 500 on manage_user.php) ---
router.get('/users', requireAuth, (req, res) => {
  const { search = '', role = '' } = req.query;
  let sql = `SELECT id, username, role, firstname, lastname, display_name, cargo, sede, email, phone, active, created_at,
             CASE WHEN length(signature_data) > 20 THEN 1 ELSE 0 END AS has_signature
             FROM users WHERE 1=1`;
  const params = [];
  if (search) {
    sql += ' AND (username LIKE ? OR display_name LIKE ? OR email LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (role) {
    sql += ' AND role = ?';
    params.push(role);
  }
  sql += ' ORDER BY id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/users', requireAuth, requireRole('ADMIN'), (req, res) => {
  const { username, password, role = 'DOCENTE', firstname, lastname, cargo = 'Docente', sede = 'Principal', email = '', phone = '' } = req.body || {};
  if (!username || !firstname || !lastname) {
    return res.status(400).json({ error: 'Usuario, nombres y apellidos son obligatorios.' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(String(username).trim());
  if (existing) {
    return res.status(409).json({ error: 'Ya existe un usuario con esa identificación.' });
  }
  const display = `${String(firstname).trim()} ${String(lastname).trim()}`;
  const info = db.prepare(`
    INSERT INTO users (username, password_hash, role, firstname, lastname, display_name, cargo, sede, email, phone, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(String(username).trim(), hashPassword(password || username), role, String(firstname).trim(), String(lastname).trim(), display, cargo, sede, email, phone);
  logAudit(req.user.username, 'CREATE_USER', 'Gestión de Usuarios', `Usuario ${username} (${role})`);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.put('/users/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
  const id = Number(req.params.id);
  const { role, firstname, lastname, cargo, sede, email, phone, active, password } = req.body || {};
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Usuario no encontrado.' });
  const fn = String(firstname ?? existing.firstname).trim();
  const ln = String(lastname ?? existing.lastname).trim();
  db.prepare(`
    UPDATE users SET role = ?, firstname = ?, lastname = ?, display_name = ?, cargo = ?, sede = ?, email = ?, phone = ?, active = ?
    WHERE id = ?
  `).run(role ?? existing.role, fn, ln, `${fn} ${ln}`, cargo ?? existing.cargo, sede ?? existing.sede, email ?? existing.email, phone ?? existing.phone, active !== undefined ? (active ? 1 : 0) : existing.active, id);
  if (password && String(password).trim().length >= 4) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(String(password).trim()), id);
  }
  logAudit(req.user.username, 'UPDATE_USER', 'Gestión de Usuarios', `ID ${id}`);
  res.json({ ok: true });
});

router.delete('/users/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) {
    return res.status(400).json({ error: 'No puedes eliminar tu propio usuario activo.' });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  logAudit(req.user.username, 'DELETE_USER', 'Gestión de Usuarios', `ID ${id}`);
  res.json({ ok: true });
});

// --- Students ---
router.get('/students', requireAuth, (req, res) => {
  const { anio = '', grado = '', grupo = '', search = '', sede = '' } = req.query;
  let sql = 'SELECT * FROM students WHERE 1=1';
  const params = [];
  if (anio) { sql += ' AND anio_lectivo = ?'; params.push(anio); }
  if (grado) { sql += ' AND grado = ?'; params.push(grado); }
  if (grupo) { sql += ' AND grupo = ?'; params.push(grupo); }
  if (sede) { sql += ' AND sede = ?'; params.push(sede); }
  if (search) {
    sql += ' AND (identificacion LIKE ? OR nombre LIKE ? OR apellido LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (isTeacherScoped(req.user)) {
    sql += ' AND EXISTS (SELECT 1 FROM teacher_assignments ta WHERE ta.user_id = ? AND ta.grado = students.grado AND ta.grupo = students.grupo)';
    params.push(req.user.id);
  }
  sql += ' ORDER BY grado ASC, grupo ASC, apellido ASC';
  const rows = db.prepare(sql).all(...params).map((r) => ({
    ...r,
    acudientes: JSON.parse(r.acudientes_json || '[]'),
  }));
  res.json(rows);
});

router.post('/students', requireAuth, (req, res) => {
  const { identificacion, nombre, apellido, anio_lectivo = '2026', grado, grupo = '01', especialidad = 'Académica', sede = 'Principal', estado = 'Activo', acudientes = [] } = req.body || {};
  if (!identificacion || !nombre || !apellido || !grado) {
    return res.status(400).json({ error: 'Identificación, nombre, apellido y grado son obligatorios.' });
  }
  const exists = db.prepare('SELECT id FROM students WHERE identificacion = ?').get(String(identificacion).trim());
  if (exists) return res.status(409).json({ error: 'Ya existe un estudiante con esa identificación.' });

  const info = db.prepare(`
    INSERT INTO students (identificacion, nombre, apellido, anio_lectivo, grado, grupo, especialidad, sede, estado, acudientes_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(String(identificacion).trim(), String(nombre).trim().toUpperCase(), String(apellido).trim().toUpperCase(), anio_lectivo, grado, grupo, especialidad, sede, estado, JSON.stringify(acudientes));
  logAudit(req.user.username, 'CREATE_STUDENT', 'Gestión de Estudiantes', `${identificacion} - ${nombre} ${apellido}`);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.put('/students/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM students WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Estudiante no encontrado.' });
  const { identificacion, nombre, apellido, anio_lectivo, grado, grupo, especialidad, sede, estado, acudientes } = req.body || {};
  db.prepare(`
    UPDATE students SET identificacion=?, nombre=?, apellido=?, anio_lectivo=?, grado=?, grupo=?, especialidad=?, sede=?, estado=?, acudientes_json=?
    WHERE id=?
  `).run(
    identificacion ?? existing.identificacion,
    String(nombre ?? existing.nombre).toUpperCase(),
    String(apellido ?? existing.apellido).toUpperCase(),
    anio_lectivo ?? existing.anio_lectivo,
    grado ?? existing.grado,
    grupo ?? existing.grupo,
    especialidad ?? existing.especialidad,
    sede ?? existing.sede,
    estado ?? existing.estado,
    acudientes ? JSON.stringify(acudientes) : existing.acudientes_json,
    id
  );
  res.json({ ok: true });
});

router.delete('/students/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM students WHERE id = ?').run(Number(req.params.id));
  logAudit(req.user.username, 'DELETE_STUDENT', 'Gestión de Estudiantes', `ID ${req.params.id}`);
  res.json({ ok: true });
});

router.post('/students/import-csv', requireAuth, (req, res) => {
  const { rows = [] } = req.body || {};
  let inserted = 0;
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO students (identificacion, nombre, apellido, anio_lectivo, grado, grupo, especialidad, sede, estado, acudientes_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Activo', '[]')
  `);
  for (const r of rows) {
    if (!r.identificacion || !r.nombre || !r.apellido || !r.grado) continue;
    const out = stmt.run(String(r.identificacion).trim(), String(r.nombre).trim().toUpperCase(), String(r.apellido).trim().toUpperCase(), r.anio_lectivo || '2026', r.grado, r.grupo || '01', r.especialidad || 'Académica', r.sede || 'Principal');
    if (out.changes > 0) inserted++;
  }
  res.json({ ok: true, inserted });
});

// --- Subjects ---
router.get('/subjects', requireAuth, (req, res) => {
  if (isTeacherScoped(req.user) && req.query.all !== '1') {
    return res.json(
      db.prepare(`
        SELECT DISTINCT s.* FROM subjects s
        JOIN teacher_assignments ta ON ta.subject_id = s.id
        WHERE ta.user_id = ?
        ORDER BY s.nombre ASC
      `).all(req.user.id)
    );
  }
  res.json(db.prepare('SELECT * FROM subjects ORDER BY nombre ASC').all());
});

router.post('/subjects', requireAuth, (req, res) => {
  const { nombre, area, grado = 'Todos', intensidad_horaria = 3, docente_nombre = '' } = req.body || {};
  if (!nombre || !area) return res.status(400).json({ error: 'Nombre y área son obligatorios.' });
  const info = db.prepare('INSERT INTO subjects (nombre, area, grado, intensidad_horaria, docente_nombre) VALUES (?, ?, ?, ?, ?)').run(nombre, area, grado, Number(intensidad_horaria), docente_nombre);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/subjects/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM subjects WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// --- Grades (Notas Parciales & Scholar) ---
router.get('/grades', requireAuth, (req, res) => {
  const { anio = '2026', grado = '', grupo = '', subject_id = '', student_id = '', area = '', periodo = '1' } = req.query;
  let sql = `
    SELECT g.*, st.identificacion, st.nombre, st.apellido, st.grado, st.grupo, sub.nombre AS asignatura, sub.area
    FROM grades_records g
    JOIN students st ON st.id = g.student_id
    JOIN subjects sub ON sub.id = g.subject_id
    WHERE g.anio_lectivo = ? AND g.periodo = ?
  `;
  const params = [anio, periodo];
  if (grado) { sql += ' AND st.grado = ?'; params.push(grado); }
  if (grupo) { sql += ' AND st.grupo = ?'; params.push(grupo); }
  if (subject_id) { sql += ' AND g.subject_id = ?'; params.push(Number(subject_id)); }
  if (student_id) { sql += ' AND g.student_id = ?'; params.push(Number(student_id)); }
  if (area) { sql += ' AND sub.area = ?'; params.push(area); }
  if (isTeacherScoped(req.user)) {
    sql += ` AND EXISTS (
      SELECT 1 FROM teacher_assignments ta
      WHERE ta.user_id = ? AND ta.subject_id = g.subject_id AND ta.grado = st.grado AND ta.grupo = st.grupo
    )`;
    params.push(req.user.id);
  }
  sql += ' ORDER BY st.apellido ASC, sub.nombre ASC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/grades', requireAuth, (req, res) => {
  const { student_id, subject_id, anio_lectivo = '2026', periodo = '1', nota_parcial = 0, nota_final = 0, observaciones = '' } = req.body || {};
  if (!student_id || !subject_id) return res.status(400).json({ error: 'Estudiante y asignatura requeridos.' });
  if (isTeacherScoped(req.user)) {
    const st = db.prepare('SELECT grado, grupo FROM students WHERE id = ?').get(Number(student_id));
    if (!st || !teacherHasAssignment(req.user.id, subject_id, st.grado, st.grupo)) {
      return res.status(403).json({ error: 'No puedes registrar notas fuera de tu carga académica.' });
    }
  }
  const nf = Number(nota_final);
  const np = Number(nota_parcial);
  const des = calcDesempeno(nf);
  const existing = db.prepare('SELECT id FROM grades_records WHERE student_id = ? AND subject_id = ? AND anio_lectivo = ? AND periodo = ?').get(Number(student_id), Number(subject_id), anio_lectivo, periodo);
  if (existing) {
    db.prepare(`UPDATE grades_records SET nota_parcial=?, nota_final=?, desempeno=?, observaciones=?, docente_nombre=?, updated_at=datetime('now') WHERE id=?`)
      .run(np, nf, des, observaciones, req.user.display_name, existing.id);
    return res.json({ ok: true, id: existing.id, desempeno: des });
  }
  const info = db.prepare(`
    INSERT INTO grades_records (student_id, subject_id, anio_lectivo, periodo, nota_parcial, nota_final, desempeno, observaciones, docente_nombre)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(Number(student_id), Number(subject_id), anio_lectivo, periodo, np, nf, des, observaciones, req.user.display_name);
  res.status(201).json({ id: Number(info.lastInsertRowid), desempeno: des });
});

// --- Grade Novelties (Planilla Reporte de Novedades) ---
const NOVELTY_REVIEWERS = ['ADMIN', 'DIRECTIVO', 'AUXILIAR']; // Administración, Rectoría, Coordinación y Secretaría

router.get('/novelties', requireAuth, (req, res) => {
  const { anio = '', grado = '', grupo = '' } = req.query;
  let sql = 'SELECT * FROM grade_novelties WHERE 1=1';
  const params = [];
  if (!NOVELTY_REVIEWERS.includes(req.user.role)) {
    // Los demás usuarios solo ven las solicitudes que ellos mismos han subido
    sql += ' AND (docente_username = ? OR docente = ?)';
    params.push(req.user.username, req.user.display_name);
  }
  if (anio) { sql += ' AND anio_lectivo = ?'; params.push(anio); }
  if (grado) { sql += ' AND grado = ?'; params.push(grado); }
  if (grupo) { sql += ' AND grupo = ?'; params.push(grupo); }
  sql += ' ORDER BY id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/novelties', requireAuth, noveltyUpload.single('archivo'), (req, res) => {
  const { anio_lectivo = '2026', grado, grupo = '01', asignatura, estudiante, tipo_novedad, descripcion, fecha } = req.body || {};
  if (!grado || !asignatura || !estudiante || !descripcion) {
    return res.status(400).json({ error: 'Grado, asignatura, estudiante y descripción son obligatorios.' });
  }
  const archivoUrl = req.file ? `/uploads/${req.file.filename}` : '';
  const archivoNombre = req.file ? req.file.originalname : '';
  const info = db.prepare(`
    INSERT INTO grade_novelties (
      anio_lectivo, grado, grupo, asignatura, estudiante, docente, docente_username,
      tipo_novedad, descripcion, estado, fecha, archivo_url, archivo_nombre
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente', ?, ?, ?)
  `).run(
    anio_lectivo,
    grado,
    grupo,
    asignatura,
    estudiante,
    req.user.display_name,
    req.user.username,
    tipo_novedad || 'Corrección de Nota',
    descripcion,
    fecha || new Date().toISOString().slice(0, 10),
    archivoUrl,
    archivoNombre
  );
  logAudit(req.user.username, 'CREATE_NOVELTY', 'Novedades en Notas', `${estudiante} - ${asignatura}${archivoNombre ? ' (con soporte)' : ''}`);
  res.status(201).json({ id: Number(info.lastInsertRowid), archivo_url: archivoUrl, archivo_nombre: archivoNombre });
});

router.put('/novelties/:id/status', requireAuth, requireRole(...NOVELTY_REVIEWERS), (req, res) => {
  const id = Number(req.params.id);
  const estado = req.body?.estado || 'Aprobado';
  const observacion = req.body?.observacion_revision ?? '';
  db.prepare('UPDATE grade_novelties SET estado = ?, observacion_revision = ?, revisado_por = ? WHERE id = ?')
    .run(estado, observacion, req.user.display_name, id);
  logAudit(req.user.username, 'REVIEW_NOVELTY', 'Novedades en Notas', `ID ${id} -> ${estado}`);
  res.json({ ok: true });
});

router.delete('/novelties/:id', requireAuth, requireRole(...NOVELTY_REVIEWERS), (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM grade_novelties WHERE id = ?').run(id);
  logAudit(req.user.username, 'DELETE_NOVELTY', 'Novedades en Notas', `ID ${id}`);
  res.json({ ok: true });
});

// --- Scholar Sub-Portal ---
router.get('/scholar/overview', requireAuth, (req, res) => {
  const notes = db.prepare('SELECT * FROM scholar_notes WHERE user_id = ? ORDER BY id DESC').all(req.user.id);
  const messages = db.prepare('SELECT * FROM scholar_messages ORDER BY id DESC').all();
  const events = db.prepare('SELECT * FROM scholar_events ORDER BY fecha ASC').all();
  const unreadCount = messages.filter((m) => !m.leido).length;
  res.json({ notes, messages, events, unreadCount });
});

router.post('/scholar/notes', requireAuth, (req, res) => {
  const { titulo, contenido, color = '#fef3c7' } = req.body || {};
  if (!titulo || !contenido) return res.status(400).json({ error: 'Título y contenido obligatorios.' });
  const info = db.prepare('INSERT INTO scholar_notes (user_id, titulo, contenido, color) VALUES (?, ?, ?, ?)').run(req.user.id, titulo, contenido, color);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/scholar/notes/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM scholar_notes WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user.id);
  res.json({ ok: true });
});

router.post('/scholar/messages', requireAuth, (req, res) => {
  const { destinatario = 'Coordinación', asunto, mensaje } = req.body || {};
  const info = db.prepare('INSERT INTO scholar_messages (remitente, destinatario, asunto, mensaje, leido) VALUES (?, ?, ?, ?, 0)').run(req.user.display_name, destinatario, asunto, mensaje);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.put('/scholar/messages/:id/read', requireAuth, (req, res) => {
  db.prepare('UPDATE scholar_messages SET leido = 1 WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

router.post('/scholar/events', requireAuth, (req, res) => {
  const { titulo, fecha, tipo = 'Académico', descripcion = '' } = req.body || {};
  const info = db.prepare('INSERT INTO scholar_events (titulo, fecha, tipo, descripcion) VALUES (?, ?, ?, ?)').run(titulo, fecha, tipo, descripcion);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/scholar/events/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM scholar_events WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

router.get('/audit', requireAuth, (_req, res) => {
  res.json(db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100').all());
});

module.exports = router;
