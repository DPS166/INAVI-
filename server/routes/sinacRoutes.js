const express = require('express');
const { db, hashPassword } = require('../db');
const { requireAuth, requireRole, logAudit, isTeacherScoped, teacherHasAssignment } = require('../auth');

const router = express.Router();

const calcDesempeno = (n) => (n >= 4.6 ? 'Superior' : n >= 4.0 ? 'Alto' : n >= 3.0 ? 'Básico' : 'Bajo');

// 1. Public Inscripción en Línea (Login screen -> Solicitudes de Cupo)
router.post('/public/inscripcion', (req, res) => {
  const { estudiante, tipo_documento = 'TI', documento, grado, anio_lectivo = '2026', acudiente, telefono, tiene_boletin = true, observaciones = '' } = req.body || {};
  if (!estudiante || !documento || !grado || !acudiente || !telefono) {
    return res.status(400).json({ error: 'Todos los campos obligatorios deben completarse.' });
  }
  const cleanTipo = String(tipo_documento || 'TI').trim().toUpperCase();
  const cleanDoc = String(documento).trim();
  const info = db.prepare(`
    INSERT INTO seat_requests (estudiante, tipo_documento, documento, grado, anio_lectivo, acudiente, telefono, fecha_solicitud, estado, tiene_boletin, observaciones)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente', ?, ?)
  `).run(String(estudiante).trim().toUpperCase(), cleanTipo, cleanDoc, grado, anio_lectivo, String(acudiente).trim().toUpperCase(), String(telefono).trim(), new Date().toISOString().slice(0, 10), tiene_boletin ? 1 : 0, observaciones);
  logAudit(cleanDoc, 'INSCRIPCION_PUBLICA', 'Inscripción en Línea', `${estudiante} (${cleanTipo} ${cleanDoc}, ${grado})`);
  res.status(201).json({
    id: Number(info.lastInsertRowid),
    radicado: `INS-2026-${String(info.lastInsertRowid).padStart(4, '0')}`,
    message: 'Inscripción registrada correctamente. Secretaría revisará tu solicitud.',
  });
});

// 2. Approve Cupo + Auto-Enroll Student + Auto-Create ESTUDIANTE User Account
router.post('/cupos/:id/enroll', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'AUXILIAR'), (req, res) => {
  const id = Number(req.params.id);
  const reqRow = db.prepare('SELECT * FROM seat_requests WHERE id = ?').get(id);
  if (!reqRow) return res.status(404).json({ error: 'Solicitud de cupo no encontrada.' });

  const { grupo = '01', sede = 'Principal' } = req.body || {};
  db.prepare("UPDATE seat_requests SET estado = 'Aprobado' WHERE id = ?").run(id);

  // Split estudiante full name cleanly into nombre / apellido
  const parts = reqRow.estudiante.trim().split(/\s+/);
  const mid = Math.max(1, Math.ceil(parts.length / 2));
  const nombre = parts.slice(0, mid).join(' ');
  const apellido = parts.slice(mid).join(' ') || parts[0];

  const existingStudent = db.prepare('SELECT id FROM students WHERE identificacion = ?').get(reqRow.documento);
  let studentId = existingStudent?.id;
  const acudientes = JSON.stringify([{ cc: '', nombre: reqRow.acudiente, celular: reqRow.telefono }]);

  if (!existingStudent) {
    const stRes = db.prepare(`
      INSERT INTO students (tipo_documento, identificacion, nombre, apellido, anio_lectivo, grado, grupo, especialidad, sede, estado, acudientes_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'Académica', ?, 'Activo', ?)
    `).run(reqRow.tipo_documento || 'TI', reqRow.documento, nombre, apellido, reqRow.anio_lectivo, reqRow.grado, grupo, sede, acudientes);
    studentId = Number(stRes.lastInsertRowid);
  } else {
    db.prepare("UPDATE students SET tipo_documento = ?, grado = ?, grupo = ?, sede = ?, estado = 'Activo' WHERE id = ?").run(reqRow.tipo_documento || 'TI', reqRow.grado, grupo, sede, studentId);
  }

  // Create ESTUDIANTE portal account automatically if absent
  const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(reqRow.documento);
  if (!existingUser) {
    db.prepare(`
      INSERT INTO users (username, password_hash, role, firstname, lastname, display_name, cargo, sede, phone, active)
      VALUES (?, ?, 'ESTUDIANTE', ?, ?, ?, ?, ?, ?, 1)
    `).run(reqRow.documento, hashPassword(reqRow.documento), nombre, apellido, reqRow.estudiante, `Estudiante ${reqRow.grado}`, sede, reqRow.telefono);
  }

  logAudit(req.user.username, 'AUTO_ENROLL', 'Solicitudes de Cupo', `Matriculado ${reqRow.estudiante} (${reqRow.documento}) en ${reqRow.grado}-${grupo}`);
  res.json({ ok: true, studentId, username: reqRow.documento });
});

