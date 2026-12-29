const { db, initSchema, hashPassword } = require('./db');

const FIRST_NAMES_F = [
  'VALENTINA', 'SOFÍA', 'CAMILA', 'ISABELLA', 'MARÍA JOSÉ', 'LUCÍA', 'GABRIELA', 'DANIELA',
  'LAURA', 'SARAH', 'EMILY', 'MARIANA', 'ANTONELLA', 'SALOMÉ', 'NATALIA', 'PAULA',
  'VALERIA', 'JULIANA', 'MANUELA', 'SAMANTHA', 'NICOLE', 'CAROLINA', 'ANDREA', 'ELENA',
];
const FIRST_NAMES_M = [
  'SANTIAGO', 'MATEO', 'SEBASTIÁN', 'ALEJANDRO', 'SAMUEL', 'JUAN PABLO', 'DANIEL', 'NICOLÁS',
  'DAVID', 'TOMÁS', 'EMILIANO', 'DYLAN', 'MIGUEL ÁNGEL', 'MARTÍN', 'FELIPE', 'ANDRÉS',
  'JOSHUA', 'SIMÓN', 'ISAAC', 'CARLOS', 'KEVIN', 'ESTEBAN', 'LUCAS', 'GABRIEL',
];
const LAST_NAMES = [
  'ROJAS', 'GUTIÉRREZ', 'MORALES', 'CASTRO', 'MARTÍNEZ', 'SILVA', 'OSPINA', 'CARDONA',
  'BENAVIDES', 'QUINTERO', 'TOVAR', 'ALARCÓN', 'PERDOMO', 'SALAZAR', 'DÍAZ', 'HEREDIA',
  'TRUJILLO', 'CUELLAR', 'RAMOS', 'VERA', 'PARRA', 'MUÑOZ', 'SÁNCHEZ', 'PÉREZ',
  'GÓMEZ', 'LÓPEZ', 'HERNÁNDEZ', 'RODRÍGUEZ', 'GARCÍA', 'VARGAS', 'MEDINA', 'SUÁREZ',
  'RAMÍREZ', 'MENDOZA', 'ORTIZ', 'RÍOS', 'HERRERA', 'CRUZ', 'LEÓN', 'VEGA',
];

const TEACHER_PROFILES = [
  ['1004567890', 'CARLOS ANDRÉS', 'MENDOZA RUIZ', 'DOCENTE', 'Docente Matemáticas', 'SECUNDARIA', 'cmendoza@colegio.edu.co'],
  ['1009988776', 'MARÍA FERNANDA', 'LÓPEZ GÓMEZ', 'DOCENTE', 'Docente Lengua Castellana', 'SECUNDARIA', 'mlopez@colegio.edu.co'],
  ['1007654321', 'LAURA PATRICIA', 'RAMÍREZ ORTIZ', 'DOCENTE_APOYO', 'Docente de Apoyo Pedagógico', 'DOCENTE APOYO', 'lramirez@colegio.edu.co'],
  ['1005544332', 'JORGE ELIÉCER', 'VARGAS CASTRO', 'DOCENTE', 'Docente Primaria', 'PRIMARIA', 'jvargas@colegio.edu.co'],
  ['1011000001', 'SANDRA MILENA', 'TOVAR PERDOMO', 'DOCENTE', 'Docente Inglés', 'SECUNDARIA', 'stovar@colegio.edu.co'],
  ['1011000002', 'ANDRÉS FELIPE', 'SALAZAR DÍAZ', 'DOCENTE', 'Docente Física', 'SECUNDARIA', 'asalazar@colegio.edu.co'],
  ['1011000003', 'CLAUDIA PATRICIA', 'MEDINA RÍOS', 'DOCENTE', 'Docente Química', 'SECUNDARIA', 'cmedina@colegio.edu.co'],
  ['1011000004', 'RICARDO JOSÉ', 'QUINTERO VERA', 'DOCENTE', 'Docente Ciencias Sociales', 'SECUNDARIA', 'rquintero@colegio.edu.co'],
  ['1011000005', 'DIANA MARCELA', 'CARDONA MUÑOZ', 'DOCENTE', 'Docente Ciencias Naturales', 'SECUNDARIA', 'dcardona@colegio.edu.co'],
  ['1011000006', 'HÉCTOR FABIO', 'SILVA CUELLAR', 'DOCENTE', 'Docente Tecnología e Informática', 'SECUNDARIA', 'hsilva@colegio.edu.co'],
  ['1011000007', 'YULIETH PAOLA', 'OSPINA SÁNCHEZ', 'DOCENTE', 'Docente Educación Artística', 'SECUNDARIA', 'yospina@colegio.edu.co'],
  ['1011000008', 'ÓSCAR IVÁN', 'TRUJILLO LEÓN', 'DOCENTE', 'Docente Educación Física', 'SECUNDARIA', 'otrujillo@colegio.edu.co'],
  ['1011000009', 'MARTHA LUCÍA', 'BENAVIDES PÉREZ', 'DOCENTE', 'Docente Filosofía y Ética', 'SECUNDARIA', 'mbenavides@colegio.edu.co'],
  ['1011000010', 'FELIPE ANTONIO', 'HERNÁNDEZ VEGA', 'DOCENTE', 'Docente Primaria 1°-2°', 'PRIMARIA', 'fhernandez@colegio.edu.co'],
  ['1011000011', 'GLORIA ESPERANZA', 'RAMOS CRUZ', 'DOCENTE', 'Docente Primaria 3°-4°', 'PRIMARIA', 'gramos@colegio.edu.co'],
  ['1011000012', 'NÉSTOR RAÚL', 'GARCÍA HERRERA', 'DOCENTE', 'Docente Primaria 5°', 'PRIMARIA', 'ngarcia@colegio.edu.co'],
  ['1011000013', 'PATRICIA ELENA', 'SUÁREZ GÓMEZ', 'DOCENTE', 'Docente Transición', 'PRIMARIA', 'psuarez@colegio.edu.co'],
];

