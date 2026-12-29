const { db, hashPassword } = require('./db');

function seedIfEmpty() {
  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (userCount > 0) return;

  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  const defaultSettings = [
    ['institution_name', 'Instituto Académico Victoria – INAVI'],
    ['institution_city', 'Florencia, Caquetá'],
    ['institution_logo_url', '/uploads/inavi_logo.png'],
    ['school_year', '2027'],
    ['current_period', '1'],
    ['slogan', 'Educación flexible e inclusiva para jóvenes y adultos en Florencia, Caquetá'],
    ['scholar_banner_title', 'Portal Académico INAVI'],
    ['scholar_banner_subtitle', 'Nunca es tarde para transformar tu futuro · Ciclos Lectivos Especiales'],
    ['theme_primary', '#285a17'],
    ['theme_secondary', '#548b24'],
    ['theme_topbar_start', '#142449'],
    ['theme_topbar_end', '#285a17'],
    ['support_whatsapp', '573236389662'],
    ['footer_author', ''],
  ];
  for (const [k, v] of defaultSettings) insertSetting.run(k, v);

  // Users
  const insUser = db.prepare(`
    INSERT INTO users (username, password_hash, role, firstname, lastname, display_name, cargo, sede, email, phone, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  insUser.run('1117517658', hashPassword('1117517658'), 'ADMIN', 'DRIGOBERTO', 'PARRA', 'DRIGOBERTO PARRA', 'Auxiliar Administrativo | Principal', 'Principal', 'drigoberto@iemigani.edu.co', '3236389662');
  insUser.run('1004567890', hashPassword('123456'), 'DOCENTE', 'CARLOS ANDRÉS', 'MENDOZA RUIZ', 'CARLOS ANDRÉS MENDOZA RUIZ', 'Docente Matemáticas', 'SECUNDARIA', 'cmendoza@iemigani.edu.co', '3112233445');
  insUser.run('1009988776', hashPassword('123456'), 'DOCENTE', 'MARÍA FERNANDA', 'LÓPEZ GÓMEZ', 'MARÍA FERNANDA LÓPEZ GÓMEZ', 'Docente Lengua Castellana', 'SECUNDARIA', 'mlopez@iemigani.edu.co', '3123344556');
  insUser.run('1007654321', hashPassword('123456'), 'DOCENTE_APOYO', 'LAURA PATRICIA', 'RAMÍREZ ORTIZ', 'LAURA PATRICIA RAMÍREZ ORTIZ', 'Docente de Apoyo Pedagógico', 'DOCENTE APOYO', 'lramirez@iemigani.edu.co', '3156677889');
  insUser.run('1005544332', hashPassword('123456'), 'DOCENTE', 'JORGE ELIÉCER', 'VARGAS CASTRO', 'JORGE ELIÉCER VARGAS CASTRO', 'Docente Primaria', 'PRIMARIA', 'jvargas@iemigani.edu.co', '3109988776');
  insUser.run('1098765432', hashPassword('1098765432'), 'ESTUDIANTE', 'VALENTINA', 'ROJAS PERDOMO', 'VALENTINA ROJAS PERDOMO', 'Estudiante 11°', 'SECUNDARIA', 'vrojas@estudiantes.iemigani.edu.co', '3181122334');

  // Subjects
  const insSubj = db.prepare(`INSERT INTO subjects (nombre, area, grado, intensidad_horaria, docente_nombre) VALUES (?, ?, ?, ?, ?)`);
  const subjectsData = [
    ['Matemáticas', 'Matemáticas', 'Todos', 4, 'CARLOS ANDRÉS MENDOZA RUIZ'],
    ['Lengua Castellana', 'Humanidades', 'Todos', 4, 'MARÍA FERNANDA LÓPEZ GÓMEZ'],
    ['Inglés', 'Humanidades', 'Todos', 3, 'MARÍA FERNANDA LÓPEZ GÓMEZ'],
    ['Ciencias Naturales y Ed. Ambiental', 'Ciencias Naturales', 'Todos', 4, 'JORGE ELIÉCER VARGAS CASTRO'],
    ['Ciencias Sociales', 'Ciencias Sociales', 'Todos', 3, 'JORGE ELIÉCER VARGAS CASTRO'],
    ['Tecnología e Informática', 'Tecnología', 'Todos', 2, 'CARLOS ANDRÉS MENDOZA RUIZ'],
    ['Educación Física y Recreación', 'Educación Física', 'Todos', 2, 'JORGE ELIÉCER VARGAS CASTRO'],
    ['Ética y Valores Humanos', 'Ética', 'Todos', 1, 'LAURA PATRICIA RAMÍREZ ORTIZ'],
    ['Educación Artística', 'Artística', 'Todos', 2, 'MARÍA FERNANDA LÓPEZ GÓMEZ'],
    ['Filosofía', 'Filosofía', '10° - 11°', 2, 'MARÍA FERNANDA LÓPEZ GÓMEZ'],
    ['Física', 'Ciencias Naturales', '10° - 11°', 3, 'CARLOS ANDRÉS MENDOZA RUIZ'],
    ['Química', 'Ciencias Naturales', '10° - 11°', 3, 'JORGE ELIÉCER VARGAS CASTRO'],
  ];
  for (const s of subjectsData) insSubj.run(...s);

  // Students
  const insStudent = db.prepare(`
    INSERT INTO students (identificacion, nombre, apellido, anio_lectivo, grado, grupo, especialidad, sede, estado, acudientes_json)
    VALUES (?, ?, ?, '2026', ?, ?, ?, ?, 'Activo', ?)
  `);
  const studentsData = [
    ['1098765432', 'VALENTINA', 'ROJAS PERDOMO', '11°', '01', 'Académica', 'SECUNDARIA', JSON.stringify([{ cc: '40778899', nombre: 'MARTHA PERDOMO', celular: '3181122334' }])],
    ['1117523001', 'SANTIAGO', 'GUTIÉRREZ SALAZAR', '11°', '01', 'Académica', 'SECUNDARIA', JSON.stringify([{ cc: '17654321', nombre: 'LUIS GUTIÉRREZ', celular: '3124567890' }])],
    ['1117523002', 'CAMILA ANDREA', 'MORALES DÍAZ', '10°', '01', 'Académica', 'SECUNDARIA', JSON.stringify([{ cc: '40789123', nombre: 'GLORIA DÍAZ', celular: '3157894561' }])],
    ['1117523003', 'JUAN PABLO', 'CASTRO HEREDIA', '10°', '02', 'Académica', 'SECUNDARIA', JSON.stringify([{ cc: '17689456', nombre: 'HERNÁN CASTRO', celular: '3104455667' }])],
    ['1117523004', 'SOFÍA', 'MARTÍNEZ TRUJILLO', '9°', '01', 'Académica', 'SECUNDARIA', JSON.stringify([{ cc: '40654987', nombre: 'SANDRA TRUJILLO', celular: '3149988112' }])],
    ['1117523005', 'MATEO', 'SILVA CUELLAR', '8°', '01', 'Académica', 'SECUNDARIA', JSON.stringify([{ cc: '17612345', nombre: 'PEDRO SILVA', celular: '3132211445' }])],
    ['1117523006', 'ISABELLA', 'OSPINA RAMOS', '7°', '01', 'Académica', 'SECUNDARIA', JSON.stringify([{ cc: '40611223', nombre: 'CLARA RAMOS', celular: '3167788990' }])],
    ['1117523007', 'DYLAN ESTEBAN', 'CARDONA VERA', '6°', '02', 'Académica', 'SECUNDARIA', JSON.stringify([{ cc: '17644556', nombre: 'CARLOS CARDONA', celular: '3175566443' }])],
    ['1117523008', 'LUCÍA', 'BENAVIDES PARRA', '5°', '01', 'Básica Primaria', 'PRIMARIA', JSON.stringify([{ cc: '40711335', nombre: 'ELENA PARRA', celular: '3201144778' }])],
    ['1117523009', 'SAMUEL DAVID', 'QUINTERO MUÑOZ', '3°', '01', 'Básica Primaria', 'PRIMARIA', JSON.stringify([{ cc: '17699881', nombre: 'ÓSCAR QUINTERO', celular: '3216655443' }])],
    ['1117523010', 'MARÍA JOSÉ', 'TOVAR SÁNCHEZ', 'Transición', '01', 'Preescolar', 'PRIMARIA', JSON.stringify([{ cc: '40722446', nombre: 'DIANA SÁNCHEZ', celular: '3193322110' }])],
    ['1117523011', 'KEVIN STIVEN', 'ALARCÓN PÉREZ', 'Caminar en Secundaria (6 y 7)', '01', 'Modelo Flexible', 'SECUNDARIA', JSON.stringify([{ cc: '17633221', nombre: 'ROSA PÉREZ', celular: '3115544332' }])],
  ];
  for (const st of studentsData) insStudent.run(...st);

  // Grades Records
  const insGrade = db.prepare(`
    INSERT INTO grades_records (student_id, subject_id, anio_lectivo, periodo, nota_parcial, nota_final, desempeno, observaciones, docente_nombre)
    VALUES (?, ?, '2026', ?, ?, ?, ?, ?, ?)
  `);
  const calcDesempeno = (n) => (n >= 4.6 ? 'Superior' : n >= 4.0 ? 'Alto' : n >= 3.0 ? 'Básico' : 'Bajo');
  for (let studentId = 1; studentId <= 6; studentId++) {
    for (let subjectId = 1; subjectId <= 6; subjectId++) {
      const base = 3.2 + ((studentId * 3 + subjectId * 7) % 17) * 0.1;
      const nota = Number(Math.min(5.0, base).toFixed(1));
      insGrade.run(
        studentId,
        subjectId,
        '1',
        Number((nota - 0.1).toFixed(1)),
        nota,
        calcDesempeno(nota),
        nota >= 4.0 ? 'Excelente participación en clase' : 'Se recomienda reforzar talleres en casa',
        subjectId % 2 === 1 ? 'CARLOS ANDRÉS MENDOZA RUIZ' : 'MARÍA FERNANDA LÓPEZ GÓMEZ'
      );
    }
  }

  // Student Attendance
  db.prepare(`
    INSERT INTO attendance_students (fecha, asignatura, anio_lectivo, grado, grupo, registrado_por, hora, detalles_json)
    VALUES (?, ?, '2026', ?, ?, ?, ?, ?)
  `).run(
    '2026-12-15',
    'Matemáticas',
    '11°',
    '01',
    'CARLOS ANDRÉS MENDOZA RUIZ',
    '07:15',
    JSON.stringify([
      { student_id: 1, identificacion: '1098765432', nombre: 'VALENTINA ROJAS PERDOMO', estado: 'Presente', observacion: '' },
      { student_id: 2, identificacion: '1117523001', nombre: 'SANTIAGO GUTIÉRREZ SALAZAR', estado: 'Tardanza', observacion: 'Llegó 10 min tarde' },
    ])
  );

  // Teacher Attendance
  db.prepare(`
    INSERT INTO attendance_teachers (fecha, sede, registrado_por, hora, detalles_json)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    '2026-12-15',
    'SECUNDARIA',
    'DRIGOBERTO PARRA',
    '06:45',
    JSON.stringify([
      { user_id: 2, nombre: 'CARLOS ANDRÉS MENDOZA RUIZ', cargo: 'Docente Matemáticas', estado: 'Presente', observacion: '' },
      { user_id: 3, nombre: 'MARÍA FERNANDA LÓPEZ GÓMEZ', cargo: 'Docente Lengua Castellana', estado: 'Presente', observacion: '' },
    ])
  );

  // Document Types, Extensions, Periods & Docs
  const insDocType = db.prepare(`INSERT INTO document_types (nombre, descripcion, obligatorio, activo) VALUES (?, ?, ?, 1)`);
  insDocType.run('Plan de Área', 'Planeación curricular anual por área', 1);
  insDocType.run('Plan de Aula', 'Planeación periódica de clases', 1);
  insDocType.run('Guía de Aprendizaje', 'Talleres y guías para estudiantes', 0);
  insDocType.run('Acta de Entrega', 'Soportes institucionales', 0);

  for (const ext of ['pdf', 'docx', 'xlsx', 'pptx', 'png', 'jpg']) {
    db.prepare(`INSERT INTO allowed_extensions (extension, activo) VALUES (?, 1)`).run(ext);
  }
  db.prepare(`INSERT INTO document_periods (nombre, anio, activo) VALUES ('Periodo 1 - 2026', '2026', 1)`).run();
  db.prepare(`INSERT INTO document_periods (nombre, anio, activo) VALUES ('Periodo 2 - 2026', '2026', 1)`).run();

  db.prepare(`
    INSERT INTO uploaded_documents (filename, original_name, size_bytes, mime_type, storage_type, tipo_documento, periodo, subject_id, descripcion, uploaded_by)
    VALUES (?, ?, ?, ?, 'Local', ?, ?, ?, ?, ?)
  `).run('plan_area_matematicas_2026.pdf', 'Plan_Area_Matematicas_2026.pdf', 245760, 'application/pdf', 'Plan de Área', 'Periodo 1 - 2026', 1, 'Plan curricular actualizado 2026', 'CARLOS ANDRÉS MENDOZA RUIZ');

  // Discipline Reports (Terna de convivencia)
  db.prepare(`
    INSERT INTO discipline_reports (docente_encargado, semana, fecha_envio, sede, estado, aspectos_positivos, aspectos_mejorar, compromisos, casos_especiales)
    VALUES (?, ?, ?, 'SECUNDARIA', 'Revisado', ?, ?, ?, ?)
  `).run(
    'CARLOS ANDRÉS MENDOZA RUIZ',
    'Semana 40 (07/12 - 11/12)',
    '2026-12-11',
    'Excelente puntualidad en formación y cuidado de aulas en grados 10° y 11°.',
    'Reforzar porte adecuado del uniforme durante jornada de la tarde.',
    'Seguimiento con titulares de 8° y 9°.',
    'Ningún caso grave reportado.'
  );

  // Justifications
  db.prepare(`
    INSERT INTO justifications (estudiante_nombre, identificacion, curso, fecha_inicio, fecha_fin, dias, motivo, fecha_autorizacion, autorizado_por, estado)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run('SANTIAGO GUTIÉRREZ SALAZAR', '1117523001', '11° - 01', '2026-12-09', '2026-12-10', 2, 'Incapacidad médica por virosis (adjunta soporte EPS)', '2026-12-11', 'DRIGOBERTO PARRA', 'Autorizada');

  // AAE Agreements
  db.prepare(`
    INSERT INTO aae_agreements (fecha, cedula, profesor, asignatura, grado, periodo, observaciones, acuerdos_texto, firmado, fecha_firma)
    VALUES (?, ?, ?, ?, ?, '1', ?, ?, 1, ?)
  `).run(
    '2026-02-05',
    '1004567890',
    'CARLOS ANDRÉS MENDOZA RUIZ',
    'Matemáticas',
    '11°',
    'Socializado con el 100% de estudiantes y representantes de grupo.',
    '1. Puntualidad en entrega de talleres. 2. Uso responsable de dispositivos. 3. Criterios de evaluación (60% procedimental, 30% evaluaciones, 10% autoevaluación).',
    '2026-02-05'
  );

  // Actas (Titularidad, Reunión de Área, Reuniones Varias, Reunión de Padres, Comisiones de Evaluación)
  const insActa = db.prepare(`
    INSERT INTO actas (categoria, numero_acta, fecha, titulo_area_tipo, grado, periodo, elaboro, usuario, objetivo, desarrollo, compromisos, asistentes, firmado)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insActa.run('titularidad', 'ACT-TIT-001', '2026-11-20', 'Dirección de Grupo 11°01', '11°', '4', 'CARLOS ANDRÉS MENDOZA RUIZ', '1004567890', 'Seguimiento académico final y preparación pruebas Saber 11', 'Se revisaron promedios del cuarto periodo y asistencia.', 'Citar a acudientes de estudiantes con asignaturas pendientes.', 'Estudiantes 11°01 y docente titular', 1);
  insActa.run('reu_area', 'ACT-ARE-015', '2026-11-25', 'Matemáticas y Tecnología', 'Todos', '4', 'CARLOS ANDRÉS MENDOZA RUIZ', '1004567890', 'Ajuste de mallas curriculares 2026-2027', 'Análisis de resultados ICFES y articulación transversal.', 'Actualizar planes de área antes de enero.', 'Docentes del área de Matemáticas', 1);
  insActa.run('reu_varias', 'ACT-VAR-004', '2026-12-02', 'Equipo de Gestión', 'Institucional', '4', 'DRIGOBERTO PARRA', '1117517658', 'Logística de clausura y matrículas 2027', 'Definición de cronograma de entregas y paz y salvo.', 'Publicar circulares en portal institucional.', 'Rectoría, Coordinación y Auxiliar Administrativo', 1);
  insActa.run('reu_padres', 'ACT-PAD-108', '2026-11-28', 'Entrega de Boletines Periodo 3', '10°', '3', 'MARÍA FERNANDA LÓPEZ GÓMEZ', '1009988776', 'Socialización de rendimiento académico tercer periodo', 'Entrega individual de informes y firma de compromisos.', 'Acompañamiento familiar en plan de mejoramiento.', 'Acudientes grado 10°01', 1);
  insActa.run('comision_eva', 'ACT-COM-012', '2026-12-04', 'Comisión de Evaluación y Promoción 11°', '11°', '4', 'CARLOS ANDRÉS MENDOZA RUIZ', '1004567890', 'Análisis de promoción y actividades de nivelación', 'Estudio caso a caso de estudiantes con áreas en desempeño bajo.', 'Programar nivelaciones semana del 7 al 11 de diciembre.', 'Comisión de Evaluación, Docentes y Representante de Padres', 1);

  // Grade Novelties
  db.prepare(`
    INSERT INTO grade_novelties (anio_lectivo, grado, grupo, asignatura, estudiante, docente, tipo_novedad, descripcion, estado, fecha)
    VALUES ('2026', '10°', '01', 'Lengua Castellana', 'CAMILA ANDREA MORALES DÍAZ', 'MARÍA FERNANDA LÓPEZ GÓMEZ', 'Corrección de Nota', 'Actualización de nota tras presentación de plan de mejoramiento.', 'Aprobado', '2026-12-10')
  `).run();

  // PIAR Cases
  db.prepare(`
    INSERT INTO piar_cases (estudiante_nombre, identificacion, anio_lectivo, grado, grupo, nee, docente_apoyo, entorno, ajustes, recomendaciones, observaciones, seguimientos_json, estado)
    VALUES (?, ?, '2026', '7°', '01', ?, ?, ?, ?, ?, ?, ?, 'Activo')
  `).run(
    'ISABELLA OSPINA RAMOS',
    '1117523006',
    'Dislexia leve / Trastorno específico de lectura',
    'LAURA PATRICIA RAMÍREZ ORTIZ',
    'Cuenta con red de apoyo familiar comprometida. Vive en entorno urbano con acceso a biblioteca.',
    'Evaluaciones orales complementarias, mayor tiempo en lectura comprensiva, apoyos visuales en guías.',
    'Ubicar en primeras filas y utilizar tipografía legible sin sobrecarga textual.',
    'Avance positivo del 85% en comprensión lectora durante el semestre.',
    JSON.stringify([
      { fecha: '2026-10-15', docente: 'LAURA PATRICIA RAMÍREZ ORTIZ', detalle: 'Sesión individual de lectura guiada y ajuste en taller de Sociales.' },
      { fecha: '2026-11-20', docente: 'LAURA PATRICIA RAMÍREZ ORTIZ', detalle: 'Reunión con acudiente para seguimiento de estrategias en casa.' },
    ])
  );

  // Teacher Incidents
  db.prepare(`
    INSERT INTO teacher_incidents (fecha, cedula, docente_nombre, sede, tipo_incidente, descripcion, acciones_tomadas, estado)
    VALUES ('2026-12-03', '1005544332', 'JORGE ELIÉCER VARGAS CASTRO', 'PRIMARIA', 'Infraestructura / Aula', 'Falla eléctrica intermitente en salón 204 durante jornada mañana.', 'Reportado a mantenimiento y reubicado temporalmente en biblioteca.', 'Resuelto')
  `).run();

  // Teacher Permissions (5 Pendientes to match badge 5!)
  const insPerm = db.prepare(`
    INSERT INTO teacher_permissions (radicado, fecha_solicitud, cedula, nombres, cargo, motivo, duracion, desde, hora_inicio, hora_fin, observaciones, estado)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insPerm.run('PERM-2026-041', '2026-12-14', '1004567890', 'CARLOS ANDRÉS MENDOZA RUIZ', 'Docente Matemáticas', 'Cita médica especialista', '3 horas', '2026-12-16', '08:00', '11:00', 'Deja taller asignado con monitor de grupo.', 'Pendiente');
  insPerm.run('PERM-2026-042', '2026-12-14', '1009988776', 'MARÍA FERNANDA LÓPEZ GÓMEZ', 'Docente Lengua Castellana', 'Trámite notarial / personal', '2 horas', '2026-12-17', '10:00', '12:00', 'Compensa horas en jornada de nivelación.', 'Pendiente');
  insPerm.run('PERM-2026-043', '2026-12-15', '1007654321', 'LAURA PATRICIA RAMÍREZ ORTIZ', 'Docente de Apoyo Pedagógico', 'Capacitación Secretaría de Educación', '1 día', '2026-12-18', '07:00', '13:00', 'Adjunta citación oficial SEM Florencia.', 'Pendiente');
  insPerm.run('PERM-2026-044', '2026-12-15', '1005544332', 'JORGE ELIÉCER VARGAS CASTRO', 'Docente Primaria', 'Calamidad doméstica leve', '4 horas', '2026-12-16', '07:00', '11:00', 'Coordinación cubierta.', 'Pendiente');
  insPerm.run('PERM-2026-045', '2026-12-15', '1004567890', 'CARLOS ANDRÉS MENDOZA RUIZ', 'Docente Matemáticas', 'Asistencia reunión sindical autorizada', '2 horas', '2026-12-19', '11:00', '13:00', 'Pendiente visto bueno.', 'Pendiente');
  insPerm.run('PERM-2026-040', '2026-12-10', '1009988776', 'MARÍA FERNANDA LÓPEZ GÓMEZ', 'Docente Lengua Castellana', 'Cita odontológica', '2 horas', '2026-12-11', '09:00', '11:00', 'Soporte entregado.', 'Aprobado');

  // Teacher Leaves (Incapacidades / Licencias)
  db.prepare(`
    INSERT INTO teacher_leaves (fecha_solicitud, anio, nombres, cargo, motivo, duracion, desde, hasta, observaciones, usuario)
    VALUES ('2026-11-18', '2026', 'JORGE ELIÉCER VARGAS CASTRO', 'Docente Primaria', 'Incapacidad Médica General', '3 días', '2026-11-18', '2026-11-20', 'Incapacidad transcrita por EPS Sanitas.', '1005544332')
  `).run();

  // Parent Attentions
  db.prepare(`
    INSERT INTO parent_attentions (fecha, hora, profesor, estudiante, acudiente, grado, motivo, acuerdos)
    VALUES ('2026-12-09', '08:30', 'CARLOS ANDRÉS MENDOZA RUIZ', 'JUAN PABLO CASTRO HEREDIA', 'HERNÁN CASTRO', '10°', 'Seguimiento académico periodo 4', 'Acudiente se compromete a supervisar entrega de plan de apoyo.')
  `).run();

  // Image Authorizations
  db.prepare(`
    INSERT INTO image_authorizations (fecha, estudiante, documento_estudiante, grado, acudiente, documento_acudiente, autoriza, observaciones)
    VALUES ('2026-02-10', 'VALENTINA ROJAS PERDOMO', '1098765432', '11°', 'MARTHA PERDOMO', '40778899', 'Sí', 'Autorización firmada para publicaciones institucionales y eventos.')
  `).run();

  // Performance Evaluations 1278
  db.prepare(`
    INSERT INTO performance_evaluations (anio, docente_cedula, docente_nombre, cargo, competencia, evidencia, puntaje, observaciones, estado, fecha)
    VALUES ('2026', '1004567890', 'CARLOS ANDRÉS MENDOZA RUIZ', 'Docente Aula 1278', 'Dominio Curricular y Planeación', 'Planes de área actualizados, uso de rúbricas digitales y seguimiento ICFES.', 94.5, 'Desempeño sobresaliente durante la vigencia 2026.', 'Evaluado', '2026-12-05')
  `).run();

  // Elections (Normalized grades & accurate voter census!)
  const resEl1 = db.prepare(`
    INSERT INTO elections (titulo, cargo, anio, estado, fecha_inicio, fecha_fin, total_habilitados)
    VALUES ('PERSONERIA 2026', 'Personero Estudiantil', '2026', 'Finalizada', '2026-03-06', '2026-03-06', 775)
  `).run();
  const el1Id = Number(resEl1.lastInsertRowid);
  const insCand = db.prepare(`INSERT INTO election_candidates (election_id, nombre, grado, tarjeton_num, propuesta, votos) VALUES (?, ?, ?, ?, ?, ?)`);
  insCand.run(el1Id, 'VALENTINA ROJAS PERDOMO', '11°', '01', 'Bienestar estudiantil, zonas deportivas y biblioteca abierta.', 342);
  insCand.run(el1Id, 'SANTIAGO GUTIÉRREZ SALAZAR', '11°', '02', 'Clubes de ciencia, tecnología y ferias culturales.', 245);
  insCand.run(el1Id, 'VOTO EN BLANCO', 'Institucional', '00', 'Opción de voto en blanco reglamentario.', 42);

  const insElStat = db.prepare(`INSERT INTO election_grade_stats (election_id, grado, habilitados, votos_emitidos) VALUES (?, ?, ?, ?)`);
  const gradeVotes = [
    ['Transición - 3°', 160, 128],
    ['4° - 5°', 135, 112],
    ['6° - 7°', 145, 118],
    ['8° - 9°', 170, 134],
    ['10° - 11°', 165, 137],
  ];
  for (const [g, h, v] of gradeVotes) insElStat.run(el1Id, g, h, v);

  const resEl2 = db.prepare(`
    INSERT INTO elections (titulo, cargo, anio, estado, fecha_inicio, fecha_fin, total_habilitados)
    VALUES ('CONTRALORIA 2026', 'Contralor Estudiantil', '2026', 'Activa', '2026-12-15', '2026-12-20', 775)
  `).run();
  const el2Id = Number(resEl2.lastInsertRowid);
  insCand.run(el2Id, 'CAMILA ANDREA MORALES DÍAZ', '10°', '01', 'Veeduría transparente del PAE y recursos escolares.', 198);
  insCand.run(el2Id, 'JUAN PABLO CASTRO HEREDIA', '10°', '02', 'Informes trimestrales de ejecución y cuidado ambiental.', 164);
  insCand.run(el2Id, 'VOTO EN BLANCO', 'Institucional', '00', 'Voto en blanco.', 18);
  for (const [g, h, v] of [['Transición - 3°', 160, 80], ['4° - 5°', 135, 75], ['6° - 7°', 145, 78], ['8° - 9°', 170, 74], ['10° - 11°', 165, 73]]) {
    insElStat.run(el2Id, g, h, v);
  }

  // ICFES Misión Excelencia
  const insQ = db.prepare(`
    INSERT INTO icfes_questions (area, competencia, grado, enunciado, opcion_a, opcion_b, opcion_c, opcion_d, respuesta_correcta, docente)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insQ.run('Matemáticas', 'Formulación y Ejecución', '11°', 'En una urna hay 4 balotas rojas y 6 azules. ¿Cuál es la probabilidad de extraer una balota roja al azar?', '2/5', '3/5', '4/6', '1/4', 'A', 'CARLOS ANDRÉS MENDOZA RUIZ');
  insQ.run('Matemáticas', 'Interpretación y Representación', '11°', 'Si una función lineal pasa por los puntos (0, 2) y (2, 6), ¿cuál es su pendiente?', '1', '2', '3', '4', 'B', 'CARLOS ANDRÉS MENDOZA RUIZ');
  insQ.run('Lectura Crítica', 'Comprensión Global', '11°', 'Cuando un texto argumentativo presenta un contraargumento antes de refutarlo, su propósito principal es:', 'Debilitar la tesis propia', 'Dar mayor solidez y credibilidad a su postura', 'Cambiar el tema central', 'Evitar citar fuentes', 'B', 'MARÍA FERNANDA LÓPEZ GÓMEZ');

  const resExam = db.prepare(`
    INSERT INTO icfes_exams (titulo, area, grado, question_ids_json, duracion_min, created_by)
    VALUES ('Simulacro Diagnóstico Saber 11 - 2026', 'Matemáticas y Lectura Crítica', '11°', '[1,2,3]', 45, 'CARLOS ANDRÉS MENDOZA RUIZ')
  `).run();
  db.prepare(`
    INSERT INTO icfes_results (exam_id, estudiante_nombre, identificacion, puntaje, total_preguntas, fecha)
    VALUES (?, 'VALENTINA ROJAS PERDOMO', '1098765432', 3, 3, '2026-12-10')
  `).run(Number(resExam.lastInsertRowid));

  // Seat Requests (Solicitudes de Cupo - normalized grades!)
  const insCupo = db.prepare(`
    INSERT INTO seat_requests (estudiante, documento, grado, anio_lectivo, acudiente, telefono, fecha_solicitud, estado, tiene_boletin, observaciones)
    VALUES (?, ?, ?, '2026', ?, ?, ?, ?, ?, ?)
  `);
  insCupo.run('EMILIANO SUÁREZ LEÓN', '1117599001', '3°', 'PAOLA LEÓN', '3145566778', '2026-12-10', 'Pendiente', 1, 'Traslado desde otra institución del municipio.');
  insCupo.run('ANTONELLA VEGA RÍOS', '1117599002', '6°', 'MARIO VEGA', '3128899001', '2026-12-11', 'Aprobado', 1, 'Documentación completa verificada.');
  insCupo.run('NICOLÁS HERRERA CRUZ', '1117599003', '10°', 'LUCERO CRUZ', '3154433221', '2026-12-12', 'Pendiente', 0, 'Pendiente adjuntar boletín del año anterior.');

  // Scholar Notes, Messages, Events
  db.prepare(`INSERT INTO scholar_notes (user_id, titulo, contenido, color) VALUES (1, 'Cierre de Notas Periodo 4', 'Recordar a docentes subir calificaciones parciales y novedades antes del 18 de diciembre.', '#fef3c7')`).run();
  db.prepare(`INSERT INTO scholar_notes (user_id, titulo, contenido, color) VALUES (1, 'Firmas Digitales Pendientes', 'Verificar registro de firma digital en el módulo Registrar Firma para generación de boletines.', '#dbeafe')`).run();

  db.prepare(`INSERT INTO scholar_messages (remitente, destinatario, asunto, mensaje, leido) VALUES ('CARLOS ANDRÉS MENDOZA RUIZ', 'DRIGOBERTO PARRA', 'Solicitud revisión listado 11°01', 'Buen día, por favor confirmar actualización de estudiante nuevo en 11°01.', 0)`).run();
  db.prepare(`INSERT INTO scholar_messages (remitente, destinatario, asunto, mensaje, leido) VALUES ('LAURA PATRICIA RAMÍREZ ORTIZ', 'DRIGOBERTO PARRA', 'Informe PIAR Periodo 4', 'Ya fueron cargados los seguimientos de docentes de apoyo.', 1)`).run();

  db.prepare(`INSERT INTO scholar_events (titulo, fecha, tipo, descripcion) VALUES ('Comisión de Evaluación Final', '2026-12-16', 'Académico', 'Revisión de casos de promoción escolar 2026.')`).run();
  db.prepare(`INSERT INTO scholar_events (titulo, fecha, tipo, descripcion) VALUES ('Entrega de Boletines y Clausura', '2026-12-18', 'Institucional', 'Jornada de entrega oficial de informes académicos.')`).run();

  db.prepare(`INSERT INTO audit_logs (username, accion, modulo, detalle) VALUES ('1117517658', 'INIT', 'Sistema', 'Base de datos local inicializada con datos institucionales 2026')`).run();
}

function seedSinacExtensions() {
  // Ensure Directivo & Auxiliar demo users exist
  const dirExists = db.prepare("SELECT id FROM users WHERE username = '1117000111'").get();
  if (!dirExists) {
    db.prepare(`
      INSERT INTO users (username, password_hash, role, firstname, lastname, display_name, cargo, sede, email, phone, active)
      VALUES ('1117000111', ?, 'DIRECTIVO', 'HELENA', 'CASTAÑEDA VARGAS', 'HELENA CASTAÑEDA VARGAS', 'Coordinadora Académica | Directivo', 'Principal', 'coordinacion@iemigani.edu.co', '3141234567', 1)
    `).run(hashPassword('123456'));
  }
  const auxExists = db.prepare("SELECT id FROM users WHERE username = '1117222333'").get();
  if (!auxExists) {
    db.prepare(`
      INSERT INTO users (username, password_hash, role, firstname, lastname, display_name, cargo, sede, email, phone, active)
      VALUES ('1117222333', ?, 'AUXILIAR', 'LUISA FERNANDA', 'ROJAS OSPINA', 'LUISA FERNANDA ROJAS OSPINA', 'Auxiliar Administrativo | Secretaría', 'ADMINISTRATIVO', 'secretaria@iemigani.edu.co', '3147654321', 1)
    `).run(hashPassword('123456'));
  }

  // Academic Periods (Control de Fechas & Pesos SINAC3)
  if (db.prepare('SELECT COUNT(*) AS c FROM academic_periods').get().c === 0) {
    const insPer = db.prepare(`
      INSERT INTO academic_periods (anio_lectivo, codigo, nombre, peso_porcentaje, fecha_inicio, fecha_fin, abierto_notas, permitir_actividades, permitir_recuperaciones, visible_boletin)
      VALUES ('2026', ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insPer.run('P1', 'Primer Periodo', 25, '2026-01-26', '2026-04-03', 1, 1, 1, 1);
    insPer.run('P2', 'Segundo Periodo', 25, '2026-04-06', '2026-06-19', 1, 1, 1, 1);
    insPer.run('P3', 'Tercer Periodo', 25, '2026-07-06', '2026-09-18', 1, 1, 1, 1);
    insPer.run('P4', 'Cuarto Periodo', 25, '2026-09-21', '2026-12-18', 1, 1, 1, 1);
  }

  // Teacher Assignments (Carga Académica SINAC3)
  if (db.prepare('SELECT COUNT(*) AS c FROM teacher_assignments').get().c === 0) {
    const doc1 = db.prepare("SELECT id, display_name FROM users WHERE username = '1004567890'").get();
    const doc2 = db.prepare("SELECT id, display_name FROM users WHERE username = '1009988776'").get();
    const mat = db.prepare("SELECT id, nombre FROM subjects WHERE nombre LIKE 'Matemáticas%' LIMIT 1").get();
    const fis = db.prepare("SELECT id, nombre FROM subjects WHERE nombre LIKE 'Física%' LIMIT 1").get();
    const len = db.prepare("SELECT id, nombre FROM subjects WHERE nombre LIKE 'Lengua%' LIMIT 1").get();
    const ing = db.prepare("SELECT id, nombre FROM subjects WHERE nombre LIKE 'Inglés%' LIMIT 1").get();

    const insAsig = db.prepare(`
      INSERT INTO teacher_assignments (user_id, docente_nombre, subject_id, asignatura, grado, grupo, anio_lectivo, intensidad_horaria)
      VALUES (?, ?, ?, ?, ?, ?, '2026', ?)
    `);
    if (doc1 && mat) {
      insAsig.run(doc1.id, doc1.display_name, mat.id, mat.nombre, '11°', '01', 4);
      insAsig.run(doc1.id, doc1.display_name, mat.id, mat.nombre, '10°', '01', 4);
      insAsig.run(doc1.id, doc1.display_name, mat.id, mat.nombre, '10°', '02', 4);
    }
    if (doc1 && fis) {
      insAsig.run(doc1.id, doc1.display_name, fis.id, fis.nombre, '11°', '01', 3);
    }
    if (doc2 && len) {
      insAsig.run(doc2.id, doc2.display_name, len.id, len.nombre, '11°', '01', 4);
      insAsig.run(doc2.id, doc2.display_name, len.id, len.nombre, '10°', '01', 4);
    }
    if (doc2 && ing) {
      insAsig.run(doc2.id, doc2.display_name, ing.id, ing.nombre, '11°', '01', 3);
    }
  }

  // Fill cognitivo/actitudinal/convivencia for existing grades if 0
  db.prepare(`
    UPDATE grades_records
    SET cognitivo = nota_final, actitudinal = nota_final, convivencia = nota_final
    WHERE cognitivo = 0 AND nota_final > 0
  `).run();

  // Ensure at least one low grade for Recuperaciones demo
  const lowExists = db.prepare('SELECT id FROM grades_records WHERE nota_final < 3.0').get();
  if (!lowExists) {
    const st = db.prepare('SELECT id FROM students LIMIT 1 OFFSET 3').get();
    const sub = db.prepare('SELECT id FROM subjects LIMIT 1').get();
    if (st && sub) {
      db.prepare(`
        INSERT INTO grades_records (student_id, subject_id, anio_lectivo, periodo, cognitivo, actitudinal, convivencia, nota_parcial, nota_final, desempeno, fj, fi, observaciones, docente_nombre)
        VALUES (?, ?, '2026', '1', 2.4, 2.8, 3.0, 2.5, 2.5, 'Bajo', 1, 3, 'Requiere presentar plan de recuperación.', 'CARLOS ANDRÉS MENDOZA RUIZ')
      `).run(st.id, sub.id);
    }
  }

  // Indicator Bank
  if (db.prepare('SELECT COUNT(*) AS c FROM indicator_bank').get().c === 0) {
    const insInd = db.prepare(`INSERT INTO indicator_bank (area, asignatura, grado, periodo, tipo, descripcion, docente) VALUES (?, ?, ?, ?, ?, ?, ?)`);
    insInd.run('Matemáticas', 'Matemáticas', '11°', '1', 'Cognitivo', 'Resuelve problemas de probabilidad, funciones y cálculo aplicando modelos algebraicos.', 'CARLOS ANDRÉS MENDOZA RUIZ');
    insInd.run('Matemáticas', 'Matemáticas', '11°', '1', 'Actitudinal', 'Demuestra puntualidad, orden y compromiso en la entrega de talleres y trabajo colaborativo.', 'CARLOS ANDRÉS MENDOZA RUIZ');
    insInd.run('Humanidades', 'Lengua Castellana', '10°', '1', 'Cognitivo', 'Analiza textos argumentativos e identifica tesis, argumentos y contraargumentos.', 'MARÍA FERNANDA LÓPEZ GÓMEZ');
    insInd.run('Humanidades', 'Inglés', '11°', '1', 'Convivencia', 'Respeta las intervenciones de sus compañeros y participa asertivamente en clase.', 'MARÍA FERNANDA LÓPEZ GÓMEZ');
  }

  // Observador Virtual
  if (db.prepare('SELECT COUNT(*) AS c FROM observador_entries').get().c === 0) {
    const insObs = db.prepare(`
      INSERT INTO observador_entries (student_id, identificacion, estudiante_nombre, grado, grupo, tipo, descripcion, compromisos, autor, fecha)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insObs.run(1, '1098765432', 'VALENTINA ROJAS PERDOMO', '11°', '01', 'Positivo', 'Excelente liderazgo en simulacro Saber 11 y apoyo a compañeros en talleres de matemáticas.', 'Mantener desempeño superior.', 'CARLOS ANDRÉS MENDOZA RUIZ', '2026-12-10');
    insObs.run(2, '1117523001', 'SANTIAGO GUTIÉRREZ SALAZAR', '11°', '01', 'Académico', 'Se realiza llamado preventivo por entregas tardías en periodo 1; presenta excusa médica.', 'Entregar actividades de refuerzo esta semana.', 'CARLOS ANDRÉS MENDOZA RUIZ', '2026-12-12');
  }

  // Gradebook Backups
  if (db.prepare('SELECT COUNT(*) AS c FROM gradebook_backups').get().c === 0) {
    db.prepare(`
      INSERT INTO gradebook_backups (user_id, docente_nombre, asignatura, grado, grupo, periodo, accion, ip_origen)
      VALUES (2, 'CARLOS ANDRÉS MENDOZA RUIZ', 'Matemáticas', '11°', '01', '1', 'Guardado Automático Planilla P1', '127.0.0.1')
    `).run();
  }
}

module.exports = { seedIfEmpty, seedSinacExtensions };