// 3. Control de Fechas y Periodos (SINAC3)
router.get('/sinac/periods', requireAuth, (_req, res) => {
  res.json(db.prepare('SELECT * FROM academic_periods ORDER BY codigo ASC').all());
});

router.put('/sinac/periods/:id', requireAuth, requireRole('ADMIN', 'DIRECTIVO'), (req, res) => {
  const id = Number(req.params.id);
  const p = db.prepare('SELECT * FROM academic_periods WHERE id = ?').get(id);
  if (!p) return res.status(404).json({ error: 'Periodo no encontrado.' });
  const { peso_porcentaje, fecha_inicio, fecha_fin, abierto_notas, permitir_actividades, permitir_recuperaciones, visible_boletin } = req.body || {};
  db.prepare(`
    UPDATE academic_periods
    SET peso_porcentaje = ?, fecha_inicio = ?, fecha_fin = ?, abierto_notas = ?, permitir_actividades = ?, permitir_recuperaciones = ?, visible_boletin = ?
    WHERE id = ?
  `).run(
    peso_porcentaje ?? p.peso_porcentaje,
    fecha_inicio ?? p.fecha_inicio,
    fecha_fin ?? p.fecha_fin,
    abierto_notas !== undefined ? (abierto_notas ? 1 : 0) : p.abierto_notas,
    permitir_actividades !== undefined ? (permitir_actividades ? 1 : 0) : p.permitir_actividades,
    permitir_recuperaciones !== undefined ? (permitir_recuperaciones ? 1 : 0) : p.permitir_recuperaciones,
    visible_boletin !== undefined ? (visible_boletin ? 1 : 0) : p.visible_boletin,
    id
  );
  logAudit(req.user.username, 'UPDATE_PERIOD', 'Control de Fechas', `${p.codigo}`);
  res.json({ ok: true });
});

// 4. Carga Académica (Teacher Assignments + SINAC3 Convenciones Status!)
router.get('/sinac/assignments', requireAuth, (req, res) => {
  const showAll = !isTeacherScoped(req.user) && (req.query.all === '1' || ['ADMIN', 'DIRECTIVO', 'AUXILIAR'].includes(req.user.role));
  const rows = showAll
    ? db.prepare('SELECT * FROM teacher_assignments ORDER BY docente_nombre ASC, grado ASC, grupo ASC').all()
    : db.prepare('SELECT * FROM teacher_assignments WHERE user_id = ? ORDER BY grado ASC, grupo ASC').all(req.user.id);

  const enriched = rows.map((a) => {
    const totalStudents = db.prepare("SELECT COUNT(*) AS c FROM students WHERE grado = ? AND grupo = ? AND anio_lectivo = ? AND estado = 'Activo'").get(a.grado, a.grupo, a.anio_lectivo).c;
    const periodStatus = {};
    for (const per of ['1', '2', '3', '4']) {
      const graded = db.prepare(`
        SELECT COUNT(*) AS c FROM grades_records g
        JOIN students s ON s.id = g.student_id
        WHERE g.subject_id = ? AND s.grado = ? AND s.grupo = ? AND g.anio_lectivo = ? AND g.periodo = ? AND g.nota_final > 0
      `).get(a.subject_id, a.grado, a.grupo, a.anio_lectivo, per).c;

      // Convenciones SINAC3: green=completo, yellow=en proceso, red=incompleto, blue=sin registros
      let status = 'blue';
      if (totalStudents > 0 && graded >= totalStudents) status = 'green';
      else if (graded > 0 && graded < totalStudents) status = 'yellow';
      else if (per === '1' && totalStudents > 0 && graded === 0) status = 'red';
      periodStatus[`P${per}`] = { graded, total: totalStudents, status };
    }
    return { ...a, totalStudents, periodStatus };
  });

  res.json(enriched);
});

