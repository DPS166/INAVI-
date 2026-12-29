import React, { useState, useEffect } from 'react';
import {
  Save, ArrowLeft, Copy, Info, Plus, Trash2, RefreshCw, ArrowRightLeft,
  Award, Printer, Search, CheckCircle, AlertTriangle
} from 'lucide-react';
import { api, exportToCsv, downloadDocx } from '../api';
import { ModuleLayout } from '../components/ModuleLayout';
import { SchoolCrest } from '../components/SchoolCrest';
import { OfficialLetterhead, OfficialFooter, SignatureSelector, SignatureBlocks, useOfficialTemplate } from '../components/OfficialDocument';
import { GRADOS_NORMALIZADOS, GRUPOS } from '../constants/modules';

const STATUS_COLORS = {
  green: { bg: '#16a34a', text: '#fff', label: 'Completo' },
  yellow: { bg: '#eab308', text: '#1e293b', label: 'En Proceso' },
  red: { bg: '#dc2626', text: '#fff', label: 'Incompleto' },
  blue: { bg: '#2563eb', text: '#fff', label: 'Sin Registros' },
};

// 1. Planilla Docente SINAC (Cognitivo 70% / Actitudinal 30% / Convivencia / FJ-FI / Replicar R / Respaldo automático)
export function PlanillaSinacModule({ user, onBack }) {
  const [assignments, setAssignments] = useState([]);
  const [activePlanilla, setActivePlanilla] = useState(null); // { subject, grado, grupo, periodo, rows }
  const [showConvenciones, setShowConvenciones] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const loadAssignments = async () => {
    setAssignments(await api('/api/sinac/assignments'));
  };
  useEffect(() => { loadAssignments(); }, []);

  const openPlanilla = async (asig, perNum) => {
    setMsg('');
    const res = await api(
      `/api/sinac/planilla?subject_id=${asig.subject_id}&grado=${encodeURIComponent(asig.grado)}&grupo=${encodeURIComponent(asig.grupo)}&periodo=${perNum}&anio=${asig.anio_lectivo}`
    );
    setActivePlanilla(res);
  };

  const updateRow = (idx, field, val) => {
    const next = [...activePlanilla.rows];
    next[idx] = { ...next[idx], [field]: val };
    const cog = Number(next[idx].cognitivo || 0);
    const act = Number(next[idx].actitudinal || 0);
    const nf = cog > 0 || act > 0 ? Number((cog * 0.7 + act * 0.3).toFixed(1)) : 0;
    next[idx].nota_final = nf;
    next[idx].desempeno = nf >= 4.6 ? 'Superior' : nf >= 4.0 ? 'Alto' : nf >= 3.0 ? 'Básico' : nf > 0 ? 'Bajo' : 'Sin nota';
    setActivePlanilla({ ...activePlanilla, rows: next });
  };

  const replicateValue = (field) => {
    if (!activePlanilla.rows.length) return;
    const val = prompt(`Valor a replicar en toda la columna "${field}" (1.0 - 5.0):`, String(activePlanilla.rows[0][field] || '4.0'));
    if (val === null) return;
    const num = Number(val);
    if (Number.isNaN(num) || num < 0 || num > 5) return alert('Ingresa un valor válido entre 0 y 5.');
    const next = activePlanilla.rows.map((r) => {
      const updated = { ...r, [field]: num };
      const cog = Number(updated.cognitivo || 0);
      const act = Number(updated.actitudinal || 0);
      const nf = cog > 0 || act > 0 ? Number((cog * 0.7 + act * 0.3).toFixed(1)) : 0;
      updated.nota_final = nf;
      updated.desempeno = nf >= 4.6 ? 'Superior' : nf >= 4.0 ? 'Alto' : nf >= 3.0 ? 'Básico' : nf > 0 ? 'Bajo' : 'Sin nota';
      return updated;
    });
    setActivePlanilla({ ...activePlanilla, rows: next });
  };

  const savePlanilla = async () => {
    setSaving(true);
    setMsg('');
    try {
      await api('/api/sinac/planilla', {
        method: 'POST',
        body: {
          subject_id: activePlanilla.subject.id,
          grado: activePlanilla.grado,
          grupo: activePlanilla.grupo,
          periodo: activePlanilla.periodo,
          anio: activePlanilla.anio,
          rows: activePlanilla.rows,
        },
      });
      setMsg('Planilla guardada y respaldo automático registrado correctamente.');
      loadAssignments();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (activePlanilla) {
    return (
      <ModuleLayout
        title={`Planilla P${activePlanilla.periodo} — ${activePlanilla.subject?.nombre} (${activePlanilla.grado}-${activePlanilla.grupo})`}
        subtitle="Aspecto Cognitivo (70%) · Actitudinal (30%) · Convivencia · Asistencia FJ/FI · Cálculo automático"
        onBack={() => setActivePlanilla(null)}
        actions={
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-outline btn-sm" onClick={() => setActivePlanilla(null)}>
              <ArrowLeft size={14} /> Cambiar Curso
            </button>
            <button className="btn btn-success btn-sm" onClick={savePlanilla} disabled={saving}>
              <Save size={14} /> {saving ? 'Guardando...' : 'Guardar Planilla'}
            </button>
          </div>
        }
      >
        {msg && <div className="panel" style={{ background: '#dcfce7', color: '#166534', padding: 12 }}>{msg}</div>}
        <div className="panel">
          <div className="no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
            <button className="btn btn-outline btn-sm" onClick={() => replicateValue('cognitivo')}>
              <Copy size={13} /> R: Replicar Cognitivo
            </button>
            <button className="btn btn-outline btn-sm" onClick={() => replicateValue('actitudinal')}>
              <Copy size={13} /> R: Replicar Actitudinal
            </button>
            <button className="btn btn-outline btn-sm" onClick={() => replicateValue('convivencia')}>
              <Copy size={13} /> R: Replicar Convivencia
            </button>
            <button
              className="btn btn-outline btn-sm"
              onClick={() =>
                exportToCsv(
                  `planilla_${activePlanilla.grado}_${activePlanilla.grupo}_P${activePlanilla.periodo}.csv`,
                  ['Documento', 'Estudiante', 'Cognitivo 70%', 'Actitudinal 30%', 'Convivencia', 'Nota Final', 'Desempeño', 'FJ', 'FI', 'Observación'],
                  activePlanilla.rows.map((r) => [r.identificacion, r.nombre_completo, r.cognitivo, r.actitudinal, r.convivencia, r.nota_final, r.desempeno, r.fj, r.fi, r.observaciones])
                )
              }
            >
              Exportar Pre-Informe CSV
            </button>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Estudiante</th>
                  <th>Cognitivo (70%)</th>
                  <th>Actitudinal (30%)</th>
                  <th>Convivencia</th>
                  <th>Nota Final</th>
                  <th>Desempeño</th>
                  <th>FJ</th>
                  <th>FI</th>
                  <th>Observación</th>
                </tr>
              </thead>
              <tbody>
                {activePlanilla.rows.map((r, idx) => {
                  const incomplete = Number(r.nota_final) === 0 || Number(r.nota_final) < 3.0;
                  return (
                    <tr key={r.student_id} style={{ background: incomplete ? '#fff1f2' : undefined }}>
                      <td>{idx + 1}</td>
                      <td>
                        <strong>{r.nombre_completo}</strong>
                        <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{r.identificacion}</div>
                      </td>
                      <td><input type="number" step="0.1" min="0" max="5" className="input" style={{ width: 76 }} value={r.cognitivo} onChange={(e) => updateRow(idx, 'cognitivo', e.target.value)} /></td>
                      <td><input type="number" step="0.1" min="0" max="5" className="input" style={{ width: 76 }} value={r.actitudinal} onChange={(e) => updateRow(idx, 'actitudinal', e.target.value)} /></td>
                      <td><input type="number" step="0.1" min="0" max="5" className="input" style={{ width: 76 }} value={r.convivencia} onChange={(e) => updateRow(idx, 'convivencia', e.target.value)} /></td>
                      <td><strong style={{ fontSize: '1rem', color: r.nota_final < 3 ? '#dc2626' : '#166534' }}>{r.nota_final}</strong></td>
                      <td>
                        <span className={`badge ${r.desempeno === 'Superior' || r.desempeno === 'Alto' ? 'badge-success' : r.desempeno === 'Básico' ? 'badge-warning' : 'badge-danger'}`}>
                          {r.desempeno}
                        </span>
                      </td>
                      <td><input type="number" min="0" className="input" style={{ width: 58 }} value={r.fj} onChange={(e) => updateRow(idx, 'fj', e.target.value)} /></td>
                      <td><input type="number" min="0" className="input" style={{ width: 58 }} value={r.fi} onChange={(e) => updateRow(idx, 'fi', e.target.value)} /></td>
                      <td><input className="input" style={{ minWidth: 160 }} value={r.observaciones} onChange={(e) => updateRow(idx, 'observaciones', e.target.value)} placeholder="Observación..." /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </ModuleLayout>
    );
  }

  return (
    <ModuleLayout
      title="Planilla Docente Unificada (SINAC)"
      subtitle={user.role === 'DOCENTE' ? 'Tus cursos asignados con semáforo de avance por período' : 'Todas las planillas activas por docente y curso'}
      onBack={onBack}
      actions={
        <button className="btn btn-outline btn-sm" onClick={() => setShowConvenciones(!showConvenciones)}>
          <Info size={14} /> Convenciones
        </button>
      }
    >
      {showConvenciones && (
        <div className="panel" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          <strong>Convenciones de estado:</strong>
          {Object.entries(STATUS_COLORS).map(([k, v]) => (
            <span key={k} className="badge" style={{ background: v.bg, color: v.text }}>{v.label}</span>
          ))}
        </div>
      )}

      <div className="panel">
        <table className="data-table">
          <thead>
            <tr>
              <th>Docente</th>
              <th>Grado / Grupo</th>
              <th>Asignatura</th>
              <th>I.H.</th>
              <th>Estudiantes</th>
              <th>P1</th>
              <th>P2</th>
              <th>P3</th>
              <th>P4</th>
            </tr>
          </thead>
          <tbody>
            {assignments.map((a) => (
              <tr key={a.id}>
                <td>{a.docente_nombre}</td>
                <td><strong>{a.grado} - {a.grupo}</strong></td>
                <td>{a.asignatura}</td>
                <td>{a.intensidad_horaria}h</td>
                <td>{a.totalStudents}</td>
                {['1', '2', '3', '4'].map((p) => {
                  const st = a.periodStatus[`P${p}`] || { status: 'blue', graded: 0, total: 0 };
                  const c = STATUS_COLORS[st.status];
                  return (
                    <td key={p}>
                      <button
                        className="btn btn-sm"
                        style={{ background: c.bg, color: c.text, minWidth: 52 }}
                        title={`${c.label}: ${st.graded}/${st.total} notas`}
                        onClick={() => openPlanilla(a, p)}
                      >
                        P{p}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

// 2. Carga Académica y Control de Fechas / Períodos
export function CargaAcademicaModule({ onBack }) {
  const [tab, setTab] = useState('carga');
  const [assignments, setAssignments] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [form, setForm] = useState({ user_id: '', subject_id: '', grado: '11°', grupo: '01', intensidad_horaria: 4 });

  const load = async () => {
    const [a, p, u, s] = await Promise.all([
      api('/api/sinac/assignments?all=1'),
      api('/api/sinac/periods'),
      api('/api/users'),
      api('/api/subjects'),
    ]);
    setAssignments(a);
    setPeriods(p);
    const docs = u.filter((x) => ['DOCENTE', 'DOCENTE_APOYO'].includes(x.role));
    setTeachers(docs);
    setSubjects(s);
    if (!form.user_id && docs.length && s.length) {
      setForm((f) => ({ ...f, user_id: String(docs[0].id), subject_id: String(s[0].id) }));
    }
  };
  useEffect(() => { load(); }, []);

  const togglePeriodField = async (p, field) => {
    await api(`/api/sinac/periods/${p.id}`, { method: 'PUT', body: { [field]: !p[field] } });
    load();
  };

  return (
    <ModuleLayout title="Carga Académica y Control de Fechas" subtitle="Asignación de cursos a docentes y apertura/cierre de períodos P1–P4" onBack={onBack}>
      <div className="tabs-bar no-print">
        <button className={`tab-btn ${tab === 'carga' ? 'active' : ''}`} onClick={() => setTab('carga')}>Carga Académica</button>
        <button className={`tab-btn ${tab === 'fechas' ? 'active' : ''}`} onClick={() => setTab('fechas')}>Control de Fechas y Períodos</button>
      </div>

      {tab === 'carga' && (
        <>
          <div className="panel no-print">
            <h3 style={{ marginTop: 0 }}>Asignar Curso a Docente</h3>
            <form onSubmit={async (e) => { e.preventDefault(); await api('/api/sinac/assignments', { method: 'POST', body: form }); load(); }} className="form-grid" style={{ alignItems: 'end' }}>
              <div className="field">
                <label>Docente</label>
                <select className="select" value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })}>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.display_name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Asignatura</label>
                <select className="select" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                </select>
              </div>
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
              <div className="field"><label>I.H.</label><input type="number" min="1" max="10" className="input" value={form.intensidad_horaria} onChange={(e) => setForm({ ...form, intensidad_horaria: e.target.value })} /></div>
              <button type="submit" className="btn btn-primary"><Plus size={16} /> Asignar</button>
            </form>
          </div>

          <div className="panel">
            <table className="data-table">
              <thead><tr><th>Docente</th><th>Asignatura</th><th>Grado / Grupo</th><th>I.H.</th><th className="no-print"></th></tr></thead>
              <tbody>
                {assignments.map((a) => (
                  <tr key={a.id}>
                    <td><strong>{a.docente_nombre}</strong></td>
                    <td>{a.asignatura}</td>
                    <td>{a.grado} - {a.grupo}</td>
                    <td>{a.intensidad_horaria}h</td>
                    <td className="no-print"><button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/sinac/assignments/${a.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'fechas' && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Control de Períodos Lectivos 2026</h3>
          <table className="data-table">
            <thead>
              <tr><th>Código</th><th>Periodo</th><th>Peso %</th><th>Inicio</th><th>Fin</th><th>Subir Notas</th><th>Actividades</th><th>Recuperaciones</th><th>Visible Boletín</th></tr>
            </thead>
            <tbody>
              {periods.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.codigo}</strong></td>
                  <td>{p.nombre}</td>
                  <td>{p.peso_porcentaje}%</td>
                  <td>{p.fecha_inicio}</td>
                  <td>{p.fecha_fin}</td>
                  {['abierto_notas', 'permitir_actividades', 'permitir_recuperaciones', 'visible_boletin'].map((f) => (
                    <td key={f}>
                      <button className={`btn btn-sm ${p[f] ? 'btn-success' : 'btn-danger'}`} onClick={() => togglePeriodField(p, f)}>
                        {p[f] ? 'SÍ' : 'NO'}
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ModuleLayout>
  );
}

// 3. Cobertura y Estadísticas Gerenciales
export function EstadisticasGerencialesModule({ onBack }) {
  const [stats, setStats] = useState(null);
  useEffect(() => { api('/api/sinac/stats').then(setStats); }, []);

  if (!stats) return <ModuleLayout title="Cobertura y Estadísticas Gerenciales" onBack={onBack}><div className="panel">Cargando estadísticas...</div></ModuleLayout>;

  return (
    <ModuleLayout title="Cobertura, Rendimiento y Eficiencia Interna" subtitle="Indicadores gerenciales en tiempo real calculados desde la base institucional" onBack={onBack}>
      <div className="kpi-grid">
        <div className="kpi-card"><span className="kpi-label">Cobertura / Activos</span><span className="kpi-value" style={{ color: '#2563eb' }}>{stats.cobertura.Activo} / {stats.cobertura.total}</span></div>
        <div className="kpi-card"><span className="kpi-label">Promedio Institucional</span><span className="kpi-value" style={{ color: '#16a34a' }}>{stats.rendimiento.promedioInstitucional}</span></div>
        <div className="kpi-card"><span className="kpi-label">% Reprobación</span><span className="kpi-value" style={{ color: '#dc2626' }}>{stats.rendimiento.tasaReprobacion}%</span></div>
        <div className="kpi-card"><span className="kpi-label">Eficiencia Interna</span><span className="kpi-value" style={{ color: '#8e44ad' }}>{stats.rendimiento.eficienciaInterna}%</span></div>
      </div>

      <div className="panel">
        <h3 style={{ marginTop: 0 }}>Cobertura de Matrícula por Grado</h3>
        <table className="data-table">
          <thead><tr><th>Grado</th><th>Total</th><th>Activos</th><th>Egresados</th><th>Retirados / Desertores</th><th>% Retención</th></tr></thead>
          <tbody>
            {stats.cobertura.porGrado.map((g) => (
              <tr key={g.grado}>
                <td><strong>{g.grado}</strong></td>
                <td>{g.total}</td>
                <td>{g.activos}</td>
                <td>{g.egresados ?? 0}</td>
                <td>{g.retirados}</td>
                <td><span className="badge badge-success">{((((g.activos || 0) + (g.egresados || 0)) / Math.max(1, g.total)) * 100).toFixed(0)}%</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <h3 style={{ marginTop: 0 }}>Rendimiento Académico por Asignatura</h3>
        <table className="data-table">
          <thead><tr><th>Asignatura</th><th>Evaluados</th><th>Promedio</th><th>Reprobados</th><th>% Aprobación</th></tr></thead>
          <tbody>
            {stats.rendimiento.porAsignatura.map((s) => (
              <tr key={s.asignatura}>
                <td><strong>{s.asignatura}</strong></td>
                <td>{s.evaluados}</td>
                <td>{s.promedio}</td>
                <td>{s.reprobadas}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 100, height: 8, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden' }}>
                      <div style={{ width: `${s.tasa_aprobacion}%`, height: '100%', background: '#16a34a' }} />
                    </div>
                    <strong>{s.tasa_aprobacion}%</strong>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

// 4. Observador Virtual
export function ObservadorVirtualModule({ user, onBack }) {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ identificacion: '', estudiante_nombre: '', grado: '11°', grupo: '01', tipo: 'Positivo', descripcion: '', compromisos: '' });

  const load = async () => setRows(await api(`/api/sinac/observador?search=${encodeURIComponent(search)}`));
  useEffect(() => { load(); }, []);

  return (
    <ModuleLayout title="Observador Virtual del Estudiante" subtitle="Seguimiento formativo, reconocimientos y compromisos" onBack={onBack}>
      {user.role !== 'ESTUDIANTE' && (
        <div className="panel no-print">
          <h3 style={{ marginTop: 0 }}>Nueva Anotación en Observador</h3>
          <form onSubmit={async (e) => { e.preventDefault(); await api('/api/sinac/observador', { method: 'POST', body: form }); setForm({ ...form, identificacion: '', estudiante_nombre: '', descripcion: '', compromisos: '' }); load(); }} className="form-grid">
            <div className="field"><label>Doc. Estudiante</label><input className="input" value={form.identificacion} onChange={(e) => setForm({ ...form, identificacion: e.target.value })} required /></div>
            <div className="field"><label>Nombre Estudiante</label><input className="input" value={form.estudiante_nombre} onChange={(e) => setForm({ ...form, estudiante_nombre: e.target.value })} required /></div>
            <div className="field">
              <label>Grado</label>
              <select className="select" value={form.grado} onChange={(e) => setForm({ ...form, grado: e.target.value })}>
                {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Tipo</label>
              <select className="select" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
                <option>Positivo</option><option>Académico</option><option>Llamado de Atención</option><option>Compromiso</option>
              </select>
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}><label>Descripción</label><input className="input" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} required /></div>
            <div className="field" style={{ gridColumn: '1 / -1' }}><label>Compromisos</label><input className="input" value={form.compromisos} onChange={(e) => setForm({ ...form, compromisos: e.target.value })} /></div>
            <div><button type="submit" className="btn btn-primary"><Plus size={16} /> Registrar Anotación</button></div>
          </form>
        </div>
      )}

      <div className="panel">
        <div className="panel-header no-print">
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="input" style={{ width: 240 }} placeholder="Buscar estudiante o documento" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button className="btn btn-primary btn-sm" onClick={load}>Buscar</button>
          </div>
        </div>
        <table className="data-table">
          <thead><tr><th>Fecha</th><th>Estudiante</th><th>Grado</th><th>Tipo</th><th>Descripción</th><th>Compromisos</th><th>Autor</th><th className="no-print"></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.fecha}</td>
                <td><strong>{r.estudiante_nombre}</strong><br /><span style={{ fontSize: '0.75rem', color: '#64748b' }}>{r.identificacion}</span></td>
                <td>{r.grado}-{r.grupo}</td>
                <td><span className={`badge ${r.tipo === 'Positivo' ? 'badge-success' : r.tipo === 'Llamado de Atención' ? 'badge-danger' : 'badge-info'}`}>{r.tipo}</span></td>
                <td>{r.descripcion}</td>
                <td>{r.compromisos}</td>
                <td>{r.autor}</td>
                <td className="no-print">
                  {user.role !== 'ESTUDIANTE' && (
                    <button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/sinac/observador/${r.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

// 5. Banco de Indicadores + Transferir Indicadores
export function BancoIndicadoresModule({ onBack }) {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ area: 'Matemáticas', asignatura: 'Matemáticas', grado: '11°', periodo: '1', tipo: 'Cognitivo', descripcion: '' });
  const [transfer, setTransfer] = useState({ from_grado: '11°', to_grado: '11°', from_periodo: '1', to_periodo: '2' });

  const load = async () => setRows(await api('/api/sinac/indicators'));
  useEffect(() => { load(); }, []);

  return (
    <ModuleLayout title="Banco y Transferencia de Indicadores" subtitle="Gestión de logros e indicadores por área, grado y período" onBack={onBack}>
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Crear Indicador de Desempeño</h3>
        <form onSubmit={async (e) => { e.preventDefault(); await api('/api/sinac/indicators', { method: 'POST', body: form }); setForm({ ...form, descripcion: '' }); load(); }} className="form-grid">
          <div className="field"><label>Área</label><input className="input" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} required /></div>
          <div className="field"><label>Asignatura</label><input className="input" value={form.asignatura} onChange={(e) => setForm({ ...form, asignatura: e.target.value })} required /></div>
          <div className="field">
            <label>Grado</label>
            <select className="select" value={form.grado} onChange={(e) => setForm({ ...form, grado: e.target.value })}>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Tipo</label>
            <select className="select" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
              <option>Cognitivo</option><option>Actitudinal</option><option>Convivencia</option>
            </select>
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}><label>Descripción del Indicador / Logro</label><input className="input" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} required /></div>
          <div><button type="submit" className="btn btn-primary"><Plus size={16} /> Guardar Indicador</button></div>
        </form>

        <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '18px 0' }} />
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <strong>Transferir Indicadores:</strong>
          <select className="select" style={{ width: 120 }} value={transfer.from_grado} onChange={(e) => setTransfer({ ...transfer, from_grado: e.target.value })}>{GRADOS_NORMALIZADOS.map((g) => <option key={g}>{g}</option>)}</select>
          <span>P</span>
          <select className="select" style={{ width: 70 }} value={transfer.from_periodo} onChange={(e) => setTransfer({ ...transfer, from_periodo: e.target.value })}><option>1</option><option>2</option><option>3</option><option>4</option></select>
          <ArrowRightLeft size={16} />
          <select className="select" style={{ width: 120 }} value={transfer.to_grado} onChange={(e) => setTransfer({ ...transfer, to_grado: e.target.value })}>{GRADOS_NORMALIZADOS.map((g) => <option key={g}>{g}</option>)}</select>
          <span>P</span>
          <select className="select" style={{ width: 70 }} value={transfer.to_periodo} onChange={(e) => setTransfer({ ...transfer, to_periodo: e.target.value })}><option>1</option><option>2</option><option>3</option><option>4</option></select>
          <button className="btn btn-purple btn-sm" onClick={async () => { const r = await api('/api/sinac/indicators/transfer', { method: 'POST', body: transfer }); alert(`Transferidos ${r.transferred} indicadores.`); load(); }}>Transferir</button>
        </div>
      </div>

      <div className="panel">
        <table className="data-table">
          <thead><tr><th>Área / Asignatura</th><th>Grado</th><th>P</th><th>Tipo</th><th>Indicador</th><th>Docente</th><th className="no-print"></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.asignatura}</strong> ({r.area})</td>
                <td>{r.grado}</td>
                <td>{r.periodo}</td>
                <td><span className="badge badge-purple">{r.tipo}</span></td>
                <td>{r.descripcion}</td>
                <td>{r.docente}</td>
                <td className="no-print"><button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/sinac/indicators/${r.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

// 6. Recuperaciones
export function RecuperacionesModule({ onBack }) {
  const [rows, setRows] = useState([]);
  const [periodo, setPeriodo] = useState('1');

  const load = async () => setRows(await api(`/api/sinac/recuperaciones?periodo=${periodo}`));
  useEffect(() => { load(); }, [periodo]);

  const registrarRec = async (row) => {
    const nota = prompt(`Nota de recuperación para ${row.nombre} ${row.apellido} en ${row.asignatura} (actual ${row.nota_final}):`, '3.5');
    if (nota === null) return;
    await api(`/api/sinac/recuperaciones/${row.id}`, { method: 'PUT', body: { nota_recuperacion: Number(nota), observaciones: 'Nivelación presentada y calificada.' } });
    load();
  };

  return (
    <ModuleLayout title="Actas y Registro de Recuperaciones" subtitle="Estudiantes con desempeño Bajo o procesos de nivelación" onBack={onBack}>
      <div className="panel">
        <div className="panel-header no-print">
          <select className="select" style={{ width: 160 }} value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
            <option value="1">Periodo 1</option><option value="2">Periodo 2</option><option value="3">Periodo 3</option><option value="4">Periodo 4</option>
          </select>
        </div>
        <table className="data-table">
          <thead><tr><th>Estudiante</th><th>Grado</th><th>Asignatura</th><th>Nota Original</th><th>Recuperación</th><th>Desempeño Actual</th><th className="no-print">Acción</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.apellido} {r.nombre}</strong></td>
                <td>{r.grado}-{r.grupo}</td>
                <td>{r.asignatura}</td>
                <td>{r.nota_final}</td>
                <td><strong>{r.nota_recuperacion ?? 'Pendiente'}</strong></td>
                <td><span className={`badge ${r.desempeno === 'Bajo' ? 'badge-danger' : 'badge-success'}`}>{r.desempeno}</span></td>
                <td className="no-print">
                  <button className="btn btn-primary btn-sm" onClick={() => registrarRec(r)}>
                    <RefreshCw size={14} /> Calificar Nivelación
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

// 7. Certificados y Libro Final (Con Plantilla Escolar Oficial, Firmas y Word / PDF)
export function CertificadosLibroModule({ onBack }) {
  const [documento, setDocumento] = useState('1098765432');
  const [data, setData] = useState(null);
  const [tipoDoc, setTipoDoc] = useState('certificado'); // 'certificado' | 'libro'
  const { template, signatories, selectedSigIds, toggleSig } = useOfficialTemplate(['RECTOR', 'SECRETARIA']);

  const search = async (e) => {
    e?.preventDefault();
    try {
      setData(await api(`/api/sinac/certificate/${encodeURIComponent(documento)}`));
    } catch (err) {
      alert(err.message);
      setData(null);
    }
  };
  useEffect(() => { search(); }, []);

  const exportWord = async () => {
    if (!data) return;
    const isCert = tipoDoc === 'certificado';
    await downloadDocx({
      filename: `${isCert ? 'Certificado' : 'Libro_Final'}_${data.student.identificacion}.docx`,
      title: isCert ? 'CERTIFICADO OFICIAL DE ESTUDIOS' : 'LIBRO FINAL DE VALORACIONES',
      subtitle: `${data.student.nombre} ${data.student.apellido} — Doc. ${data.student.identificacion}`,
      meta: [
        { label: 'Grado / Grupo', value: `${data.student.grado} - ${data.student.grupo}` },
        { label: 'Año Lectivo', value: data.student.anio_lectivo },
        { label: 'Sede', value: data.student.sede },
        { label: 'Promedio Acumulado', value: `${data.promedio} (${data.estado_promocion})` },
      ],
      paragraphs: [
        `El suscrito Rector y Secretaría Académica de ${template?.tpl_header_line3 || 'la Institución Educativa'} certifican que ${data.student.nombre} ${data.student.apellido}, identificado(a) con documento No. ${data.student.identificacion}, se encuentra matriculado(a) en el grado ${data.student.grado} - ${data.student.grupo} para el año lectivo ${data.student.anio_lectivo} en la sede ${data.student.sede}.`,
      ],
      columns: ['Periodo', 'Asignatura', 'Área', 'I.H.', 'Nota Final', 'Desempeño'],
      rows: data.grades.map((g) => [`P${g.periodo}`, g.asignatura, g.area, `${g.intensidad_horaria}h`, g.nota_final, g.desempeno]),
      signatureIds: selectedSigIds,
    });
  };

  return (
    <ModuleLayout title="Certificados de Estudio y Libro Final" subtitle="Generación oficial con plantilla escolar, firmas digitales, Word (.docx) y PDF" onBack={onBack}>
      <div className="panel no-print">
        <form onSubmit={search} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <input className="input" style={{ width: 220 }} value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="Documento estudiante" required />
          <select className="select" style={{ width: 220 }} value={tipoDoc} onChange={(e) => setTipoDoc(e.target.value)}>
            <option value="certificado">Certificado de Estudios</option>
            <option value="libro">Libro Final de Calificaciones</option>
          </select>
          <button type="submit" className="btn btn-primary"><Search size={15} /> Generar Documento</button>
          {data && (
            <>
              <button type="button" className="btn btn-success btn-sm" onClick={exportWord}>Descargar Word (.docx)</button>
              <button type="button" className="btn btn-purple btn-sm" onClick={() => window.print()}><Printer size={15} /> Imprimir / PDF</button>
            </>
          )}
        </form>
        <SignatureSelector signatories={signatories} selectedIds={selectedSigIds} onToggle={toggleSig} />
      </div>

      {data && (
        <div className="panel" style={{ padding: 32 }}>
          <OfficialLetterhead template={template} />
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#1e3a8a' }}>
              {tipoDoc === 'certificado' ? 'CERTIFICADO OFICIAL DE ESTUDIOS' : 'LIBRO FINAL DE VALORACIONES'}
            </div>
          </div>

          <p style={{ lineHeight: 1.7 }}>
            El suscrito Rector y Secretaría Académica de <strong>{template?.tpl_header_line3 || 'la Institución Educativa'}</strong> certifican que{' '}
            <strong>{data.student.nombre} {data.student.apellido}</strong>, identificado(a) con documento No.{' '}
            <strong>{data.student.identificacion}</strong>, se encuentra matriculado(a) en el grado{' '}
            <strong>{data.student.grado} - {data.student.grupo}</strong> para el año lectivo <strong>{data.student.anio_lectivo}</strong>{' '}
            en la sede <strong>{data.student.sede}</strong>, con promedio acumulado de <strong>{data.promedio}</strong>{' '}
            (Estado: <span className="badge badge-info">{data.estado_promocion}</span>).
          </p>

          <table className="data-table" style={{ marginTop: 18 }}>
            <thead><tr><th>Periodo</th><th>Asignatura</th><th>Área</th><th>I.H.</th><th>Nota Final</th><th>Desempeño</th></tr></thead>
            <tbody>
              {data.grades.map((g) => (
                <tr key={g.id}>
                  <td>P{g.periodo}</td>
                  <td><strong>{g.asignatura}</strong></td>
                  <td>{g.area}</td>
                  <td>{g.intensidad_horaria}h</td>
                  <td><strong>{g.nota_final}</strong></td>
                  <td>{g.desempeno}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <SignatureBlocks signatories={signatories} selectedIds={selectedSigIds} />
          <OfficialFooter template={template} />
        </div>
      )}
    </ModuleLayout>
  );
}

// 8. Respaldos de Planilla
export function RespaldosPlanillaModule({ onBack }) {
  const [rows, setRows] = useState([]);
  useEffect(() => { api('/api/sinac/backups').then(setRows); }, []);

  return (
    <ModuleLayout title="Respaldos Automáticos de Planilla" subtitle="Trazabilidad de ingresos y guardados de calificaciones (estilo SINAC3)" onBack={onBack}>
      <div className="panel">
        <table className="data-table">
          <thead><tr><th>Fecha / Hora</th><th>Docente</th><th>Asignatura</th><th>Grado / Grupo</th><th>Periodo</th><th>Acción</th><th>IP</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.created_at}</td>
                <td><strong>{r.docente_nombre}</strong></td>
                <td>{r.asignatura}</td>
                <td>{r.grado}-{r.grupo}</td>
                <td>P{r.periodo}</td>
                <td><span className="badge badge-success">{r.accion}</span></td>
                <td>{r.ip_origen}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}