const DIRECTIVO_PROFILES = [
  ['1117000100', 'ALBERTO', 'MORALES RESTREPO', 'DIRECTIVO', 'Rector Institucional', 'DIRECTIVO', 'rectoria@colegio.edu.co'],
  ['1117000111', 'HELENA', 'CASTAÑEDA VARGAS', 'DIRECTIVO', 'Coordinadora Académica', 'DIRECTIVO', 'coordinacion@colegio.edu.co'],
  ['1117222333', 'LUISA FERNANDA', 'ROJAS OSPINA', 'AUXILIAR', 'Secretaria Académica', 'ADMINISTRATIVO', 'secretaria@colegio.edu.co'],
];

const GRADES_DISTRIBUTION = [
  ['Transición', '01', 'PRIMARIA', 38],
  ['1°', '01', 'PRIMARIA', 38],
  ['2°', '01', 'PRIMARIA', 40],
  ['3°', '01', 'PRIMARIA', 40],
  ['4°', '01', 'PRIMARIA', 42],
  ['5°', '01', 'PRIMARIA', 42],
  ['6°', '01', 'SECUNDARIA', 28],
  ['6°', '02', 'SECUNDARIA', 28],
  ['7°', '01', 'SECUNDARIA', 28],
  ['7°', '02', 'SECUNDARIA', 26],
  ['8°', '01', 'SECUNDARIA', 26],
  ['8°', '02', 'SECUNDARIA', 26],
  ['9°', '01', 'SECUNDARIA', 25],
  ['9°', '02', 'SECUNDARIA', 25],
  ['10°', '01', 'SECUNDARIA', 24],
  ['11°', '01', 'SECUNDARIA', 24],
];
// Sum check: 38+38+40+40+42+42 = 240; 28+28+28+26+26+26+25+25+24+24 = 260 -> Total = 500!

const calcDesempeno = (n) => (n >= 4.6 ? 'Superior' : n >= 4.0 ? 'Alto' : n >= 3.0 ? 'Básico' : 'Bajo');