router.post('/sinac/assignments', requireAuth, requireRole('ADMIN', 'DIRECTIVO'), (req, res) => {
  const { user_id, subject_id, grado, grupo = '01', anio_lectivo = '2026', intensidad_horaria = 3 } = req.body || {};
  const teacher = db.prepare('SELECT id, display_name FROM users WHERE id = ?').get(Number(user_id));
  const subj = db.prepare('SELECT id, nombre FROM subjects WHERE id = ?').get(Number(subject_id));
  if (!teacher || !subj || !grado) return res.status(400).json({ error: 'Docente, asignatura y grado son obligatorios.' });

  const info = db.prepare(`
    INSERT INTO teacher_assignments (user_id, docente_nombre, subject_id, asignatura, grado, grupo, anio_lectivo, intensidad_horaria)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(teacher.id, teacher.display_name, subj.id, subj.nombre, grado, grupo, anio_lectivo, Number(intensidad_horaria));
  logAudit(req.user.username, 'ASSIGN_COURSE', 'Carga Académica', `${teacher.display_name} -> ${subj.nombre} ${grado}-${grupo}`);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/sinac/assignments/:id', requireAuth, requireRole('ADMIN', 'DIRECTIVO'), (req, res) => {
  db.prepare('DELETE FROM teacher_assignments WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// 5. Enriched Planilla Docente (Cognitivo 70% / Actitudinal 30% / Convivencia / FJ / FI + Auto Backup!)
router.get('/sinac/planilla', requireAuth, (req, res) => {
  const { subject_id, grado, grupo = '01', periodo = '1', anio = '2026' } = req.query;
  if (!subject_id || !grado) return res.status(400).json({ error: 'Asignatura y grado requeridos.' });

  if (isTeacherScoped(req.user) && !teacherHasAssignment(req.user.id, subject_id, grado, grupo)) {
    return res.status(403).json({ error: 'Esta asignatura y grupo no están en tu carga académica.' });
  }

  const subject = db.prepare('SELECT * FROM subjects WHERE id = ?').get(Number(subject_id));
  const students = db.prepare("SELECT * FROM students WHERE grado = ? AND grupo = ? AND anio_lectivo = ? AND estado = 'Activo' ORDER BY apellido ASC, nombre ASC").all(grado, grupo, anio);
  const grades = db.prepare('SELECT * FROM grades_records WHERE subject_id = ? AND anio_lectivo = ? AND periodo = ?').all(Number(subject_id), anio, String(periodo));
  const gradeMap = new Map(grades.map((g) => [g.student_id, g]));

  // Log automatic entry backup (SINAC3 Respaldos)
  if (subject) {
    db.prepare(`
      INSERT INTO gradebook_backups (user_id, docente_nombre, asignatura, grado, grupo, periodo, accion, ip_origen)
      VALUES (?, ?, ?, ?, ?, ?, 'Consulta Planilla', ?)
    `).run(req.user.id, req.user.display_name, subject.nombre, grado, grupo, String(periodo), req.ip || '127.0.0.1');
  }

  const rows = students.map((st) => {
    const g = gradeMap.get(st.id);
    return {
      student_id: st.id,
      identificacion: st.identificacion,
      nombre_completo: `${st.apellido} ${st.nombre}`,
      cognitivo: g ? g.cognitivo : 0,
      actitudinal: g ? g.actitudinal : 0,
      convivencia: g ? g.convivencia : 0,
      nota_final: g ? g.nota_final : 0,
      desempeno: g ? g.desempeno : 'Sin nota',
      fj: g ? g.fj : 0,
      fi: g ? g.fi : 0,
      observaciones: g ? g.observaciones : '',
    };
  });

  res.json({ subject, grado, grupo, periodo, anio, rows });
});

router.post('/sinac/planilla', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'DOCENTE', 'DOCENTE_APOYO'), (req, res) => {
  const { subject_id, grado, grupo = '01', periodo = '1', anio = '2026', rows = [] } = req.body || {};
  if (isTeacherScoped(req.user) && !teacherHasAssignment(req.user.id, subject_id, grado, grupo)) {
    return res.status(403).json({ error: 'Esta asignatura y grupo no están en tu carga académica.' });
  }

  const subject = db.prepare('SELECT * FROM subjects WHERE id = ?').get(Number(subject_id));
  if (!subject) return res.status(404).json({ error: 'Asignatura no encontrada.' });

  if (isTeacherScoped(req.user) && !teacherHasAssignment(req.user.id, subject_id, grado, grupo)) {
    return res.status(403).json({ error: 'No puedes guardar notas en un curso fuera de tu carga académica.' });
  }

  const periodCfg = db.prepare('SELECT abierto_notas FROM academic_periods WHERE codigo = ? AND anio_lectivo = ?').get(`P${periodo}`, anio);
  if (periodCfg && !periodCfg.abierto_notas && ['DOCENTE', 'DOCENTE_APOYO'].includes(req.user.role)) {
    return res.status(403).json({ error: `El Periodo ${periodo} se encuentra cerrado por Coordinación.` });
  }

  for (const r of rows) {
    const cog = Number(r.cognitivo || 0);
    const act = Number(r.actitudinal || 0);
    const conv = Number(r.convivencia || 0);
    const computed = cog > 0 || act > 0 ? Number((cog * 0.7 + act * 0.3).toFixed(1)) : Number(r.nota_final || 0);
    const finalNote = Math.min(5.0, Math.max(0, computed));
    const des = finalNote > 0 ? calcDesempeno(finalNote) : 'Sin nota';

    const existing = db.prepare('SELECT id FROM grades_records WHERE student_id = ? AND subject_id = ? AND anio_lectivo = ? AND periodo = ?')
      .get(Number(r.student_id), Number(subject_id), anio, String(periodo));

    if (existing) {
      db.prepare(`
        UPDATE grades_records
        SET cognitivo=?, actitudinal=?, convivencia=?, nota_parcial=?, nota_final=?, desempeno=?, fj=?, fi=?, observaciones=?, docente_nombre=?, updated_at=datetime('now')
        WHERE id=?
      `).run(cog, act, conv, cog, finalNote, des, Number(r.fj || 0), Number(r.fi || 0), r.observaciones || '', req.user.display_name, existing.id);
    } else if (finalNote > 0 || Number(r.fj || 0) > 0 || Number(r.fi || 0) > 0) {
      db.prepare(`
        INSERT INTO grades_records (student_id, subject_id, anio_lectivo, periodo, cognitivo, actitudinal, convivencia, nota_parcial, nota_final, desempeno, fj, fi, observaciones, docente_nombre)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(Number(r.student_id), Number(subject_id), anio, String(periodo), cog, act, conv, cog, finalNote, des, Number(r.fj || 0), Number(r.fi || 0), r.observaciones || '', req.user.display_name);
    }
  }

  db.prepare(`
    INSERT INTO gradebook_backups (user_id, docente_nombre, asignatura, grado, grupo, periodo, accion, ip_origen)
    VALUES (?, ?, ?, ?, ?, ?, 'Guardado Planilla', ?)
  `).run(req.user.id, req.user.display_name, subject.nombre, grado, grupo, String(periodo), req.ip || '127.0.0.1');
  logAudit(req.user.username, 'SAVE_PLANILLA', 'Planilla Docente', `${subject.nombre} ${grado}-${grupo} P${periodo}`);

  res.json({ ok: true });
});

