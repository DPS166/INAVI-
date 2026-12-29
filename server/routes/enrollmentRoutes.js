const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { db, UPLOAD_DIR } = require('../db');
const { requireAuth, requireRole, logAudit } = require('../auth');

const router = express.Router();

// Official Colombian MEN / SIMAT Enrollment Document Checklist
const ENROLLMENT_DOC_CHECKLIST = [
  { key: 'registro_civil', label: 'Registro Civil de Nacimiento', category: 'Identidad', obligatorio: true, hint: 'Legible y en buen estado (obligatorio para todos los grados)' },
  { key: 'tarjeta_identidad', label: 'Tarjeta de Identidad / Cédula / PPT', category: 'Identidad', obligatorio: true, hint: 'Obligatorio desde los 7 años (o Permiso por Protección Temporal / Visa)' },
  { key: 'cedula_acudiente', label: 'Cédula de Ciudadanía del Acudiente', category: 'Identidad', obligatorio: true, hint: 'Documento vigente del padre, madre o acudiente legal' },
  { key: 'eps_sisben', label: 'Certificado EPS o Sisbén Vigente', category: 'Salud', obligatorio: true, hint: 'Afiliación activa al Sistema General de Seguridad Social en Salud' },
  { key: 'notas_anterior', label: 'Boletín o Certificado Grado Anterior', category: 'Académico', obligatorio: true, hint: 'Notas aprobadas firmadas por la institución de procedencia' },
  { key: 'retiro_simat', label: 'Certificado de Retiro / Paz y Salvo SIMAT', category: 'Académico', obligatorio: true, hint: 'Requerido para formalizar traslado sin cruce en SIMAT' },
  { key: 'recibo_publico', label: 'Recibo de Servicio Público Reciente', category: 'Residencia', obligatorio: true, hint: 'Para verificar dirección, barrio y estrato socioeconómico' },
  { key: 'carne_vacunacion', label: 'Carné de Vacunación (PAI)', category: 'Salud', obligatorio: false, hint: 'Obligatorio especialmente para Transición y Primaria' },
  { key: 'foto_carne', label: 'Fotografía Reciente Tamaño Carné', category: 'Otros', obligatorio: false, hint: 'Fondo blanco o azul para carné estudiantil' },
  { key: 'soporte_nee', label: 'Soporte Médico / Discapacidad / NEE', category: 'Salud', obligatorio: false, hint: 'Solo si aplica (se vincula al módulo PIAR)' },
];

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `mat_${Date.now()}_${safe}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 15 * 1024 * 1024 } });

function buildChecklistStatus(documentoEstudiante) {
  const uploaded = db
    .prepare('SELECT * FROM enrollment_documents WHERE documento_estudiante = ? ORDER BY id DESC')
    .all(String(documentoEstudiante).trim());
  const latestByKey = new Map();
  for (const row of uploaded) {
    if (!latestByKey.has(row.doc_key)) latestByKey.set(row.doc_key, row);
  }
  const items = ENROLLMENT_DOC_CHECKLIST.map((def) => {
    const file = latestByKey.get(def.key) || null;
    return {
      ...def,
      uploaded: file,
      estado: file ? file.estado : 'Sin subir',
    };
  });
  const required = items.filter((i) => i.obligatorio);
  const uploadedReq = required.filter((i) => i.uploaded).length;
  const approvedReq = required.filter((i) => i.estado === 'Aprobado').length;
  const rejectedCount = items.filter((i) => i.estado === 'Rechazado').length;
  return {
    items,
    summary: {
      totalRequired: required.length,
      uploadedRequired: uploadedReq,
      approvedRequired: approvedReq,
      rejectedCount,
      allRequiredApproved: approvedReq === required.length && required.length > 0,
      allRequiredUploaded: uploadedReq === required.length && required.length > 0,
    },
  };
}

// 1. Public Checklist Catalog
router.get('/public/enrollment/checklist', (_req, res) => {
  res.json(ENROLLMENT_DOC_CHECKLIST);
});

// 2. Public Status Lookup by student document (for applicant/parent before or after enrollment)
router.get('/public/enrollment/status/:documento', (req, res) => {
  const doc = String(req.params.documento || '').trim();
  const seatRequest = db.prepare('SELECT * FROM seat_requests WHERE documento = ? ORDER BY id DESC LIMIT 1').get(doc);
  const student = db.prepare('SELECT id, identificacion, nombre, apellido, grado, grupo, sede, estado FROM students WHERE identificacion = ?').get(doc);
  if (!seatRequest && !student) {
    return res.status(404).json({ error: 'No se encontró solicitud ni matrícula con ese documento.' });
  }
  const checklist = buildChecklistStatus(doc);
  res.json({
    documento: doc,
    seatRequest: seatRequest || null,
    student: student || null,
    checklist: checklist.items,
    summary: checklist.summary,
  });
});

// 3. Public / Applicant Upload Enrollment Document (by student document)
router.post('/public/enrollment/upload', upload.single('file'), (req, res) => {
  const { documento, doc_key, mock_filename } = req.body || {};
  const doc = String(documento || '').trim();
  if (!doc || !doc_key) {
    return res.status(400).json({ error: 'Documento del estudiante y tipo de archivo son obligatorios.' });
  }
  const def = ENROLLMENT_DOC_CHECKLIST.find((d) => d.key === doc_key);
  if (!def) {
    return res.status(400).json({ error: 'Tipo de documento no válido.' });
  }
  const seatRequest = db.prepare('SELECT id FROM seat_requests WHERE documento = ? ORDER BY id DESC LIMIT 1').get(doc);
  const student = db.prepare('SELECT id FROM students WHERE identificacion = ?').get(doc);
  if (!seatRequest && !student) {
    return res.status(404).json({ error: 'Primero radica tu solicitud de matrícula antes de subir documentos.' });
  }

  const file = req.file;
  const filename = file ? file.filename : (mock_filename || `${doc_key}_${doc}.pdf`);
  const originalName = file ? file.originalname : (mock_filename || `${def.label.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`);
  const sizeBytes = file ? file.size : 2048;
  const mimeType = file ? file.mimetype : 'application/pdf';

  const info = db.prepare(`
    INSERT INTO enrollment_documents (seat_request_id, documento_estudiante, doc_key, doc_label, obligatorio, filename, original_name, size_bytes, mime_type, estado)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente')
  `).run(seatRequest?.id || null, doc, def.key, def.label, def.obligatorio ? 1 : 0, filename, originalName, sizeBytes, mimeType);

  // Sync tiene_boletin flag when previous grade report is uploaded
  if (def.key === 'notas_anterior' && seatRequest) {
    db.prepare('UPDATE seat_requests SET tiene_boletin = 1 WHERE id = ?').run(seatRequest.id);
  }

  logAudit(doc, 'UPLOAD_ENROLL_DOC', 'Documentos Matrícula', `${def.label}: ${originalName}`);
  const status = buildChecklistStatus(doc);
  res.status(201).json({
    id: Number(info.lastInsertRowid),
    original_name: originalName,
    checklist: status.items,
    summary: status.summary,
  });
});

// 4. Authenticated Staff: Get checklist & docs for a student / request
router.get('/enrollment/documents/:documento', requireAuth, (req, res) => {
  const doc = String(req.params.documento || '').trim();
  if (req.user.role === 'ESTUDIANTE' && req.user.username !== doc) {
    return res.status(403).json({ error: 'Solo puedes consultar tus propios documentos.' });
  }
  const status = buildChecklistStatus(doc);
  res.json({ documento: doc, checklist: status.items, summary: status.summary });
});

// 5. Authenticated Staff: Validate (Approve / Reject) an uploaded document
router.put('/enrollment/documents/:id/review', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'AUXILIAR'), (req, res) => {
  const id = Number(req.params.id);
  const { estado, observacion = '' } = req.body || {};
  if (!['Aprobado', 'Rechazado', 'Pendiente'].includes(estado)) {
    return res.status(400).json({ error: 'Estado inválido. Usa Aprobado, Rechazado o Pendiente.' });
  }
  const docRow = db.prepare('SELECT * FROM enrollment_documents WHERE id = ?').get(id);
  if (!docRow) return res.status(404).json({ error: 'Documento no encontrado.' });

  db.prepare(`
    UPDATE enrollment_documents
    SET estado = ?, observacion = ?, revisado_por = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(estado, observacion, req.user.display_name, id);

  logAudit(req.user.username, `DOC_${estado.toUpperCase()}`, 'Validación Matrícula', `${docRow.documento_estudiante} - ${docRow.doc_label}`);
  const status = buildChecklistStatus(docRow.documento_estudiante);
  res.json({ ok: true, checklist: status.items, summary: status.summary });
});

