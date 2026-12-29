import React, { useState, useEffect } from 'react';
import { Download, Plus, Trash2, CheckCircle, Save, Eye, FileText, Printer } from 'lucide-react';
import { api, exportToCsv, downloadDocx } from '../api';
import { ModuleLayout } from '../components/ModuleLayout';
import { OfficialLetterhead, OfficialFooter, SignatureSelector, SignatureBlocks, useOfficialTemplate } from '../components/OfficialDocument';
import { GRADOS_NORMALIZADOS, GRUPOS } from '../constants/modules';

// 2. Listados Oficiales (Excel/CSV + Word .DOCX + PDF con Plantilla Escolar y Firmas)
export function ListadosModule({ onBack }) {
  const [anio, setAnio] = useState('2026');
  const [grado, setGrado] = useState('');
  const [grupo, setGrupo] = useState('');
  const [students, setStudents] = useState([]);
  const [exporting, setExporting] = useState(false);
  const { template, signatories, selectedSigIds, toggleSig } = useOfficialTemplate(['RECTOR', 'SECRETARIA']);

  const load = async () => {
    const q = new URLSearchParams({ anio, grado, grupo }).toString();
    setStudents(await api(`/api/students?${q}`));
  };
  useEffect(() => { load(); }, [anio, grado, grupo]);

  const handleExportWord = async () => {
    setExporting(true);
    try {
      await downloadDocx({
        filename: `Listado_Estudiantes_${grado || 'Todos'}_${anio}.docx`,
        title: `LISTADO OFICIAL DE ESTUDIANTES ${anio}`,
        subtitle: `Grado: ${grado || 'Todos'} · Grupo: ${grupo || 'Todos'} · Total: ${students.length} estudiantes`,
        meta: [
          { label: 'Año Lectivo', value: anio },
          { label: 'Fecha de Expedición', value: new Date().toLocaleDateString('es-CO') },
        ],
        columns: ['#', 'Documento', 'Apellidos y Nombres', 'Grado', 'Grupo', 'Especialidad', 'Sede'],
        rows: students.map((s, i) => [i + 1, s.identificacion, `${s.apellido} ${s.nombre}`, s.grado, s.grupo, s.especialidad, s.sede]),
        signatureIds: selectedSigIds,
      });
    } catch (err) {
      alert(err.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <ModuleLayout
      title="Listados Oficiales de Estudiantes"
      subtitle="Con plantilla oficial de la institución: descarga en Word (.docx), PDF o Excel/CSV con firmas"
      onBack={onBack}
      actions={
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button className="btn btn-primary btn-sm" onClick={handleExportWord} disabled={exporting}>
            <FileText size={15} /> {exporting ? 'Generando...' : 'Descargar Word (.docx)'}
          </button>
          <button className="btn btn-purple btn-sm" onClick={() => window.print()}>
            <Printer size={15} /> Descargar PDF
          </button>
          <button
            className="btn btn-success btn-sm"
            onClick={() =>
              exportToCsv(
                `listado_${grado || 'todos'}_${anio}.csv`,
                ['No.', 'Documento', 'Apellidos', 'Nombres', 'Grado', 'Grupo', 'Especialidad', 'Sede', 'Estado'],
                students.map((s, i) => [i + 1, s.identificacion, s.apellido, s.nombre, s.grado, s.grupo, s.especialidad, s.sede, s.estado])
              )
            }
          >
            <Download size={15} /> Excel / CSV
          </button>
        </div>
      }
    >
      <div className="panel no-print">
        <div className="form-grid" style={{ marginBottom: 12 }}>
          <div className="field">
            <label>Año Lectivo</label>
            <select className="select" value={anio} onChange={(e) => setAnio(e.target.value)}>
              <option value="2026">2026</option>
              <option value="2025">2025</option>
            </select>
          </div>
          <div className="field">
            <label>Grado</label>
            <select className="select" value={grado} onChange={(e) => setGrado(e.target.value)}>
              <option value="">Todos los grados</option>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Grupo</label>
            <select className="select" value={grupo} onChange={(e) => setGrupo(e.target.value)}>
              <option value="">Todos</option>
              {GRUPOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        </div>
        <SignatureSelector signatories={signatories} selectedIds={selectedSigIds} onToggle={toggleSig} />
      </div>

      <div className="panel" style={{ padding: 26 }}>
        <OfficialLetterhead template={template} />
        <div style={{ textAlign: 'center', marginBottom: 14 }}>
          <div style={{ fontWeight: 800, fontSize: '1.02rem', color: '#1e3a8a' }}>
            LISTADO OFICIAL DE ESTUDIANTES {anio}
          </div>
          <div style={{ fontSize: '0.84rem', color: '#475569' }}>
            Grado: {grado || 'Todos'} · Grupo: {grupo || 'Todos'} · Total: {students.length} estudiantes
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>#</th><th>Documento</th><th>Apellidos y Nombres</th><th>Grado</th><th>Grupo</th><th>Especialidad</th><th>Sede</th></tr>
            </thead>
            <tbody>
              {students.map((s, idx) => (
                <tr key={s.id}>
                  <td>{idx + 1}</td>
                  <td>{s.identificacion}</td>
                  <td><strong>{s.apellido} {s.nombre}</strong></td>
                  <td>{s.grado}</td>
                  <td>{s.grupo}</td>
                  <td>{s.especialidad}</td>
                  <td>{s.sede}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SignatureBlocks signatories={signatories} selectedIds={selectedSigIds} />
        <OfficialFooter template={template} />
      </div>
    </ModuleLayout>
  );
}

// 3. Control de Asistencia Estudiantil
export function AsistenciaEstudiantesModule({ onBack }) {
  const [records, setRecords] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [fecha, setFecha] = useState('2026-12-15');
  const [grado, setGrado] = useState('11°');
  const [grupo, setGrupo] = useState('01');
  const [asignatura, setAsignatura] = useState('Matemáticas');
  const [roster, setRoster] = useState([]);

  const load = async () => {
    const [r, sub] = await Promise.all([api('/api/attendance/students'), api('/api/subjects')]);
    setRecords(r);
    setSubjects(sub);
  };
  useEffect(() => { load(); }, []);

  const cargarEstudiantes = async () => {
    const list = await api(`/api/students?grado=${encodeURIComponent(grado)}&grupo=${encodeURIComponent(grupo)}`);
    setStudents(list);
    setRoster(list.map((s) => ({ student_id: s.id, identificacion: s.identificacion, nombre: `${s.nombre} ${s.apellido}`, estado: 'Presente', observacion: '' })));
  };

  const guardarAsistencia = async () => {
    if (roster.length === 0) return;
    await api('/api/attendance/students', {
      method: 'POST',
      body: { fecha, asignatura, anio_lectivo: '2026', grado, grupo, detalles: roster },
    });
    setRoster([]);
    load();
  };

  return (
    <ModuleLayout title="Control de Asistencia Estudiantil" subtitle="Toma de asistencia por curso y asignatura (eliminación segura vía API REST)" onBack={onBack}>
      <div className="panel no-print">
        <div className="form-grid" style={{ alignItems: 'end' }}>
          <div className="field"><label>Fecha</label><input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} /></div>
          <div className="field">
            <label>Grado</label>
            <select className="select" value={grado} onChange={(e) => setGrado(e.target.value)}>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Grupo</label>
            <select className="select" value={grupo} onChange={(e) => setGrupo(e.target.value)}>
              {GRUPOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Asignatura</label>
            <select className="select" value={asignatura} onChange={(e) => setAsignatura(e.target.value)}>
              {subjects.map((s) => <option key={s.id} value={s.nombre}>{s.nombre}</option>)}
            </select>
          </div>
          <button className="btn btn-primary" onClick={cargarEstudiantes}>Cargar Estudiantes</button>
        </div>

        {roster.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <table className="data-table">
              <thead><tr><th>Documento</th><th>Estudiante</th><th>Estado</th><th>Observación</th></tr></thead>
              <tbody>
                {roster.map((item, idx) => (
                  <tr key={item.student_id}>
                    <td>{item.identificacion}</td>
                    <td><strong>{item.nombre}</strong></td>
                    <td>
                      <select
                        className="select"
                        value={item.estado}
                        onChange={(e) => {
                          const next = [...roster];
                          next[idx].estado = e.target.value;
                          setRoster(next);
                        }}
                      >
                        <option>Presente</option>
                        <option>Ausente</option>
                        <option>Tardanza</option>
                        <option>Excusa</option>
                      </select>
                    </td>
                    <td>
                      <input
                        className="input"
                        value={item.observacion}
                        onChange={(e) => {
                          const next = [...roster];
                          next[idx].observacion = e.target.value;
                          setRoster(next);
                        }}
                        placeholder="Opcional"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 12 }}>
              <button className="btn btn-success" onClick={guardarAsistencia}><Save size={16} /> Guardar Registro de Asistencia</button>
            </div>
          </div>
        )}
        {students.length === 0 && roster.length === 0 && (
          <p style={{ fontSize: '0.83rem', color: '#64748b', marginTop: 10 }}>Selecciona grado/grupo y presiona "Cargar Estudiantes" para tomar asistencia.</p>
        )}
      </div>

      <div className="panel">
        <div className="panel-header">
          <h3 style={{ margin: 0 }}>Historial de Asistencia</h3>
          <button className="btn btn-outline btn-sm no-print" onClick={() => exportToCsv('asistencia_estudiantes.csv', ['Fecha', 'Asignatura', 'Grado', 'Grupo', 'Registrado por', 'Hora', 'Estudiantes'], records.map((r) => [r.fecha, r.asignatura, r.grado, r.grupo, r.registrado_por, r.hora, r.detalles.length]))}>
            <Download size={14} /> Exportar CSV
          </button>
        </div>
        <table className="data-table">
          <thead><tr><th>Fecha</th><th>Asignatura</th><th>Grado / Grupo</th><th>Estudiantes</th><th>Registrado por</th><th>Hora</th><th className="no-print">Acción</th></tr></thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id}>
                <td>{r.fecha}</td>
                <td><strong>{r.asignatura}</strong></td>
                <td>{r.grado} - {r.grupo}</td>
                <td><span className="badge badge-info">{r.detalles.length} registros</span></td>
                <td>{r.registrado_por}</td>
                <td>{r.hora}</td>
                <td className="no-print">
                  <button className="btn btn-danger btn-sm" onClick={async () => { if (confirm('¿Eliminar este registro de asistencia?')) { await api(`/api/attendance/students/${r.id}`, { method: 'DELETE' }); load(); } }}>
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

// 9. Planes de Estudio
export function PlanesEstudioModule({ onBack, onNavigate }) {
  const [subjects, setSubjects] = useState([]);
  const [docs, setDocs] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState(null);

  const load = async () => {
    const [s, d] = await Promise.all([api('/api/subjects'), api('/api/documents')]);
    setSubjects(s);
    setDocs(d);
  };
  useEffect(() => { load(); }, []);

  return (
    <ModuleLayout
      title="Planes de Estudio por Asignatura"
      subtitle="Consulta y gestión documental curricular"
      onBack={onBack}
      actions={<button className="btn btn-primary btn-sm" onClick={() => onNavigate('subir-documentos')}>Subir Documento</button>}
    >
      <div className="panel">
        <table className="data-table">
          <thead><tr><th>ID</th><th>Asignatura</th><th>Área</th><th>Intensidad</th><th>Documentos</th><th className="no-print">Acciones</th></tr></thead>
          <tbody>
            {subjects.map((s) => {
              const count = docs.filter((d) => d.subject_id === s.id).length;
              return (
                <tr key={s.id}>
                  <td>{s.id}</td>
                  <td><strong>{s.nombre}</strong></td>
                  <td>{s.area}</td>
                  <td>{s.intensidad_horaria}h/sem</td>
                  <td><span className="badge badge-info">{count} archivo(s)</span></td>
                  <td className="no-print" style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn-outline btn-sm" onClick={() => setSelectedSubject(s)}><Eye size={14} /> Ver Docs</button>
                    <button className="btn btn-purple btn-sm" onClick={() => onNavigate('subir-documentos')}>Subir Docs</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selectedSubject && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="panel-header">
              <h3 style={{ margin: 0 }}>Documentos — {selectedSubject.nombre}</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setSelectedSubject(null)}>Cerrar</button>
            </div>
            {docs.filter((d) => d.subject_id === selectedSubject.id).length === 0 ? (
              <p style={{ color: '#64748b' }}>Aún no hay planes subidos para esta asignatura.</p>
            ) : (
              docs.filter((d) => d.subject_id === selectedSubject.id).map((d) => (
                <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #e2e8f0' }}>
                  <div><strong>{d.original_name}</strong> · <span style={{ color: '#64748b' }}>{d.periodo}</span></div>
                  <a className="btn btn-primary btn-sm" href={`/api/documents/${d.id}/download`}>Descargar</a>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </ModuleLayout>
  );
}

// 14. Notas Parciales (Filtros por Estudiante, Grado, Área, Asignatura y Período + Promedio)
export function NotasParcialesModule({ onBack }) {
  const [grades, setGrades] = useState([]);
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [filters, setFilters] = useState({ anio: '2026', periodo: '1', grado: '', grupo: '', area: '', subject_id: '', student_id: '' });
  const [form, setForm] = useState({ student_id: '', subject_id: '', periodo: '1', nota_parcial: '4.0', nota_final: '4.2', observaciones: '' });

  const load = async () => {
    const q = new URLSearchParams(filters).toString();
    const [g, st, sub] = await Promise.all([api(`/api/grades?${q}`), api('/api/students'), api('/api/subjects')]);
    setGrades(g);
    setStudents(st);
    setSubjects(sub);
    if (!form.student_id && st.length) setForm((f) => ({ ...f, student_id: String(st[0].id), subject_id: String(sub[0]?.id || 1) }));
  };
  useEffect(() => { load(); }, [filters]);

  const saveGrade = async (e) => {
    e.preventDefault();
    await api('/api/grades', { method: 'POST', body: form });
    load();
  };

  const areas = Array.from(new Set(subjects.map((s) => s.area))).sort();
  const avgFiltered = grades.length
    ? (grades.reduce((acc, g) => acc + Number(g.nota_final || 0), 0) / grades.length).toFixed(2)
    : '0.00';
  const lowCount = grades.filter((g) => Number(g.nota_final || 0) < 3.0).length;

  return (
    <ModuleLayout title="Notas Parciales y Definitivas" subtitle="Filtros por estudiante, grado, grupo, área, asignatura y promedio automático" onBack={onBack}>
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Registrar / Actualizar Calificación</h3>
        <form onSubmit={saveGrade} className="form-grid" style={{ alignItems: 'end' }}>
          <div className="field">
            <label>Estudiante</label>
            <select className="select" value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })}>
              {students.map((s) => <option key={s.id} value={s.id}>{s.nombre} {s.apellido} ({s.grado})</option>)}
            </select>
          </div>
          <div className="field">
            <label>Asignatura</label>
            <select className="select" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
          </div>
          <div className="field"><label>Nota Parcial (1.0 - 5.0)</label><input type="number" step="0.1" min="1" max="5" className="input" value={form.nota_parcial} onChange={(e) => setForm({ ...form, nota_parcial: e.target.value })} /></div>
          <div className="field"><label>Nota Final (1.0 - 5.0)</label><input type="number" step="0.1" min="1" max="5" className="input" value={form.nota_final} onChange={(e) => setForm({ ...form, nota_final: e.target.value })} /></div>
          <div className="field"><label>Observación</label><input className="input" value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} /></div>
          <button type="submit" className="btn btn-success"><CheckCircle size={16} /> Guardar Nota</button>
        </form>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card"><span className="kpi-label">Registros Filtrados</span><span className="kpi-value">{grades.length}</span></div>
        <div className="kpi-card"><span className="kpi-label">Valoración Promedio</span><span className="kpi-value" style={{ color: Number(avgFiltered) >= 3.0 ? '#16a34a' : '#dc2626' }}>{avgFiltered}</span></div>
        <div className="kpi-card"><span className="kpi-label">Alertas (Bajo &lt; 3.0)</span><span className="kpi-value" style={{ color: lowCount > 0 ? '#dc2626' : '#16a34a' }}>{lowCount}</span></div>
      </div>

      <div className="panel">
        <div className="panel-header" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          <h3 style={{ margin: 0 }}>Filtros Avanzados (Estudiante · Grado · Área · Periodo)</h3>
          <div className="no-print form-grid" style={{ marginTop: 10 }}>
            <select className="select" value={filters.student_id} onChange={(e) => setFilters({ ...filters, student_id: e.target.value })}>
              <option value="">Todos los estudiantes</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.apellido} {s.nombre} ({s.grado})</option>)}
            </select>
            <select className="select" value={filters.grado} onChange={(e) => setFilters({ ...filters, grado: e.target.value })}>
              <option value="">Todos los grados</option>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <select className="select" value={filters.area} onChange={(e) => setFilters({ ...filters, area: e.target.value })}>
              <option value="">Todas las áreas</option>
              {areas.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <select className="select" value={filters.subject_id} onChange={(e) => setFilters({ ...filters, subject_id: e.target.value })}>
              <option value="">Todas las asignaturas</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
            <select className="select" value={filters.periodo} onChange={(e) => setFilters({ ...filters, periodo: e.target.value })}>
              <option value="1">Periodo 1</option>
              <option value="2">Periodo 2</option>
              <option value="3">Periodo 3</option>
              <option value="4">Periodo 4</option>
            </select>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => setFilters({ anio: '2026', periodo: '1', grado: '', grupo: '', area: '', subject_id: '', student_id: '' })}
            >
              Limpiar Filtros
            </button>
          </div>
        </div>
        <table className="data-table">
          <thead><tr><th>Estudiante</th><th>Grado</th><th>Área</th><th>Asignatura</th><th>Parcial</th><th>Final</th><th>Desempeño</th><th>Observación</th></tr></thead>
          <tbody>
            {grades.map((g) => (
              <tr key={g.id} style={{ background: Number(g.nota_final) < 3.0 ? '#fff1f2' : undefined }}>
                <td><strong>{g.apellido} {g.nombre}</strong></td>
                <td>{g.grado}-{g.grupo}</td>
                <td>{g.area}</td>
                <td>{g.asignatura}</td>
                <td>{g.nota_parcial}</td>
                <td><strong>{g.nota_final}</strong></td>
                <td><span className={`badge ${g.desempeno === 'Superior' || g.desempeno === 'Alto' ? 'badge-success' : g.desempeno === 'Básico' ? 'badge-warning' : 'badge-danger'}`}>{g.desempeno}</span></td>
                <td>{g.observaciones}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

// 16. Planilla Reporte de Novedades (Fixed broken unstyled CSS & empty dropdowns!)
export function NovedadesNotasModule({ user, onBack, refreshSummary }) {
  const canReview = ['ADMIN', 'DIRECTIVO', 'AUXILIAR'].includes(user?.role);
  const [rows, setRows] = useState([]);
  const [filters, setFilters] = useState({ anio: '2026', grado: '', grupo: '' });
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ anio_lectivo: '2026', grado: '10°', grupo: '01', asignatura: 'Matemáticas', estudiante: '', tipo_novedad: 'Corrección de Nota', descripcion: '' });

  const load = async () => {
    const q = new URLSearchParams(filters).toString();
    setRows(await api(`/api/novelties?${q}`));
    refreshSummary?.();
  };
  useEffect(() => { load(); }, [filters]);

  const create = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append('archivo', file);
      const res = await fetch('/api/novelties', {
        method: 'POST',
        body: fd,
        credentials: 'same-origin',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Error al registrar novedad');
      }
      setForm({ ...form, estudiante: '', descripcion: '' });
      setFile(null);
      const inp = document.getElementById('novedad-file-input');
      if (inp) inp.value = '';
      load();
    } catch (err) {
      alert(err.message || 'No se pudo registrar la novedad');
    } finally {
      setSaving(false);
    }
  };

  const review = async (id, estado) => {
    const obs = prompt(
      `Observación para marcar esta solicitud como "${estado}" (opcional):`,
      estado === 'Aprobado' ? 'Soporte verificado, ajuste autorizado.' : 'Falta soporte o justificación suficiente.'
    );
    if (obs === null) return;
    await api(`/api/novelties/${id}/status`, { method: 'PUT', body: { estado, observacion_revision: obs } });
    load();
  };

  return (
    <ModuleLayout
      title="Planilla Reporte de Novedades en Notas"
      subtitle={
        canReview
          ? 'Revisión y aprobación por Coordinación, Rectoría, Secretaría y Administración'
          : 'Solo ves las solicitudes de ajuste de notas que has enviado'
      }
      onBack={onBack}
      actions={
        <button className="btn btn-success btn-sm" onClick={() => exportToCsv('novedades_notas.csv', ['Fecha', 'Grado', 'Asignatura', 'Estudiante', 'Docente', 'Tipo', 'Descripción', 'Soporte', 'Estado', 'Revisión'], rows.map((r) => [r.fecha, `${r.grado}-${r.grupo}`, r.asignatura, r.estudiante, r.docente, r.tipo_novedad, r.descripcion, r.archivo_nombre || '', r.estado, r.observacion_revision || '']))}>
          <Download size={15} /> Exportar CSV
        </button>
      }
    >
      {!canReview && (
        <div className="panel no-print" style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e3a8a', padding: '10px 14px', fontSize: '0.84rem' }}>
          Por privacidad, solo puedes ver tus propias solicitudes de ajuste de notas. La revisión, aprobación y soporte corresponde a <strong>Coordinación, Rectoría, Secretaría o Administración</strong>.
        </div>
      )}

      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Solicitar Ajuste / Novedad de Nota</h3>
        <form onSubmit={create} className="form-grid" style={{ alignItems: 'end' }}>
          <div className="field">
            <label>Grado</label>
            <select className="select" value={form.grado} onChange={(e) => setForm({ ...form, grado: e.target.value })}>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Grupo</label>
            <select className="select" value={form.grupo} onChange={(e) => setForm({ ...form, grupo: e.target.value })}>
              {GRUPOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="field"><label>Asignatura</label><input className="input" value={form.asignatura} onChange={(e) => setForm({ ...form, asignatura: e.target.value })} required /></div>
          <div className="field"><label>Estudiante</label><input className="input" value={form.estudiante} onChange={(e) => setForm({ ...form, estudiante: e.target.value })} required /></div>
          <div className="field">
            <label>Tipo de Novedad</label>
            <select className="select" value={form.tipo_novedad} onChange={(e) => setForm({ ...form, tipo_novedad: e.target.value })}>
              <option>Corrección de Nota</option>
              <option>Nivelación / Plan de Apoyo</option>
              <option>Nota Faltante por Traslado</option>
            </select>
          </div>
          <div className="field"><label>Descripción / Justificación</label><input className="input" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} required /></div>
          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label>Adjuntar Soporte (PDF, imagen, Word o Excel · máx. 10 MB)</label>
            <input
              id="novedad-file-input"
              type="file"
              className="input"
              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Plus size={16} /> {saving ? 'Enviando...' : 'Enviar Solicitud'}
          </button>
        </form>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h3 style={{ margin: 0 }}>Solicitudes ({rows.length})</h3>
          <div className="no-print" style={{ display: 'flex', gap: 8 }}>
            <select className="select" value={filters.grado} onChange={(e) => setFilters({ ...filters, grado: e.target.value })}>
              <option value="">Todos los grados</option>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <button className="btn btn-outline btn-sm" onClick={() => setFilters({ anio: '2026', grado: '', grupo: '' })}>Mostrar Todos</button>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table" style={{ fontSize: '0.82rem' }}>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Grado</th>
                <th>Asignatura</th>
                <th>Estudiante</th>
                {canReview && <th>Solicitante</th>}
                <th>Tipo</th>
                <th>Descripción</th>
                <th>Soporte</th>
                <th>Estado</th>
                {canReview && <th className="no-print" style={{ textAlign: 'right' }}>Acción</th>}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={canReview ? 10 : 8} style={{ textAlign: 'center', color: '#64748b', padding: 18 }}>
                    {canReview ? 'No hay solicitudes de ajuste de notas.' : 'No has enviado solicitudes de ajuste de notas.'}
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{r.fecha}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{r.grado}-{r.grupo}</td>
                  <td style={{ minWidth: 110 }}>{r.asignatura}</td>
                  <td style={{ minWidth: 130 }}><strong>{r.estudiante}</strong></td>
                  {canReview && <td style={{ fontSize: '0.76rem', minWidth: 120 }}>{r.docente}</td>}
                  <td style={{ minWidth: 110 }}>{r.tipo_novedad}</td>
                  <td style={{ minWidth: 160 }}>
                    {r.descripcion}
                    {r.observacion_revision && (
                      <div style={{ fontSize: '0.73rem', color: '#475569', marginTop: 3 }}>
                        <strong>Revisión ({r.revisado_por || 'Directivo'}):</strong> {r.observacion_revision}
                      </div>
                    )}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {r.archivo_url ? (
                      <a
                        href={r.archivo_url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline btn-sm"
                        style={{ textDecoration: 'none', whiteSpace: 'nowrap' }}
                      >
                        Ver archivo
                      </a>
                    ) : (
                      <span style={{ color: '#94a3b8', fontSize: '0.74rem' }}>Sin adjunto</span>
                    )}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <span className={`badge ${r.estado === 'Aprobado' || r.estado === 'Aprobada' ? 'badge-success' : r.estado === 'Rechazado' ? 'badge-danger' : 'badge-warning'}`}>
                      {r.estado}
                    </span>
                  </td>
                  {canReview && (
                    <td className="no-print" style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 5, alignItems: 'center', justifyContent: 'flex-end' }}>
                        {r.estado === 'Pendiente' && (
                          <>
                            <button className="btn btn-success btn-sm" onClick={() => review(r.id, 'Aprobado')}>Aprobar</button>
                            <button className="btn btn-outline btn-sm" style={{ color: '#b91c1c', borderColor: '#fca5a5' }} onClick={() => review(r.id, 'Rechazado')}>Rechazar</button>
                          </>
                        )}
                        <button className="btn btn-danger btn-sm" title="Eliminar" onClick={async () => { if (confirm('¿Eliminar esta solicitud?')) { await api(`/api/novelties/${r.id}`, { method: 'DELETE' }); load(); } }}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ModuleLayout>
  );
}