// 6. Respaldos de Planilla
router.get('/sinac/backups', requireAuth, (req, res) => {
  if (['ADMIN', 'DIRECTIVO'].includes(req.user.role)) {
    return res.json(db.prepare('SELECT * FROM gradebook_backups ORDER BY id DESC LIMIT 100').all());
  }
  res.json(db.prepare('SELECT * FROM gradebook_backups WHERE user_id = ? ORDER BY id DESC LIMIT 100').all(req.user.id));
});

// 7. Recuperaciones (Students with nota_final < 3.0)
router.get('/sinac/recuperaciones', requireAuth, (req, res) => {
  const { periodo = '1', grado = '' } = req.query;
  let sql = `
    SELECT g.*, st.identificacion, st.nombre, st.apellido, st.grado, st.grupo, sub.nombre AS asignatura
    FROM grades_records g
    JOIN students st ON st.id = g.student_id
    JOIN subjects sub ON sub.id = g.subject_id
    WHERE g.periodo = ? AND (g.nota_final < 3.0 OR g.nota_recuperacion IS NOT NULL)
  `;
  const params = [String(periodo)];
  if (grado) { sql += ' AND st.grado = ?'; params.push(grado); }
  if (isTeacherScoped(req.user)) {
    sql += ` AND EXISTS (
      SELECT 1 FROM teacher_assignments ta
      WHERE ta.user_id = ? AND ta.subject_id = g.subject_id AND ta.grado = st.grado AND ta.grupo = st.grupo
    )`;
    params.push(req.user.id);
  }
  sql += ' ORDER BY st.grado ASC, st.apellido ASC';
  res.json(db.prepare(sql).all(...params));
});