// 6. Download an enrollment document
router.get('/enrollment/documents/file/:id/download', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const docRow = db.prepare('SELECT * FROM enrollment_documents WHERE id = ?').get(id);
  if (!docRow) return res.status(404).json({ error: 'Archivo no encontrado.' });
  if (req.user.role === 'ESTUDIANTE' && req.user.username !== docRow.documento_estudiante) {
    return res.status(403).json({ error: 'Sin permiso para descargar este archivo.' });
  }
  const filePath = path.join(UPLOAD_DIR, docRow.filename);
  if (fs.existsSync(filePath)) {
    return res.download(filePath, docRow.original_name);
  }
  res.setHeader('Content-Disposition', `attachment; filename="${docRow.original_name}"`);
  res.type('text/plain').send(`IE Juan Bautista Migani - Soporte de Matrícula\nDocumento: ${docRow.doc_label}\nEstudiante Doc: ${docRow.documento_estudiante}\nEstado: ${docRow.estado}\n`);
});

// 7. Staff summary of all seat requests enriched with document progress
router.get('/enrollment/requests-enriched', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'AUXILIAR'), (req, res) => {
  const { nombre = '', estado = '', grado = '' } = req.query;
  let sql = 'SELECT * FROM seat_requests WHERE 1=1';
  const params = [];
  if (nombre) { sql += ' AND (estudiante LIKE ? OR documento LIKE ?)'; params.push(`%${nombre}%`, `%${nombre}%`); }
  if (estado) { sql += ' AND estado = ?'; params.push(estado); }
  if (grado) { sql += ' AND grado = ?'; params.push(grado); }
  sql += ' ORDER BY id DESC';
  const rows = db.prepare(sql).all(...params).map((r) => ({
    ...r,
    docSummary: buildChecklistStatus(r.documento).summary,
  }));
  res.json(rows);
});

