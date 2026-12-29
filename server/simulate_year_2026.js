/**
 * Simulación Integral del Año Escolar 2026 (Enero 12 → Diciembre 28, 2026)
 * Script idempotente: no duplica si ya se ejecutó (usa marcador SIM2026 en settings).
 * Conserva credenciales demo y los 501 estudiantes existentes.
 */
const { db } = require('./db');

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}
const rand = seededRandom(20261228);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const randInt = (min, max) => min + Math.floor(rand() * (max - min + 1));

function calcDesempeno(nota) {
  if (nota >= 4.6) return 'SUPERIOR';
  if (nota >= 4.0) return 'ALTO';
  if (nota >= 3.0) return 'BÁSICO';
  return 'BAJO';
}

function run() {
  const already = db.prepare("SELECT value FROM settings WHERE key = 'sim_year_2026_done'").get();
  if (already && already.value === '1' && !process.argv.includes('--force')) {
    console.log('La simulación 2026 ya fue ejecutada anteriormente. Usa --force para regenerar extras.');
    return;
  }

  console.log('=== INICIANDO SIMULACIÓN AÑO ESCOLAR 2026 (ENE 12 → DIC 28) ===');

  const teachers = db.prepare("SELECT id, username, display_name, cargo, sede FROM users WHERE role IN ('DOCENTE','DOCENTE_APOYO') AND active = 1 ORDER BY id").all();
  const subjects = db.prepare('SELECT * FROM subjects ORDER BY id').all();
  const students = db.prepare('SELECT * FROM students ORDER BY id').all();
  const rector = db.prepare("SELECT * FROM users WHERE role = 'DIRECTIVO' AND cargo LIKE '%Rector%' LIMIT 1").get();
  const coord = db.prepare("SELECT * FROM users WHERE role = 'DIRECTIVO' AND cargo LIKE '%Coordinad%' LIMIT 1").get();

  console.log(`Base detectada: ${students.length} estudiantes, ${teachers.length} docentes, ${subjects.length} asignaturas.`);

  // 1. Períodos Académicos 2026 (fechas reales ene-dic 2026, cierre P1-P3 y P4 abierto para ajustes finales dic 28)
  const periodConfigs = [
    { codigo: 'P1', nombre: 'Primer Período', fi: '2026-01-19', ff: '2026-03-27', abierto: 0, rec: 0 },
    { codigo: 'P2', nombre: 'Segundo Período', fi: '2026-04-06', ff: '2026-06-19', abierto: 0, rec: 0 },
    { codigo: 'P3', nombre: 'Tercer Período', fi: '2026-07-13', ff: '2026-09-25', abierto: 0, rec: 1 },
    { codigo: 'P4', nombre: 'Cuarto Período (Final)', fi: '2026-10-05', ff: '2026-12-28', abierto: 1, rec: 1 },
  ];
  const updPeriod = db.prepare(`
    UPDATE academic_periods
    SET fecha_inicio = ?, fecha_fin = ?, abierto_notas = ?, permitir_recuperaciones = ?, visible_boletin = 1
    WHERE codigo = ?
  `);
  for (const p of periodConfigs) updPeriod.run(p.fi, p.ff, p.abierto, p.rec, p.codigo);

  // 2. Asegurar carga académica completa para los 17 docentes (si faltan asignaciones)
  const distinctGroups = db.prepare("SELECT DISTINCT grado, grupo FROM students ORDER BY grado, grupo").all();
  const existingAssign = new Set(
    db.prepare("SELECT user_id || '|' || subject_id || '|' || grado || '|' || grupo AS k FROM teacher_assignments").all().map((r) => r.k)
  );
  const insAssign = db.prepare(`
    INSERT INTO teacher_assignments (user_id, docente_nombre, subject_id, asignatura, grado, grupo, anio_lectivo, intensidad_horaria)
    VALUES (?, ?, ?, ?, ?, ?, '2026', ?)
  `);
  let addedAssign = 0;
  distinctGroups.forEach((dg, gIdx) => {
    // Asegurar al menos 2 asignaturas por grado/grupo repartidas entre docentes
    const subjSlice = [subjects[gIdx % subjects.length], subjects[(gIdx + 3) % subjects.length]];
    subjSlice.forEach((subj, sIdx) => {
      const t = teachers[(gIdx + sIdx * 5) % teachers.length];
      const key = `${t.id}|${subj.id}|${dg.grado}|${dg.grupo}`;
      if (!existingAssign.has(key)) {
        insAssign.run(t.id, t.display_name, subj.id, subj.nombre, dg.grado, dg.grupo, subj.intensidad_horaria || 3);
        existingAssign.add(key);
        addedAssign++;
      }
    });
  });

  // 3. Movimientos realistas de matrícula a fin de año (SIN tocar estudiante demo 1098765432 ni id 1)
  const eligibleMove = students.filter((s) => s.identificacion !== '1098765432' && s.id !== 1 && s.id !== 501);
  let movedRetirados = 0, movedDesertores = 0, movedEgresados = 0;
  const updEstado = db.prepare('UPDATE students SET estado = ? WHERE id = ?');
  // Egresar 12 estudiantes de 11° (promoción dic 2026)
  for (const s of eligibleMove.filter((x) => x.grado === '11°').slice(0, 12)) {
    updEstado.run('EGRESADO', s.id); movedEgresados++;
  }
  // Marcar 8 retiros y 5 desertores distribuidos en el año
  for (const s of eligibleMove.filter((x) => x.grado !== '11°').slice(0, 8)) {
    updEstado.run('RETIRADO', s.id); movedRetirados++;
  }
  for (const s of eligibleMove.filter((x) => x.grado !== '11°').slice(8, 13)) {
    updEstado.run('DESERTOR', s.id); movedDesertores++;
  }

  // 4. Completar calificaciones P1, P2, P3 y P4 para los estudiantes (muestra representativa de 120 estudiantes x 4 periodos x 2 materias = +960+ registros, asegurando que las notas existentes no se dupliquen)
  const existingGrades = new Set(
    db.prepare("SELECT student_id || '|' || subject_id || '|' || periodo AS k FROM grades_records").all().map((r) => r.k)
  );
  const insGrade = db.prepare(`
    INSERT INTO grades_records (student_id, subject_id, anio_lectivo, periodo, nota_parcial, nota_final, desempeno, observaciones, docente_nombre, cognitivo, actitudinal, convivencia, fj, fi, nota_recuperacion)
    VALUES (?, ?, '2026', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const sampleStudents = students.slice(0, 120);
  const obsPool = [
    'Cumple con las actividades propuestas.',
    'Buen desempeño y participación en clase.',
    'Requiere fortalecer hábitos de estudio en casa.',
    'Presenta mejora notable respecto al período anterior.',
    'Se recomienda acompañamiento familiar y plan de apoyo.',
  ];
  let addedGrades = 0;
  for (const s of sampleStudents) {
    const subjList = subjects.slice(0, 3);
    for (const subj of subjList) {
      for (const per of [1, 2, 3, 4]) {
        const key = `${s.id}|${subj.id}|${per}`;
        if (existingGrades.has(key)) continue;
        const cog = Number((2.2 + rand() * 2.8).toFixed(2));
        const act = Number((2.8 + rand() * 2.2).toFixed(2));
        const conv = Number((3.0 + rand() * 2.0).toFixed(2));
        const final = Number((cog * 0.7 + ((act + conv) / 2) * 0.3).toFixed(2));
        const rec = final < 3.0 && rand() > 0.45 ? Number((3.0 + rand() * 0.9).toFixed(2)) : null;
        const eff = rec ? Math.max(final, rec) : final;
        const fi = randInt(0, 5);
        const fj = randInt(0, 2);
        const t = pick(teachers);
        insGrade.run(s.id, subj.id, per, cog, eff, calcDesempeno(eff), pick(obsPool), t.display_name, cog, act, conv, fj, fi, rec);
        existingGrades.add(key);
        addedGrades++;
      }
    }
  }

  // 5. Asistencia Estudiantil (Enero - Diciembre 2026: 36 sesiones de control)
  const insAttS = db.prepare(`
    INSERT INTO attendance_students (fecha, asignatura, anio_lectivo, grado, grupo, registrado_por, hora, detalles_json)
    VALUES (?, ?, '2026', ?, ?, ?, ?, ?)
  `);
  const months = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
  let addedAttS = 0;
  for (let mIdx = 0; mIdx < months.length; mIdx++) {
    const mm = months[mIdx];
    const maxDay = mm === '12' ? 22 : mm === '02' ? 26 : 28;
    for (let k = 0; k < 3; k++) {
      const dg = pick(distinctGroups);
      const subj = pick(subjects);
      const t = pick(teachers);
      const dd = String(Math.min(maxDay, 4 + k * 9)).padStart(2, '0');
      const fecha = `2026-${mm}-${dd}`;
      const grpStudents = students.filter((s) => s.grado === dg.grado && s.grupo === dg.grupo).slice(0, 12);
      const detalles = grpStudents.map((s) => ({
        student_id: s.id,
        identificacion: s.identificacion,
        nombre: `${s.apellido} ${s.nombre}`,
        estado: rand() > 0.88 ? (rand() > 0.4 ? 'Ausente' : 'Excusa') : 'Presente',
      }));
      insAttS.run(fecha, subj.nombre, dg.grado, dg.grupo, t.display_name, `${pick(['07:30', '09:15', '11:00', '14:00'])}`, JSON.stringify(detalles));
      addedAttS++;
    }
  }

  // 6. Asistencia Docente (12 registros mensuales)
  const insAttT = db.prepare(`
    INSERT INTO attendance_teachers (fecha, sede, registrado_por, hora, detalles_json)
    VALUES (?, ?, ?, ?, ?)
  `);
  let addedAttT = 0;
  for (const mm of months) {
    const dd = mm === '12' ? '22' : '15';
    const detalles = teachers.map((t) => ({
      username: t.username,
      nombre: t.display_name,
      estado: rand() > 0.9 ? 'Permiso' : 'Presente',
    }));
    insAttT.run(`2026-${mm}-${dd}`, 'Principal', coord ? coord.display_name : 'Coordinación', '07:00', JSON.stringify(detalles));
    addedAttT++;
  }

  // 7. Justificaciones de inasistencias (18 registros)
  const insJust = db.prepare(`
    INSERT INTO justifications (estudiante_nombre, identificacion, curso, fecha_inicio, fecha_fin, dias, motivo, fecha_autorizacion, autorizado_por, estado)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const motivosJust = ['Cita médica EPS', 'Incapacidad médica', 'Calamidad doméstica', 'Trámite oficial', 'Enfermedad respiratoria'];
  for (let i = 0; i < 18; i++) {
    const s = pick(students);
    const mm = pick(months);
    const dd = String(randInt(1, 20)).padStart(2, '0');
    const dias = randInt(1, 3);
    insJust.run(
      `${s.apellido} ${s.nombre}`, s.identificacion, `${s.grado}-${s.grupo}`,
      `2026-${mm}-${dd}`, `2026-${mm}-${String(Math.min(28, Number(dd) + dias - 1)).padStart(2, '0')}`,
      dias, pick(motivosJust), `2026-${mm}-${String(Math.min(28, Number(dd) + 1)).padStart(2, '0')}`,
      coord ? coord.display_name : 'Coordinación', pick(['Aprobada', 'Aprobada', 'Pendiente'])
    );
  }

  // 8. Observador Virtual (28 anotaciones en el año)
  const insObs = db.prepare(`
    INSERT INTO observador_entries (student_id, identificacion, estudiante_nombre, grado, grupo, tipo, descripcion, compromisos, autor, fecha)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const obsTypes = [
    ['Positiva', 'Destacado liderazgo y compañerismo en actividades del aula.', 'Continuar fomentando el buen ejemplo.'],
    ['Académica', 'Presentó retraso en la entrega de talleres del período.', 'Entregar actividades pendientes y asistir a refuerzo.'],
    ['Convivencia', 'Interrupciones reiteradas durante la clase.', 'Mantener respeto y escucha activa; seguimiento con acudiente.'],
    ['Reconocimiento', 'Excelente desempeño en feria de la ciencia y cultura.', 'Postulación a mención de honor de fin de año.'],
  ];
  for (let i = 0; i < 28; i++) {
    const s = pick(students);
    const t = pick(teachers);
    const [tipo, desc, comp] = pick(obsTypes);
    const mm = pick(months);
    const dd = String(randInt(1, 24)).padStart(2, '0');
    insObs.run(s.id, s.identificacion, `${s.apellido} ${s.nombre}`, s.grado, s.grupo, tipo, desc, comp, t.display_name, `2026-${mm}-${dd}`);
  }

  // 9. Actas Institucionales (18 actas repartidas en las 5 categorías)
  const insActa = db.prepare(`
    INSERT INTO actas (categoria, numero_acta, fecha, titulo_area_tipo, grado, periodo, elaboro, usuario, objetivo, desarrollo, compromisos, asistentes, firmado)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const actaCats = [
    ['titularidad', 'ACT-TIT', 'Dirección de Grupo', 'Seguimiento académico y convivencial del grupo'],
    ['area', 'ACT-AREA', 'Reunión de Área', 'Articulación curricular y análisis de resultados P1–P4'],
    ['padres', 'ACT-PAD', 'Asamblea de Padres', 'Entrega de informes académicos y compromisos familiares'],
    ['comision', 'ACT-COM', 'Comisión de Evaluación', 'Revisión de casos en desempeño bajo y planes de recuperación'],
    ['varias', 'ACT-VAR', 'Consejo Académico', 'Planeación institucional y cierre de año lectivo 2026'],
  ];
  let actaCount = 0;
  for (const [cat, pref, tit, obj] of actaCats) {
    const n = cat === 'varias' ? 4 : 3;
    for (let i = 1; i <= n; i++) {
      const t = pick(teachers);
      const per = String(Math.min(4, i));
      const mm = ['03', '06', '09', '12'][Math.min(3, i - 1)];
      insActa.run(
        cat, `${pref}-2026-${String(i + 1).padStart(3, '0')}`, `2026-${mm}-${String(10 + i * 3).padStart(2, '0')}`,
        `${tit} · ${pick(subjects).area}`, pick(distinctGroups).grado, per,
        t.display_name, t.username, obj,
        'Se socializaron indicadores del período, resultados académicos y alertas tempranas.',
        'Ejecutar planes de mejoramiento y citar acudientes prioritarios.',
        'Docentes del área, Coordinación Académica y representantes.', i <= 2 ? 1 : 0
      );
      actaCount++;
    }
  }

  // 10. Acuerdos de Aula AAE (8), Terna Convivencia (6), Atención a Padres (12), Autorizaciones Imagen (10)
  const insAae = db.prepare(`
    INSERT INTO aae_agreements (fecha, cedula, profesor, asignatura, grado, periodo, observaciones, acuerdos_texto, firmado, fecha_firma)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);
  for (let i = 0; i < 8; i++) {
    const t = pick(teachers);
    const subj = pick(subjects);
    const per = String((i % 4) + 1);
    const mm = ['02', '04', '07', '10'][i % 4];
    insAae.run(`2026-${mm}-10`, t.username, t.display_name, subj.nombre, pick(distinctGroups).grado, per, 'Socialización de criterios de evaluación 70/30.', 'Respeto mutuo, puntualidad, uso responsable del celular y entrega oportuna de trabajos.', `2026-${mm}-12`);
  }

  const insTerna = db.prepare(`
    INSERT INTO discipline_reports (docente_encargado, semana, fecha_envio, sede, estado, aspectos_positivos, aspectos_mejorar, compromisos, casos_especiales)
    VALUES (?, ?, ?, 'Principal', ?, ?, ?, ?, ?)
  `);
  for (let i = 0; i < 6; i++) {
    const t = pick(teachers);
    const mm = ['02', '04', '06', '08', '10', '11'][i];
    insTerna.run(t.display_name, `Semana ${i * 6 + 3}`, `2026-${mm}-20`, 'Revisado', 'Buena disposición en actos cívicos y respeto por las instalaciones.', 'Controlar retardos después del descanso.', 'Reforzar acompañamiento docente en pasillos.', i % 2 === 0 ? 'Ninguno' : 'Seguimiento a 2 estudiantes por puntualidad.');
  }

  const insParent = db.prepare(`
    INSERT INTO parent_attentions (fecha, hora, profesor, estudiante, acudiente, grado, motivo, acuerdos)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (let i = 0; i < 12; i++) {
    const s = pick(students);
    const t = pick(teachers);
    const mm = months[i];
    insParent.run(`2026-${mm}-${String(randInt(5, 25)).padStart(2, '0')}`, pick(['08:00', '10:30', '14:30', '16:00']), t.display_name, `${s.apellido} ${s.nombre}`, `Acudiente de ${s.apellido}`, `${s.grado}-${s.grupo}`, pick(['Seguimiento académico', 'Inasistencias reiteradas', 'Avance positivo', 'Compromiso de convivencia']), 'Mantener comunicación semanal por la plataforma.');
  }

  const insImgAuth = db.prepare(`
    INSERT INTO image_authorizations (fecha, estudiante, documento_estudiante, grado, acudiente, documento_acudiente, autoriza, observaciones)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (let i = 0; i < 10; i++) {
    const s = pick(students);
    insImgAuth.run(`2026-01-${String(12 + i).padStart(2, '0')}`, `${s.apellido} ${s.nombre}`, s.identificacion, s.grado, `Acudiente ${s.apellido}`, String(40000000 + i * 1111), i === 7 ? 'NO' : 'SI', 'Registro de matrícula inicial 2026.');
  }

  // 11. PIAR (6 casos), Novedades de Notas (10), Banco de Indicadores (12)
  const insPiar = db.prepare(`
    INSERT INTO piar_cases (estudiante_nombre, identificacion, anio_lectivo, grado, grupo, nee, docente_apoyo, entorno, ajustes, recomendaciones, observaciones, seguimientos_json, estado)
    VALUES (?, ?, '2026', ?, ?, ?, ?, 'Aula regular', ?, ?, ?, ?, ?)
  `);
  const supportTeacher = teachers.find((t) => /Apoyo/i.test(t.cargo)) || teachers[0];
  const nees = ['Dificultad específica del aprendizaje', 'TDAH', 'Discapacidad visual leve', 'Trastorno del espectro autista nivel 1', 'Hipoacusia leve', 'Talento excepcional'];
  for (let i = 0; i < 6; i++) {
    const s = students[20 + i * 15];
    insPiar.run(
      `${s.apellido} ${s.nombre}`, s.identificacion, s.grado, s.grupo, nees[i], supportTeacher.display_name,
      'Tiempo adicional en evaluaciones, guías con apoyo visual y ubicación preferencial.',
      'Acompañamiento psicopedagógico quincenal y trabajo colaborativo con familia.',
      'Evolución favorable durante el año lectivo 2026.',
      JSON.stringify([
        { fecha: '2026-03-15', nota: 'Valoración diagnóstica inicial completada.' },
        { fecha: '2026-08-20', nota: 'Avance positivo en comprensión lectora y autonomía.' },
      ]),
      'Activo'
    );
  }

  const insNov = db.prepare(`
    INSERT INTO grade_novelties (anio_lectivo, grado, grupo, asignatura, estudiante, docente, tipo_novedad, descripcion, estado, fecha)
    VALUES ('2026', ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (let i = 0; i < 10; i++) {
    const s = pick(students);
    const t = pick(teachers);
    const subj = pick(subjects);
    const mm = pick(['03', '06', '09', '11', '12']);
    insNov.run(s.grado, s.grupo, subj.nombre, `${s.apellido} ${s.nombre}`, t.display_name, pick(['Corrección de digitación', 'Nota extemporánea', 'Validación de recuperación', 'Cambio de grupo']), 'Soporte revisado por Coordinación Académica.', i < 7 ? 'Aprobada' : 'Pendiente', `2026-${mm}-${String(randInt(10, 26)).padStart(2, '0')}`);
  }

  const insInd = db.prepare(`
    INSERT INTO indicator_bank (area, asignatura, grado, periodo, tipo, descripcion, docente)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (let i = 0; i < 12; i++) {
    const subj = pick(subjects);
    const t = pick(teachers);
    insInd.run(subj.area, subj.nombre, pick(distinctGroups).grado, String((i % 4) + 1), pick(['Saber', 'Hacer', 'Ser']), `Aplica conceptos fundamentales de ${subj.nombre} en contextos cotidianos.`, t.display_name);
  }

  // 12. Talento Humano: Permisos (10), Incapacidades/Licencias (5), Incidentes (4), Evaluaciones 1278 (8)
  const insPerm = db.prepare(`
    INSERT INTO teacher_permissions (radicado, fecha_solicitud, cedula, nombres, cargo, motivo, duracion, desde, hora_inicio, hora_fin, observaciones, estado, justificacion_respuesta)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (let i = 0; i < 10; i++) {
    const t = pick(teachers);
    const mm = pick(months);
    const st = i < 7 ? 'Aprobado' : i === 7 ? 'Pendiente' : 'Rechazado';
    insPerm.run(
      `PER-2026-${String(100 + i)}`, `2026-${mm}-08`, t.username, t.display_name, t.cargo || 'Docente',
      pick(['Cita médica', 'Diligencia personal', 'Capacitación SED', 'Asunto familiar']),
      pick(['1 día', 'Medio día', '2 horas']), `2026-${mm}-12`, '08:00', '12:00',
      'Guía de trabajo dejada al grupo.', st, st === 'Aprobado' ? 'Autorizado por Rectoría.' : st === 'Rechazado' ? 'Coincide con comisión de evaluación.' : ''
    );
  }

  const insLeave = db.prepare(`
    INSERT INTO teacher_leaves (fecha_solicitud, anio, nombres, cargo, motivo, duracion, desde, hasta, observaciones, usuario)
    VALUES (?, '2026', ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (let i = 0; i < 5; i++) {
    const t = pick(teachers);
    const mm = pick(['02', '05', '07', '10', '11']);
    insLeave.run(`2026-${mm}-05`, t.display_name, t.cargo || 'Docente', pick(['Incapacidad médica EPS', 'Licencia por luto', 'Permiso sindical']), `${randInt(2, 5)} días`, `2026-${mm}-06`, `2026-${mm}-09`, 'Soporte radicado en Secretaría.', t.username);
  }

  const insInc = db.prepare(`
    INSERT INTO teacher_incidents (fecha, cedula, docente_nombre, sede, tipo_incidente, descripcion, acciones_tomadas, estado)
    VALUES (?, ?, ?, 'Principal', ?, ?, ?, ?)
  `);
  for (let i = 0; i < 4; i++) {
    const t = pick(teachers);
    const mm = pick(['03', '06', '09', '11']);
    insInc.run(`2026-${mm}-14`, t.username, t.display_name, pick(['Retardo', 'Novedad operativa', 'Cambio de salón']), 'Registro preventivo de seguimiento.', 'Diálogo constructivo y compromiso firmado.', 'Cerrado');
  }

  const insEval = db.prepare(`
    INSERT INTO performance_evaluations (anio, docente_cedula, docente_nombre, cargo, competencia, evidencia, puntaje, observaciones, estado, fecha)
    VALUES ('2026', ?, ?, ?, ?, ?, ?, ?, 'Validada', '2026-12-10')
  `);
  for (let i = 0; i < 8; i++) {
    const t = teachers[i % teachers.length];
    insEval.run(t.username, t.display_name, t.cargo || 'Docente', pick(['Dominio curricular', 'Planeación y organización', 'Pedagógica y didáctica', 'Convivencia escolar']), 'Portafolio anual de guías, actas y resultados 2026.', randInt(82, 98), 'Excelente compromiso institucional en la vigencia 2026.');
  }

  // 13. Misión Excelencia (ICFES): 15 resultados adicionales
  const exam = db.prepare('SELECT id, question_ids_json FROM icfes_exams LIMIT 1').get();
  if (exam) {
    const insIcfes = db.prepare('INSERT INTO icfes_results (exam_id, estudiante_nombre, identificacion, puntaje, total_preguntas, fecha) VALUES (?, ?, ?, ?, ?, ?)');
    const g11 = students.filter((s) => s.grado === '11°').slice(0, 15);
    for (const s of g11) {
      insIcfes.run(exam.id, `${s.apellido} ${s.nombre}`, s.identificacion, randInt(1, 3), 3, `2026-10-${String(randInt(5, 25)).padStart(2, '0')}`);
    }
  }

  // 14. Calendario Escolar 2026 (hitos enero → dic 28) + mensajes
  const insEvt = db.prepare('INSERT INTO scholar_events (titulo, fecha, tipo, descripcion) VALUES (?, ?, ?, ?)');
  const eventos = [
    ['Inicio de Año Lectivo 2026', '2026-01-19', 'Académico', 'Apertura oficial de clases e inducción estudiantil.'],
    ['Elección de Personero Estudiantil', '2026-03-06', 'Institucional', 'Jornada democrática escolar 2026.'],
    ['Cierre Primer Período (P1)', '2026-03-27', 'Evaluación', 'Cierre de planillas y entrega de boletines P1.'],
    ['Cierre Segundo Período (P2)', '2026-06-19', 'Evaluación', 'Comisiones de evaluación y receso de mitad de año.'],
    ['Feria de Ciencia y Emprendimiento INAVI', '2026-09-18', 'Institucional', 'Muestra de proyectos pedagógicos por ciclos y grados.'],
    ['Ceremonia de Graduación Promoción 2026', '2026-12-04', 'Institucional', 'Entrega de diplomas a egresados 2026.'],
    ['Cierre Administrativo Anual 2026', '2026-12-28', 'Administrativo', 'Consolidación de actas, libros finales y apertura matrículas 2027.'],
  ];
  for (const [ti, fe, tp, de] of eventos) insEvt.run(ti, fe, tp, de);

  const insMsg = db.prepare('INSERT INTO scholar_messages (remitente, destinatario, asunto, mensaje, leido) VALUES (?, ?, ?, ?, ?)');
  insMsg.run(rector ? rector.display_name : 'Rectoría', 'Todos los docentes', 'Cierre de vigencia escolar 2026', 'Agradecemos el compromiso de todo el equipo docente durante el año lectivo 2026. Favor verificar actas finales antes del 28 de diciembre.', 1);
  insMsg.run(coord ? coord.display_name : 'Coordinación', 'Docentes', 'Apertura de recuperaciones P4', 'El período P4 se encuentra abierto para consolidación final de calificaciones y recuperaciones.', 0);

  // 15. Solicitudes de cupo 2027 (6 nuevas inscripciones en estado INSCRITO / Pendiente)
  const insSeat = db.prepare(`
    INSERT INTO seat_requests (estudiante, tipo_documento, documento, grado, anio_lectivo, acudiente, telefono, fecha_solicitud, estado, tiene_boletin, observaciones)
    VALUES (?, ?, ?, ?, '2027', ?, ?, '2026-12-27', ?, 1, ?)
  `);
  const nuevos2027 = [
    ['MORENO SALGADO ANDRÉS FELIPE', 'CC', '1117990101', 'Ciclo III', 'MARÍA SALGADO', '3104455661', 'Pendiente', 'Inscripción para ciclo nocturno/tarde INAVI 2027.'],
    ['LOZANO PERDOMO CAMILA SOFÍA', 'TI', '1117990102', 'Ciclo IV', 'JORGE LOZANO', '3128899002', 'En revisión', 'Traslado desde otro municipio.'],
    ['PAREDES CASTAÑO DIEGO', 'CC', '1117990103', 'Ciclo V', 'LUISA CASTAÑO', '3157788993', 'Aprobada', 'Documentación SIMAT validada.'],
    ['QUINTERO ROJAS VALERIA', 'TI', '1117990104', 'Ciclo VI', 'PEDRO QUINTERO', '3183344554', 'Pendiente', 'Aspirante a terminar bachillerato por ciclos.'],
  ];
  for (const row of nuevos2027) insSeat.run(...row);

  // Registrar auditoría y marcar simulación realizada
  db.prepare('INSERT INTO audit_logs (username, accion, modulo, detalle) VALUES (?, ?, ?, ?)').run(
    'SISTEMA', 'SIMULATE_YEAR_2026', 'Simulación Anual',
    `Ene–Dic 28 2026: +${addedAssign} asignaciones, +${addedGrades} notas, +${addedAttS} asistencias estud., +${addedAttT} asistencias doc., +${actaCount} actas, ${movedEgresados} egresados, ${movedRetirados} retirados, ${movedDesertores} desertores.`
  );
  db.prepare("INSERT INTO settings (key, value) VALUES ('sim_year_2026_done', '1') ON CONFLICT(key) DO UPDATE SET value = '1'").run();

  console.log('=== SIMULACIÓN COMPLETADA ===');
  console.log(`  Asignaciones nuevas:    +${addedAssign}`);
  console.log(`  Notas nuevas (P1-P4):   +${addedGrades}`);
  console.log(`  Asistencia estudiantes: +${addedAttS} sesiones`);
  console.log(`  Asistencia docentes:    +${addedAttT} sesiones`);
  console.log(`  Actas institucionales:  +${actaCount}`);
  console.log(`  Justificaciones:        +18`);
  console.log(`  Observador virtual:     +28`);
  console.log(`  Acuerdos AAE / Terna:   +8 / +6`);
  console.log(`  Atención a padres:      +12`);
  console.log(`  PIAR / Novedades:       +6 / +10`);
  console.log(`  Permisos / Licencias:   +10 / +5`);
  console.log(`  Evaluaciones 1278:      +8`);
  console.log(`  Movimientos estado:     ${movedEgresados} EGRESADO, ${movedRetirados} RETIRADO, ${movedDesertores} DESERTOR`);
  console.log(`  Cupos nuevos 2027:      +4`);
}

run();