router.put('/sinac/recuperaciones/:id', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'DOCENTE', 'DOCENTE_APOYO'), (req, res) => {
  const id = Number(req.params.id);
  const rec = Number(req.body?.nota_recuperacion);
  const obs = req.body?.observaciones || '';
  const row = db.prepare(`
    SELECT g.*, st.grado, st.grupo
    FROM grades_records g
    JOIN students st ON st.id = g.student_id
    WHERE g.id = ?
  `).get(id);
  if (!row) return res.status(404).json({ error: 'Registro no encontrado.' });
  if (isTeacherScoped(req.user) && !teacherHasAssignment(req.user.id, row.subject_id, row.grado, row.grupo)) {
    return res.status(403).json({ error: 'No puedes calificar recuperaciones fuera de tu carga académica.' });
  }
  const updatedFinal = Math.max(row.nota_final, Math.min(5.0, rec));
  const des = calcDesempeno(updatedFinal);
  db.prepare("UPDATE grades_records SET nota_recuperacion = ?, nota_final = ?, desempeno = ?, observaciones = ?, updated_at = datetime('now') WHERE id = ?")
    .run(rec, updatedFinal, des, obs || row.observaciones, id);
  logAudit(req.user.username, 'RECUPERACION', 'Recuperaciones', `ID ${id} -> ${rec}`);
  res.json({ ok: true, nota_final: updatedFinal, desempeno: des });
});