// 8. Early Academic Warning Report (Riesgo Académico tipo Phidias / Ciudad Educativa)
router.get('/analytics/academic-alerts', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'DOCENTE', 'DOCENTE_APOYO'), (req, res) => {
  const { grado = '', area = '', periodo = '1' } = req.query;
  let sql = `
    SELECT g.*, st.identificacion, st.nombre, st.apellido, st.grado, st.grupo, sub.nombre AS asignatura, sub.area
    FROM grades_records g
    JOIN students st ON st.id = g.student_id
    JOIN subjects sub ON sub.id = g.subject_id
    WHERE g.periodo = ?
  `;
  const params = [String(periodo)];
  if (grado) { sql += ' AND st.grado = ?'; params.push(grado); }
  if (area) { sql += ' AND sub.area = ?'; params.push(area); }
  const rows = db.prepare(sql).all(...params);

  const byStudent = new Map();
  for (const r of rows) {
    if (!byStudent.has(r.student_id)) {
      byStudent.set(r.student_id, {
        student_id: r.student_id,
        identificacion: r.identificacion,
        nombre_completo: `${r.apellido} ${r.nombre}`,
        grado: r.grado,
        grupo: r.grupo,
        notas: [],
        bajas: 0,
        fallas: 0,
      });
    }
    const entry = byStudent.get(r.student_id);
    entry.notas.push(Number(r.nota_final || 0));
    if (Number(r.nota_final || 0) > 0 && Number(r.nota_final || 0) < 3.0) entry.bajas++;
    entry.fallas += Number(r.fi || 0);
  }

  const ranking = Array.from(byStudent.values()).map((st) => {
    const avg = st.notas.length ? Number((st.notas.reduce((a, b) => a + b, 0) / st.notas.length).toFixed(2)) : 0;
    const riesgo = st.bajas >= 2 || avg < 3.0 ? 'Alto' : st.bajas === 1 || avg < 3.4 ? 'Medio' : 'Bajo';
    return { ...st, promedio: avg, materias: st.notas.length, riesgo };
  }).sort((a, b) => b.promedio - a.promedio);

  const areaPromedio = ranking.length
    ? Number((ranking.reduce((a, b) => a + b.promedio, 0) / ranking.length).toFixed(2))
    : 0;

  res.json({
    periodo,
    totalEstudiantes: ranking.length,
    promedioGeneral: areaPromedio,
    enRiesgo: ranking.filter((r) => r.riesgo !== 'Bajo').length,
    ranking,
  });
});

module.exports = router;