function seedDemo500() {
  initSchema();

  console.log('Seed 500: Configurando parámetros institucionales...');
  const upsertSetting = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING'
  );
  const brandingDefaults = [
    ['institution_name', 'IE Juan Bautista Migani'],
    ['institution_city', 'Florencia, Caquetá'],
    ['institution_nit', '800.123.456-7'],
    ['institution_dane', '118001000234'],
    ['school_year', '2026'],
    ['slogan', 'Accede a la plataforma de gestión de documentos institucionales de manera segura y eficiente'],
    ['theme_primary', '#4361ee'],
    ['theme_secondary', '#3f37c9'],
    ['theme_topbar_start', '#9b59b6'],
    ['theme_topbar_end', '#8e44ad'],
    ['institution_logo_url', ''],
  ];
  for (const [k, v] of brandingDefaults) upsertSetting.run(k, v);

  // Admin creator account
  const adminHash = hashPassword('1117517658');
  db.prepare(`
    INSERT OR IGNORE INTO users (username, password_hash, role, firstname, lastname, display_name, cargo, sede, email, phone, active)
    VALUES ('1117517658', ?, 'ADMIN', 'DRIGOBERTO', 'PARRA', 'DRIGOBERTO PARRA', 'Administrador del Sistema (Creador)', 'Principal', 'admin@colegio.edu.co', '3236389662', 1)
  `).run(adminHash);

  // Clear non-admin staff seed only if we want exact counts? Keep existing IDs safe by upsert/insert ignore
  const staffPwdHash = hashPassword('123456');
  const upsertUser = db.prepare(`
    INSERT INTO users (username, password_hash, role, firstname, lastname, display_name, cargo, sede, email, phone, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '3110000000', 1)
    ON CONFLICT(username) DO UPDATE SET
      role = excluded.role,
      cargo = excluded.cargo,
      sede = excluded.sede,
      active = 1
  `);

  for (const [u, fn, ln, role, cargo, sede, email] of DIRECTIVO_PROFILES) {
    upsertUser.run(u, staffPwdHash, role, fn, ln, `${fn} ${ln}`, cargo, sede, email);
  }
  for (const [u, fn, ln, role, cargo, sede, email] of TEACHER_PROFILES) {
    upsertUser.run(u, staffPwdHash, role, fn, ln, `${fn} ${ln}`, cargo, sede, email);
  }

  // Ensure exact 500 demo students exist (without duplicating existing rows)
  const existingStudents = db.prepare('SELECT COUNT(*) AS c FROM students').get().c;
  const targetTotal = 500;

  if (existingStudents < targetTotal) {
    const insStudent = db.prepare(`
      INSERT OR IGNORE INTO students (identificacion, nombre, apellido, anio_lectivo, grado, grupo, especialidad, sede, estado, acudientes_json)
      VALUES (?, ?, ?, '2026', ?, ?, ?, ?, 'Activo', ?)
    `);
    const insStuUser = db.prepare(`
      INSERT OR IGNORE INTO users (username, password_hash, role, firstname, lastname, display_name, cargo, sede, email, phone, active)
      VALUES (?, ?, 'ESTUDIANTE', ?, ?, ?, ?, ?, '', ?, 1)
    `);

    const defaultStuHash = hashPassword('123456'); // Fast bulk hash; individual demo 1098765432 keeps its own doc password
    let created = 0;
    let seq = 1;

    db.exec('BEGIN');
    try {
      for (const [grado, grupo, sede, count] of GRADES_DISTRIBUTION) {
        const esp = sede === 'PRIMARIA' ? (grado === 'Transición' ? 'Preescolar' : 'Básica Primaria') : 'Académica';
        for (let i = 0; i < count; i++) {
          const currentCount = existingStudents + created;
          if (currentCount >= targetTotal) break;

          const doc = String(2026000000 + seq);
          const isFemale = seq % 2 === 0;
          const fname = isFemale
            ? FIRST_NAMES_F[seq % FIRST_NAMES_F.length]
            : FIRST_NAMES_M[seq % FIRST_NAMES_M.length];
          const lname1 = LAST_NAMES[(seq * 3) % LAST_NAMES.length];
          const lname2 = LAST_NAMES[(seq * 7 + 5) % LAST_NAMES.length];
          const lname = `${lname1} ${lname2}`;
          const guardianName = `${isFemale ? 'MARTHA' : 'CARLOS'} ${lname1}`;
          const guardianPhone = `31${String(10000000 + seq * 137).slice(0, 8)}`;
          const acudientes = JSON.stringify([{ cc: String(40000000 + seq), nombre: guardianName, celular: guardianPhone }]);

          const stOut = insStudent.run(doc, fname, lname, grado, grupo, esp, sede, acudientes);
          if (stOut.changes > 0) {
            insStuUser.run(doc, defaultStuHash, fname, lname, `${fname} ${lname}`, `Estudiante ${grado}`, sede, guardianPhone);
            created++;
          }
          seq++;
        }
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    console.log(`Seed 500: Creados ${created} estudiantes nuevos.`);
  }

  // Ensure grades exist across subjects for students so stats & alerts are rich
  const gradesCount = db.prepare('SELECT COUNT(*) AS c FROM grades_records').get().c;
  if (gradesCount < 1500) {
    const students = db.prepare('SELECT id, grado, grupo FROM students').all();
    const subjects = db.prepare('SELECT id, nombre FROM subjects LIMIT 6').all();
    const teachers = db.prepare("SELECT id, display_name FROM users WHERE role = 'DOCENTE'").all();
    const insGrade = db.prepare(`
      INSERT INTO grades_records (student_id, subject_id, anio_lectivo, periodo, cognitivo, actitudinal, convivencia, nota_parcial, nota_final, desempeno, fj, fi, observaciones, docente_nombre)
      VALUES (?, ?, '2026', '1', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const existsStmt = db.prepare('SELECT 1 FROM grades_records WHERE student_id = ? AND subject_id = ? AND anio_lectivo = ? AND periodo = ?');

    let addedGrades = 0;
    db.exec('BEGIN');
    try {
      for (let i = 0; i < students.length; i++) {
        const st = students[i];
        for (let j = 0; j < subjects.length; j++) {
          const sub = subjects[j];
          if (existsStmt.get(st.id, sub.id, '2026', '1')) continue;
          // Realistic distribution: mostly 3.1–4.9, ~12% below 3.0 for alerts/recuperaciones
          const seedVal = (st.id * 17 + sub.id * 31) % 100;
          let nota;
          if (seedVal < 12) nota = Number((2.0 + (seedVal % 9) * 0.1).toFixed(1));
          else nota = Number((3.0 + ((seedVal - 12) % 20) * 0.1).toFixed(1));
          const cog = Number(Math.min(5.0, Math.max(1.0, nota - 0.1)).toFixed(1));
          const act = Number(Math.min(5.0, Math.max(1.0, nota + 0.2)).toFixed(1));
          const conv = Number(Math.min(5.0, Math.max(2.5, nota + 0.3)).toFixed(1));
          const t = teachers[(i + j) % teachers.length];
          const fi = nota < 3.0 ? 2 + (seedVal % 4) : (seedVal % 3 === 0 ? 1 : 0);
          const fj = seedVal % 5 === 0 ? 1 : 0;
          const obs = nota >= 4.0 ? 'Buen desempeño académico.' : nota >= 3.0 ? 'Desempeño básico, puede mejorar.' : 'Requiere plan de apoyo y recuperación.';
          insGrade.run(st.id, sub.id, cog, act, conv, cog, nota, calcDesempeno(nota), fj, fi, obs, t?.display_name || 'Equipo Docente');
          addedGrades++;
        }
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    console.log(`Seed 500: Creadas ${addedGrades} calificaciones.`);
  }

  // Ensure all 17 teachers have at least 1 assignment in Carga Académica
  const teachersAll = db.prepare("SELECT id, display_name FROM users WHERE role IN ('DOCENTE', 'DOCENTE_APOYO')").all();
  const subjectsAll = db.prepare('SELECT id, nombre FROM subjects').all();
  const assignCheck = db.prepare('SELECT COUNT(*) AS c FROM teacher_assignments WHERE user_id = ?');
  const insAssign = db.prepare(`
    INSERT INTO teacher_assignments (user_id, docente_nombre, subject_id, asignatura, grado, grupo, anio_lectivo, intensidad_horaria)
    VALUES (?, ?, ?, ?, ?, ?, '2026', ?)
  `);
  for (let i = 0; i < teachersAll.length; i++) {
    const t = teachersAll[i];
    if (assignCheck.get(t.id).c === 0) {
      const [g, gr] = GRADES_DISTRIBUTION[i % GRADES_DISTRIBUTION.length];
      const sub = subjectsAll[i % subjectsAll.length];
      insAssign.run(t.id, t.display_name, sub.id, sub.nombre, g, gr, 3);
    }
  }

  const finalStats = {
    admin: db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'ADMIN'").get().c,
    directivos: db.prepare("SELECT COUNT(*) AS c FROM users WHERE role IN ('DIRECTIVO', 'AUXILIAR')").get().c,
    docentes: db.prepare("SELECT COUNT(*) AS c FROM users WHERE role IN ('DOCENTE', 'DOCENTE_APOYO')").get().c,
    estudiantes: db.prepare('SELECT COUNT(*) AS c FROM students').get().c,
    notas: db.prepare('SELECT COUNT(*) AS c FROM grades_records').get().c,
    asignaciones: db.prepare('SELECT COUNT(*) AS c FROM teacher_assignments').get().c,
  };
  console.log('Seed 500 FINAL:', finalStats);
  return finalStats;
}

if (require.main === module) {
  seedDemo500();
}

module.exports = { seedDemo500 };
