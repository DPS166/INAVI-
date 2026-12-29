const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'migani.db');
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, 'uploads');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'DOCENTE',
      firstname TEXT NOT NULL,
      lastname TEXT NOT NULL,
      display_name TEXT NOT NULL,
      cargo TEXT NOT NULL DEFAULT 'Docente',
      sede TEXT NOT NULL DEFAULT 'Principal',
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      signature_data TEXT DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      identificacion TEXT UNIQUE NOT NULL,
      nombre TEXT NOT NULL,
      apellido TEXT NOT NULL,
      anio_lectivo TEXT NOT NULL DEFAULT '2026',
      grado TEXT NOT NULL,
      grupo TEXT NOT NULL DEFAULT '01',
      especialidad TEXT NOT NULL DEFAULT 'Académica',
      sede TEXT NOT NULL DEFAULT 'Principal',
      estado TEXT NOT NULL DEFAULT 'Activo',
      acudientes_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      area TEXT NOT NULL,
      grado TEXT NOT NULL DEFAULT 'Todos',
      intensidad_horaria INTEGER NOT NULL DEFAULT 3,
      docente_nombre TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS grades_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      anio_lectivo TEXT NOT NULL DEFAULT '2026',
      periodo TEXT NOT NULL DEFAULT '1',
      nota_parcial REAL NOT NULL DEFAULT 0,
      nota_final REAL NOT NULL DEFAULT 0,
      desempeno TEXT NOT NULL DEFAULT 'Básico',
      observaciones TEXT DEFAULT '',
      docente_nombre TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS attendance_students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha TEXT NOT NULL,
      asignatura TEXT NOT NULL,
      anio_lectivo TEXT NOT NULL DEFAULT '2026',
      grado TEXT NOT NULL,
      grupo TEXT NOT NULL,
      registrado_por TEXT NOT NULL,
      hora TEXT NOT NULL,
      detalles_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attendance_teachers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha TEXT NOT NULL,
      sede TEXT NOT NULL,
      registrado_por TEXT NOT NULL,
      hora TEXT NOT NULL,
      detalles_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS document_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      descripcion TEXT DEFAULT '',
      obligatorio INTEGER NOT NULL DEFAULT 0,
      activo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS allowed_extensions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      extension TEXT UNIQUE NOT NULL,
      activo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS document_periods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      anio TEXT NOT NULL DEFAULT '2026',
      activo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS uploaded_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      mime_type TEXT DEFAULT 'application/octet-stream',
      storage_type TEXT NOT NULL DEFAULT 'Local',
      tipo_documento TEXT NOT NULL,
      periodo TEXT NOT NULL DEFAULT 'Periodo 1 - 2026',
      subject_id INTEGER DEFAULT NULL,
      descripcion TEXT DEFAULT '',
      uploaded_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS discipline_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      docente_encargado TEXT NOT NULL,
      semana TEXT NOT NULL,
      fecha_envio TEXT NOT NULL,
      sede TEXT NOT NULL DEFAULT 'Principal',
      estado TEXT NOT NULL DEFAULT 'Enviado',
      aspectos_positivos TEXT DEFAULT '',
      aspectos_mejorar TEXT DEFAULT '',
      compromisos TEXT DEFAULT '',
      casos_especiales TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS justifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      estudiante_nombre TEXT NOT NULL,
      identificacion TEXT DEFAULT '',
      curso TEXT NOT NULL,
      fecha_inicio TEXT NOT NULL,
      fecha_fin TEXT NOT NULL,
      dias INTEGER NOT NULL DEFAULT 1,
      motivo TEXT NOT NULL,
      fecha_autorizacion TEXT NOT NULL,
      autorizado_por TEXT DEFAULT 'Coordinación',
      estado TEXT NOT NULL DEFAULT 'Autorizada',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS aae_agreements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha TEXT NOT NULL,
      cedula TEXT NOT NULL,
      profesor TEXT NOT NULL,
      asignatura TEXT NOT NULL,
      grado TEXT NOT NULL,
      periodo TEXT NOT NULL DEFAULT '1',
      observaciones TEXT DEFAULT '',
      acuerdos_texto TEXT DEFAULT '',
      firmado INTEGER NOT NULL DEFAULT 1,
      fecha_firma TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS actas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      categoria TEXT NOT NULL,
      numero_acta TEXT NOT NULL,
      fecha TEXT NOT NULL,
      titulo_area_tipo TEXT NOT NULL,
      grado TEXT DEFAULT '',
      periodo TEXT DEFAULT '1',
      elaboro TEXT NOT NULL,
      usuario TEXT NOT NULL,
      objetivo TEXT DEFAULT '',
      desarrollo TEXT DEFAULT '',
      compromisos TEXT DEFAULT '',
      asistentes TEXT DEFAULT '',
      firmado INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS grade_novelties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      anio_lectivo TEXT NOT NULL DEFAULT '2026',
      grado TEXT NOT NULL,
      grupo TEXT NOT NULL DEFAULT '01',
      asignatura TEXT NOT NULL,
      estudiante TEXT NOT NULL,
      docente TEXT NOT NULL,
      tipo_novedad TEXT NOT NULL,
      descripcion TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'Pendiente',
      fecha TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS piar_cases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      estudiante_nombre TEXT NOT NULL,
      identificacion TEXT DEFAULT '',
      anio_lectivo TEXT NOT NULL DEFAULT '2026',
      grado TEXT NOT NULL,
      grupo TEXT NOT NULL DEFAULT '01',
      nee TEXT NOT NULL,
      docente_apoyo TEXT NOT NULL,
      entorno TEXT DEFAULT '',
      ajustes TEXT DEFAULT '',
      recomendaciones TEXT DEFAULT '',
      observaciones TEXT DEFAULT '',
      seguimientos_json TEXT NOT NULL DEFAULT '[]',
      estado TEXT NOT NULL DEFAULT 'Activo',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS teacher_incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha TEXT NOT NULL,
      cedula TEXT NOT NULL,
      docente_nombre TEXT NOT NULL,
      sede TEXT NOT NULL DEFAULT 'Principal',
      tipo_incidente TEXT NOT NULL,
      descripcion TEXT NOT NULL,
      acciones_tomadas TEXT DEFAULT '',
      estado TEXT NOT NULL DEFAULT 'En Revisión',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS teacher_permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      radicado TEXT NOT NULL,
      fecha_solicitud TEXT NOT NULL,
      cedula TEXT NOT NULL,
      nombres TEXT NOT NULL,
      cargo TEXT NOT NULL,
      motivo TEXT NOT NULL,
      duracion TEXT NOT NULL,
      desde TEXT NOT NULL,
      hora_inicio TEXT NOT NULL,
      hora_fin TEXT NOT NULL,
      observaciones TEXT DEFAULT '',
      archivo_soporte TEXT DEFAULT '',
      estado TEXT NOT NULL DEFAULT 'Pendiente',
      justificacion_respuesta TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS teacher_leaves (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha_solicitud TEXT NOT NULL,
      anio TEXT NOT NULL DEFAULT '2026',
      nombres TEXT NOT NULL,
      cargo TEXT NOT NULL,
      motivo TEXT NOT NULL,
      duracion TEXT NOT NULL,
      desde TEXT NOT NULL,
      hasta TEXT NOT NULL,
      observaciones TEXT DEFAULT '',
      archivo_soporte TEXT DEFAULT '',
      usuario TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS parent_attentions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha TEXT NOT NULL,
      hora TEXT NOT NULL DEFAULT '08:00',
      profesor TEXT NOT NULL,
      estudiante TEXT NOT NULL,
      acudiente TEXT NOT NULL,
      grado TEXT NOT NULL,
      motivo TEXT NOT NULL,
      acuerdos TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS image_authorizations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha TEXT NOT NULL,
      estudiante TEXT NOT NULL,
      documento_estudiante TEXT NOT NULL,
      grado TEXT NOT NULL,
      acudiente TEXT NOT NULL,
      documento_acudiente TEXT NOT NULL,
      autoriza TEXT NOT NULL DEFAULT 'Sí',
      observaciones TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS performance_evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      anio TEXT NOT NULL DEFAULT '2026',
      docente_cedula TEXT NOT NULL,
      docente_nombre TEXT NOT NULL,
      cargo TEXT NOT NULL DEFAULT 'Docente Aula 1278',
      competencia TEXT NOT NULL,
      evidencia TEXT NOT NULL,
      puntaje REAL NOT NULL DEFAULT 90,
      observaciones TEXT DEFAULT '',
      estado TEXT NOT NULL DEFAULT 'Evaluado',
      fecha TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS elections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      cargo TEXT NOT NULL,
      anio TEXT NOT NULL DEFAULT '2026',
      estado TEXT NOT NULL DEFAULT 'Activa',
      fecha_inicio TEXT NOT NULL,
      fecha_fin TEXT NOT NULL,
      total_habilitados INTEGER NOT NULL DEFAULT 775
    );

    CREATE TABLE IF NOT EXISTS election_candidates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      election_id INTEGER NOT NULL,
      nombre TEXT NOT NULL,
      grado TEXT NOT NULL,
      tarjeton_num TEXT NOT NULL,
      propuesta TEXT DEFAULT '',
      votos INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS election_grade_stats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      election_id INTEGER NOT NULL,
      grado TEXT NOT NULL,
      habilitados INTEGER NOT NULL DEFAULT 0,
      votos_emitidos INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS icfes_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      area TEXT NOT NULL,
      competencia TEXT NOT NULL,
      grado TEXT NOT NULL DEFAULT '11°',
      enunciado TEXT NOT NULL,
      opcion_a TEXT NOT NULL,
      opcion_b TEXT NOT NULL,
      opcion_c TEXT NOT NULL,
      opcion_d TEXT NOT NULL,
      respuesta_correcta TEXT NOT NULL,
      docente TEXT NOT NULL DEFAULT 'Equipo Docente'
    );

    CREATE TABLE IF NOT EXISTS icfes_exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      area TEXT NOT NULL,
      grado TEXT NOT NULL DEFAULT '11°',
      question_ids_json TEXT NOT NULL DEFAULT '[]',
      duracion_min INTEGER NOT NULL DEFAULT 60,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS icfes_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL,
      estudiante_nombre TEXT NOT NULL,
      identificacion TEXT NOT NULL,
      puntaje INTEGER NOT NULL,
      total_preguntas INTEGER NOT NULL,
      fecha TEXT NOT NULL,
      FOREIGN KEY (exam_id) REFERENCES icfes_exams(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS seat_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      estudiante TEXT NOT NULL,
      documento TEXT NOT NULL,
      grado TEXT NOT NULL,
      anio_lectivo TEXT NOT NULL DEFAULT '2026',
      acudiente TEXT NOT NULL,
      telefono TEXT NOT NULL,
      fecha_solicitud TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'Pendiente',
      tiene_boletin INTEGER NOT NULL DEFAULT 1,
      observaciones TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS scholar_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      titulo TEXT NOT NULL,
      contenido TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#fef3c7',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS scholar_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      remitente TEXT NOT NULL,
      destinatario TEXT NOT NULL,
      asunto TEXT NOT NULL,
      mensaje TEXT NOT NULL,
      leido INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS scholar_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      fecha TEXT NOT NULL,
      tipo TEXT NOT NULL DEFAULT 'Académico',
      descripcion TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      accion TEXT NOT NULL,
      modulo TEXT NOT NULL,
      detalle TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS academic_periods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      anio_lectivo TEXT NOT NULL DEFAULT '2026',
      codigo TEXT NOT NULL,
      nombre TEXT NOT NULL,
      peso_porcentaje INTEGER NOT NULL DEFAULT 25,
      fecha_inicio TEXT NOT NULL,
      fecha_fin TEXT NOT NULL,
      abierto_notas INTEGER NOT NULL DEFAULT 1,
      permitir_actividades INTEGER NOT NULL DEFAULT 1,
      permitir_recuperaciones INTEGER NOT NULL DEFAULT 1,
      visible_boletin INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS teacher_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      docente_nombre TEXT NOT NULL,
      subject_id INTEGER NOT NULL,
      asignatura TEXT NOT NULL,
      grado TEXT NOT NULL,
      grupo TEXT NOT NULL DEFAULT '01',
      anio_lectivo TEXT NOT NULL DEFAULT '2026',
      intensidad_horaria INTEGER NOT NULL DEFAULT 3,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS gradebook_backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      docente_nombre TEXT NOT NULL,
      asignatura TEXT NOT NULL,
      grado TEXT NOT NULL,
      grupo TEXT NOT NULL,
      periodo TEXT NOT NULL,
      accion TEXT NOT NULL DEFAULT 'Ingreso / Guardado',
      ip_origen TEXT DEFAULT '127.0.0.1',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS indicator_bank (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      area TEXT NOT NULL,
      asignatura TEXT NOT NULL,
      grado TEXT NOT NULL,
      periodo TEXT NOT NULL DEFAULT '1',
      tipo TEXT NOT NULL DEFAULT 'Cognitivo',
      descripcion TEXT NOT NULL,
      docente TEXT NOT NULL DEFAULT 'Equipo Docente'
    );

    CREATE TABLE IF NOT EXISTS observador_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      identificacion TEXT NOT NULL,
      estudiante_nombre TEXT NOT NULL,
      grado TEXT NOT NULL,
      grupo TEXT NOT NULL DEFAULT '01',
      tipo TEXT NOT NULL DEFAULT 'Académico',
      descripcion TEXT NOT NULL,
      compromisos TEXT DEFAULT '',
      autor TEXT NOT NULL,
      fecha TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      election_id INTEGER NOT NULL,
      username TEXT NOT NULL,
      candidate_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(election_id, username)
    );

    CREATE TABLE IF NOT EXISTS enrollment_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seat_request_id INTEGER,
      documento_estudiante TEXT NOT NULL,
      doc_key TEXT NOT NULL,
      doc_label TEXT NOT NULL,
      obligatorio INTEGER NOT NULL DEFAULT 1,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      mime_type TEXT DEFAULT 'application/pdf',
      estado TEXT NOT NULL DEFAULT 'Pendiente',
      observacion TEXT DEFAULT '',
      revisado_por TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const gradeCols = db.prepare('PRAGMA table_info(grades_records)').all().map((c) => c.name);
  const additions = [
    ['cognitivo', 'REAL NOT NULL DEFAULT 0'],
    ['actitudinal', 'REAL NOT NULL DEFAULT 0'],
    ['convivencia', 'REAL NOT NULL DEFAULT 0'],
    ['fj', 'INTEGER NOT NULL DEFAULT 0'],
    ['fi', 'INTEGER NOT NULL DEFAULT 0'],
    ['nota_recuperacion', 'REAL DEFAULT NULL'],
  ];
  for (const [col, def] of additions) {
    if (!gradeCols.includes(col)) {
      db.exec(`ALTER TABLE grades_records ADD COLUMN ${col} ${def};`);
    }
  }

  const studentCols = db.prepare('PRAGMA table_info(students)').all().map((c) => c.name);
  if (!studentCols.includes('foto_url')) {
    db.exec("ALTER TABLE students ADD COLUMN foto_url TEXT DEFAULT '';");
  }
  if (!studentCols.includes('rh')) {
    db.exec("ALTER TABLE students ADD COLUMN rh TEXT DEFAULT 'O+';");
  }
  if (!studentCols.includes('tipo_documento')) {
    db.exec("ALTER TABLE students ADD COLUMN tipo_documento TEXT DEFAULT 'TI';");
  }

  const reqCols = db.prepare('PRAGMA table_info(seat_requests)').all().map((c) => c.name);
  if (!reqCols.includes('tipo_documento')) {
    db.exec("ALTER TABLE seat_requests ADD COLUMN tipo_documento TEXT DEFAULT 'TI';");
  }
  if (!reqCols.includes('notif_whatsapp_autorizado')) {
    db.exec('ALTER TABLE seat_requests ADD COLUMN notif_whatsapp_autorizado INTEGER NOT NULL DEFAULT 0;');
  }
  if (!reqCols.includes('notif_whatsapp_telefono')) {
    db.exec("ALTER TABLE seat_requests ADD COLUMN notif_whatsapp_telefono TEXT DEFAULT '';");
  }

  if (!studentCols.includes('notif_whatsapp_autorizado')) {
    db.exec('ALTER TABLE students ADD COLUMN notif_whatsapp_autorizado INTEGER NOT NULL DEFAULT 0;');
  }
  if (!studentCols.includes('notif_whatsapp_telefono')) {
    db.exec("ALTER TABLE students ADD COLUMN notif_whatsapp_telefono TEXT DEFAULT '';");
  }

  const novCols = db.prepare('PRAGMA table_info(grade_novelties)').all().map((c) => c.name);
  const novAdditions = [
    ['docente_username', "TEXT DEFAULT ''"],
    ['archivo_url', "TEXT DEFAULT ''"],
    ['archivo_nombre', "TEXT DEFAULT ''"],
    ['observacion_revision', "TEXT DEFAULT ''"],
    ['revisado_por', "TEXT DEFAULT ''"],
  ];
  for (const [col, def] of novAdditions) {
    if (!novCols.includes(col)) {
      db.exec(`ALTER TABLE grade_novelties ADD COLUMN ${col} ${def};`);
    }
  }

  const evalCols = db.prepare('PRAGMA table_info(performance_evaluations)').all().map((c) => c.name);
  const evalAdditions = [
    ['evidencia_url', "TEXT DEFAULT ''"],
    ['archivo_url', "TEXT DEFAULT ''"],
    ['archivo_nombre', "TEXT DEFAULT ''"],
    ['autoevaluacion_puntaje', 'REAL DEFAULT NULL'],
    ['autoevaluacion_justificacion', "TEXT DEFAULT ''"],
    ['evaluado_por', "TEXT DEFAULT ''"],
    ['fecha_evaluacion', "TEXT DEFAULT ''"],
  ];
  for (const [col, def] of evalAdditions) {
    if (!evalCols.includes(col)) {
      db.exec(`ALTER TABLE performance_evaluations ADD COLUMN ${col} ${def};`);
    }
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS entry_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo_persona TEXT NOT NULL,
      person_id INTEGER,
      identificacion TEXT NOT NULL,
      nombre_completo TEXT NOT NULL,
      grado TEXT DEFAULT '',
      grupo TEXT DEFAULT '',
      cargo_sede TEXT DEFAULT '',
      foto_url TEXT DEFAULT '',
      fecha TEXT NOT NULL,
      hora_ingreso TEXT NOT NULL,
      hora_salida TEXT DEFAULT '',
      estado TEXT NOT NULL DEFAULT 'PUNTUAL',
      jornada TEXT NOT NULL DEFAULT 'UNICA',
      metodo TEXT NOT NULL DEFAULT 'ESCANER',
      registrado_por TEXT DEFAULT 'porteria',
      notif_estado TEXT NOT NULL DEFAULT 'NO_APLICA',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_entry_logs_fecha ON entry_logs(fecha);
    CREATE INDEX IF NOT EXISTS idx_entry_logs_ident ON entry_logs(identificacion);

    CREATE TABLE IF NOT EXISTS whatsapp_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_log_id INTEGER,
      destinatario TEXT DEFAULT '',
      telefono TEXT NOT NULL,
      mensaje TEXT NOT NULL,
      proveedor TEXT NOT NULL DEFAULT 'simulation',
      estado TEXT NOT NULL DEFAULT 'PENDIENTE',
      respuesta TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      sent_at TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS user_read_state (
      user_id INTEGER NOT NULL,
      key TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      PRIMARY KEY (user_id, key)
    );
  `);
}

module.exports = {
  db,
  DB_PATH,
  UPLOAD_DIR,
  initSchema,
  hashPassword,
  verifyPassword,
};