// 8. Banco de Indicadores + Transferir Indicadores
router.get('/sinac/indicators', requireAuth, (req, res) => {
  const { area = '', grado = '', periodo = '' } = req.query;
  let sql = 'SELECT * FROM indicator_bank WHERE 1=1';
  const params = [];
  if (area) { sql += ' AND area = ?'; params.push(area); }
  if (grado) { sql += ' AND grado = ?'; params.push(grado); }
  if (periodo) { sql += ' AND periodo = ?'; params.push(periodo); }
  sql += ' ORDER BY id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/sinac/indicators', requireAuth, (req, res) => {
  const { area, asignatura, grado, periodo = '1', tipo = 'Cognitivo', descripcion } = req.body || {};
  const info = db.prepare('INSERT INTO indicator_bank (area, asignatura, grado, periodo, tipo, descripcion, docente) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(area, asignatura, grado, periodo, tipo, descripcion, req.user.display_name);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.post('/sinac/indicators/transfer', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'DOCENTE'), (req, res) => {
  const { from_grado, to_grado, from_periodo = '1', to_periodo = '2' } = req.body || {};
  const source = db.prepare('SELECT * FROM indicator_bank WHERE grado = ? AND periodo = ?').all(from_grado, from_periodo);
  const ins = db.prepare('INSERT INTO indicator_bank (area, asignatura, grado, periodo, tipo, descripcion, docente) VALUES (?, ?, ?, ?, ?, ?, ?)');
  for (const ind of source) {
    ins.run(ind.area, ind.asignatura, to_grado, to_periodo, ind.tipo, ind.descripcion, req.user.display_name);
  }
  res.json({ ok: true, transferred: source.length });
});

router.delete('/sinac/indicators/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM indicator_bank WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// 9. Observador Virtual
router.get('/sinac/observador', requireAuth, (req, res) => {
  if (req.user.role === 'ESTUDIANTE') {
    return res.json(db.prepare('SELECT * FROM observador_entries WHERE identificacion = ? ORDER BY fecha DESC, id DESC').all(req.user.username));
  }
  const { search = '', grado = '', tipo = '' } = req.query;
  let sql = 'SELECT * FROM observador_entries WHERE 1=1';
  const params = [];
  if (search) { sql += ' AND (identificacion LIKE ? OR estudiante_nombre LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (grado) { sql += ' AND grado = ?'; params.push(grado); }
  if (tipo) { sql += ' AND tipo = ?'; params.push(tipo); }
  sql += ' ORDER BY fecha DESC, id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/sinac/observador', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'DOCENTE', 'DOCENTE_APOYO'), (req, res) => {
  const { identificacion, estudiante_nombre, grado, grupo = '01', tipo = 'Académico', descripcion, compromisos = '', fecha } = req.body || {};
  const st = db.prepare('SELECT id FROM students WHERE identificacion = ?').get(identificacion);
  const info = db.prepare(`
    INSERT INTO observador_entries (student_id, identificacion, estudiante_nombre, grado, grupo, tipo, descripcion, compromisos, autor, fecha)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(st?.id || null, identificacion, String(estudiante_nombre).toUpperCase(), grado, grupo, tipo, descripcion, compromisos, req.user.display_name, fecha || new Date().toISOString().slice(0, 10));
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/sinac/observador/:id', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'DOCENTE'), (req, res) => {
  db.prepare('DELETE FROM observador_entries WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// 10. Indicadores Gerenciales SINAC3 (Cobertura, Rendimiento, % Reprobación, Eficiencia)
router.get('/sinac/stats', requireAuth, (_req, res) => {
  const students = db.prepare('SELECT grado, estado FROM students').all();
  const byStatus = { Activo: 0, Inscrito: 0, Retirado: 0, Desertor: 0, Egresado: 0, Eliminado: 0 };
  const byGradeMap = new Map();
  const normStatus = (raw) => {
    const u = String(raw || '').trim().toUpperCase();
    if (!u || u === 'ACTIVO' || u === 'MATRICULADO') return 'Activo';
    if (u === 'INSCRITO' || u === 'PREINSCRITO' || u === 'PENDIENTE') return 'Inscrito';
    if (u === 'RETIRADO') return 'Retirado';
    if (u === 'DESERTOR') return 'Desertor';
    if (u === 'EGRESADO' || u === 'GRADUADO') return 'Egresado';
    if (u === 'ELIMINADO' || u === 'INACTIVO') return 'Eliminado';
    return 'Activo';
  };
  for (const s of students) {
    const st = normStatus(s.estado);
    byStatus[st] = (byStatus[st] || 0) + 1;
    if (!byGradeMap.has(s.grado)) {
      byGradeMap.set(s.grado, { grado: s.grado, total: 0, activos: 0, egresados: 0, retirados: 0 });
    }
    const g = byGradeMap.get(s.grado);
    g.total++;
    if (st === 'Activo') g.activos++;
    else if (st === 'Egresado') g.egresados++;
    else if (st === 'Retirado' || st === 'Desertor') g.retirados++;
  }

  const grades = db.prepare(`
    SELECT g.nota_final, g.desempeno, s.nombre AS asignatura, st.grado
    FROM grades_records g
    JOIN subjects s ON s.id = g.subject_id
    JOIN students st ON st.id = g.student_id
    WHERE g.nota_final > 0
  `).all();
  const totalNotas = grades.length;
  const reprobadas = grades.filter((g) => g.nota_final > 0 && g.nota_final < 3.0).length;
  const aprobadas = totalNotas - reprobadas;
  const promedioInstitucional = totalNotas
    ? Number((grades.reduce((acc, g) => acc + Number(g.nota_final || 0), 0) / totalNotas).toFixed(2))
    : 0;

  const subjectPerfMap = new Map();
  for (const g of grades) {
    if (!subjectPerfMap.has(g.asignatura)) subjectPerfMap.set(g.asignatura, { asignatura: g.asignatura, sum: 0, count: 0, reprobadas: 0 });
    const sp = subjectPerfMap.get(g.asignatura);
    sp.sum += Number(g.nota_final || 0);
    sp.count++;
    if (g.nota_final > 0 && g.nota_final < 3.0) sp.reprobadas++;
  }
  const subjectStats = Array.from(subjectPerfMap.values()).map((sp) => ({
    asignatura: sp.asignatura,
    promedio: Number((sp.sum / sp.count).toFixed(2)),
    evaluados: sp.count,
    reprobadas: sp.reprobadas,
    tasa_aprobacion: Number((((sp.count - sp.reprobadas) / sp.count) * 100).toFixed(1)),
  }));

  res.json({
    cobertura: {
      total: students.length,
      ...byStatus,
      porGrado: Array.from(byGradeMap.values()),
    },
    rendimiento: {
      totalNotas,
      aprobadas,
      reprobadas,
      tasaReprobacion: totalNotas ? Number(((reprobadas / totalNotas) * 100).toFixed(1)) : 0,
      eficienciaInterna: totalNotas ? Number(((aprobadas / totalNotas) * 100).toFixed(1)) : 100,
      promedioInstitucional,
      porAsignatura: subjectStats,
    },
  });
});

// 11. Certificados y Libro Final
router.get('/sinac/certificate/:documento', requireAuth, (req, res) => {
  const doc = String(req.params.documento).trim();
  const student = db.prepare('SELECT * FROM students WHERE identificacion = ?').get(doc);
  if (!student) return res.status(404).json({ error: 'Estudiante no encontrado.' });
  const grades = db.prepare(`
    SELECT g.*, s.nombre AS asignatura, s.area, s.intensidad_horaria
    FROM grades_records g
    JOIN subjects s ON s.id = g.subject_id
    WHERE g.student_id = ?
    ORDER BY s.nombre ASC, g.periodo ASC
  `).all(student.id);

  const avg = grades.length
    ? Number((grades.reduce((acc, g) => acc + Number(g.nota_final || 0), 0) / grades.length).toFixed(2))
    : 0;
  const failedAreas = grades.filter((g) => g.nota_final > 0 && g.nota_final < 3.0).length;

  res.json({
    student: { ...student, acudientes: JSON.parse(student.acudientes_json || '[]') },
    grades,
    promedio: avg,
    estado_promocion: grades.length === 0 ? 'Matriculado Activo' : failedAreas === 0 ? 'PROMOVIDO' : `PENDIENTE RECUPERACIÓN (${failedAreas} área(s))`,
  });
});

// 12. Student Portal Overview (for role ESTUDIANTE)
router.get('/student-portal/me', requireAuth, (req, res) => {
  const doc = req.user.username;
  const student = db.prepare('SELECT * FROM students WHERE identificacion = ?').get(doc);
  if (!student) {
    return res.json({ student: null, grades: [], attendance: [], justifications: [], observador: [], icfesResults: [], elections: [] });
  }
  const grades = db.prepare(`
    SELECT g.*, s.nombre AS asignatura, s.area, s.intensidad_horaria
    FROM grades_records g JOIN subjects s ON s.id = g.subject_id
    WHERE g.student_id = ? ORDER BY g.periodo ASC, s.nombre ASC
  `).all(student.id);
  const justifications = db.prepare('SELECT * FROM justifications WHERE identificacion = ? OR estudiante_nombre LIKE ? ORDER BY id DESC')
    .all(doc, `%${student.nombre}%`);
  const observador = db.prepare('SELECT * FROM observador_entries WHERE identificacion = ? ORDER BY fecha DESC').all(doc);
  const icfesResults = db.prepare('SELECT r.*, e.titulo AS exam_titulo FROM icfes_results r JOIN icfes_exams e ON e.id = r.exam_id WHERE r.identificacion = ? ORDER BY r.id DESC').all(doc);
  const myVotes = db.prepare('SELECT election_id, candidate_id FROM student_votes WHERE username = ?').all(doc);

  res.json({
    student: { ...student, acudientes: JSON.parse(student.acudientes_json || '[]') },
    grades,
    justifications,
    observador,
    icfesResults,
    myVotes,
  });
});

module.exports = router;
