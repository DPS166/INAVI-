import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Download, Check, XCircle, Save, BarChart3 } from 'lucide-react';
import { api, exportToCsv } from '../api';
import { ModuleLayout } from '../components/ModuleLayout';
import { SEDES } from '../constants/modules';

// 4. Control Asistencia Docente
export function AsistenciaDocenteModule({ onBack }) {
  const [records, setRecords] = useState([]);
  const [fecha, setFecha] = useState('2026-12-15');
  const [sede, setSede] = useState('SECUNDARIA');
  const [staff, setStaff] = useState([]);

  const load = async () => setRecords(await api('/api/attendance/teachers'));
  useEffect(() => { load(); }, []);

  const cargarPersonal = async () => {
    const users = await api('/api/users');
    const filtered = users.filter((u) => u.role !== 'ESTUDIANTE' && (sede === 'Todas las sedes' || u.sede === sede));
    setStaff(filtered.map((u) => ({ user_id: u.id, nombre: u.display_name, cargo: u.cargo, estado: 'Presente', observacion: '' })));
  };

  return (
    <ModuleLayout
      title="Control de Asistencia Docente y Administrativa"
      subtitle="Registro por sede escolar y exportación Excel / CSV"
      onBack={onBack}
      actions={
        <button className="btn btn-success btn-sm" onClick={() => exportToCsv('asistencia_docente.csv', ['Fecha', 'Sede', 'Personal Procesado', 'Registrado Por', 'Hora'], records.map((r) => [r.fecha, r.sede, r.detalles.length, r.registrado_por, r.hora]))}>
          <Download size={15} /> Generar Excel / CSV
        </button>
      }
    >
      <div className="panel no-print">
        <div className="form-grid" style={{ alignItems: 'end' }}>
          <div className="field"><label>Fecha</label><input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} /></div>
          <div className="field">
            <label>Sede Escolar</label>
            <select className="select" value={sede} onChange={(e) => setSede(e.target.value)}>
              <option>Todas las sedes</option>
              {SEDES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <button className="btn btn-primary" onClick={cargarPersonal}>Cargar Personal</button>
        </div>

        {staff.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <table className="data-table">
              <thead><tr><th>Nombre</th><th>Cargo</th><th>Estado</th><th>Observación</th></tr></thead>
              <tbody>
                {staff.map((st, idx) => (
                  <tr key={st.user_id}>
                    <td><strong>{st.nombre}</strong></td>
                    <td>{st.cargo}</td>
                    <td>
                      <select className="select" value={st.estado} onChange={(e) => { const n = [...staff]; n[idx].estado = e.target.value; setStaff(n); }}>
                        <option>Presente</option><option>Permiso</option><option>Incapacidad</option><option>Ausente</option>
                      </select>
                    </td>
                    <td><input className="input" value={st.observacion} onChange={(e) => { const n = [...staff]; n[idx].observacion = e.target.value; setStaff(n); }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 12 }}>
              <button className="btn btn-success" onClick={async () => { await api('/api/attendance/teachers', { method: 'POST', body: { fecha, sede, detalles: staff } }); setStaff([]); load(); }}>
                <Save size={16} /> Guardar Asistencia Docente
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="panel">
        <table className="data-table">
          <thead><tr><th>Fecha</th><th>Sede</th><th>Personal Procesado</th><th>Registrado Por</th><th>Hora</th><th className="no-print">Acción</th></tr></thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id}>
                <td>{r.fecha}</td>
                <td><span className="badge badge-info">{r.sede}</span></td>
                <td>{r.detalles.length} personas</td>
                <td>{r.registrado_por}</td>
                <td>{r.hora}</td>
                <td className="no-print">
                  <button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/attendance/teachers/${r.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

// 18. Incidentes Docentes (Privacidad por rol: el docente solo ve sus propias incidencias y no puede eliminarlas)
export function IncidentesDocentesModule({ user, onBack }) {
  const canManage = ['ADMIN', 'DIRECTIVO'].includes(user?.role);
  const isTeacher = ['DOCENTE', 'DOCENTE_APOYO'].includes(user?.role);
  const [rows, setRows] = useState([]);
  const [cedula, setCedula] = useState('');
  const [form, setForm] = useState({
    cedula: isTeacher ? user.username : '',
    docente_nombre: isTeacher ? user.display_name : '',
    sede: user?.sede || 'Principal',
    tipo_incidente: 'Infraestructura / Aula',
    descripcion: '',
    acciones_tomadas: '',
  });

  const load = async () => setRows(await api(`/api/incidents?cedula=${encodeURIComponent(canManage ? cedula : '')}`));
  useEffect(() => { load(); }, []);

  return (
    <ModuleLayout
      title="Incidentes Docentes"
      subtitle={
        canManage
          ? 'Registro confidencial, seguimiento y resolución de incidentes docentes'
          : 'Notificaciones de incidencias en las que estás implicado(a)'
      }
      onBack={onBack}
    >
      {isTeacher && (
        <div className="panel no-print" style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e3a8a', padding: '10px 14px', fontSize: '0.84rem' }}>
          Por privacidad, solo puedes ver las incidencias donde estás implicado(a). Solo <strong>Rectoría, Coordinación o Administración</strong> pueden resolver o eliminar estos registros.
        </div>
      )}

      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Reportar Incidente</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api('/api/incidents', { method: 'POST', body: form });
            setForm({
              cedula: isTeacher ? user.username : '',
              docente_nombre: isTeacher ? user.display_name : '',
              sede: user?.sede || 'Principal',
              tipo_incidente: 'Infraestructura / Aula',
              descripcion: '',
              acciones_tomadas: '',
            });
            load();
          }}
          className="form-grid"
        >
          <div className="field">
            <label>Cédula</label>
            <input className="input" value={form.cedula} onChange={(e) => setForm({ ...form, cedula: e.target.value })} readOnly={isTeacher} />
          </div>
          <div className="field">
            <label>Docente</label>
            <input className="input" value={form.docente_nombre} onChange={(e) => setForm({ ...form, docente_nombre: e.target.value })} readOnly={isTeacher} required />
          </div>
          <div className="field">
            <label>Sede</label>
            <select className="select" value={form.sede} onChange={(e) => setForm({ ...form, sede: e.target.value })}>
              {SEDES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="field"><label>Tipo</label><input className="input" value={form.tipo_incidente} onChange={(e) => setForm({ ...form, tipo_incidente: e.target.value })} required /></div>
          <div className="field"><label>Descripción</label><input className="input" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} required /></div>
          <div className="field"><label>Acciones Tomadas</label><input className="input" value={form.acciones_tomadas} onChange={(e) => setForm({ ...form, acciones_tomadas: e.target.value })} /></div>
          <div className="field" style={{ justifyContent: 'flex-end' }}><button type="submit" className="btn btn-primary"><Plus size={16} /> Registrar</button></div>
        </form>
      </div>

      <div className="panel">
        {canManage && (
          <div className="panel-header no-print">
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="input" style={{ width: 230 }} placeholder="Buscar por cédula o docente" value={cedula} onChange={(e) => setCedula(e.target.value)} />
              <button className="btn btn-primary btn-sm" onClick={load}>Buscar</button>
            </div>
          </div>
        )}
        <table className="data-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Cédula</th>
              <th>Docente</th>
              <th>Sede</th>
              <th>Tipo</th>
              <th>Descripción</th>
              <th>Estado</th>
              {canManage && <th className="no-print">Acción</th>}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={canManage ? 8 : 7} style={{ textAlign: 'center', color: '#64748b', padding: 18 }}>
                  {isTeacher ? 'No tienes incidencias registradas a tu nombre.' : 'No hay incidencias registradas.'}
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.fecha}</td>
                <td>{r.cedula}</td>
                <td><strong>{r.docente_nombre}</strong></td>
                <td>{r.sede}</td>
                <td>{r.tipo_incidente}</td>
                <td>{r.descripcion}</td>
                <td><span className={`badge ${r.estado === 'Resuelto' ? 'badge-success' : 'badge-warning'}`}>{r.estado}</span></td>
                {canManage && (
                  <td className="no-print" style={{ display: 'flex', gap: 6 }}>
                    {r.estado !== 'Resuelto' && (
                      <button className="btn btn-success btn-sm" onClick={async () => { await api(`/api/incidents/${r.id}`, { method: 'PUT', body: { estado: 'Resuelto' } }); load(); }}>Resolver</button>
                    )}
                    <button className="btn btn-danger btn-sm" onClick={async () => { if (confirm('¿Eliminar esta incidencia?')) { await api(`/api/incidents/${r.id}`, { method: 'DELETE' }); load(); } }}><Trash2 size={14} /></button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

// 19. Permisos Docentes (Badge updates live!)
export function PermisosDocentesModule({ user, onBack, refreshSummary }) {
  const canDecide = ['ADMIN', 'DIRECTIVO'].includes(user?.role);
  const [tab, setTab] = useState('consulta');
  const [rows, setRows] = useState([]);
  const [cedula, setCedula] = useState('');
  const [form, setForm] = useState({ motivo: 'Cita médica', duracion: '3 horas', desde: '2026-12-18', hora_inicio: '08:00', hora_fin: '11:00', observaciones: '' });

  const load = async () => {
    setRows(await api(`/api/permissions?cedula=${encodeURIComponent(cedula)}`));
    refreshSummary?.();
  };
  useEffect(() => { load(); }, []);

  const decide = async (id, estado) => {
    const just = prompt(`Observación para marcar como ${estado}:`, estado === 'Aprobado' ? 'Permiso autorizado por coordinación.' : 'No cumple requisito o cruce de jornada.');
    if (just === null) return;
    await api(`/api/permissions/${id}/decision`, { method: 'PUT', body: { estado, justificacion_respuesta: just } });
    load();
  };

  const countBy = (st) => rows.filter((r) => r.estado === st).length;

  return (
    <ModuleLayout title="Permisos Docentes" subtitle="Aprobación, rechazo y estadísticas en tiempo real (sincronizado con insignia del panel)" onBack={onBack}>
      <div className="tabs-bar no-print">
        <button className={`tab-btn ${tab === 'consulta' ? 'active' : ''}`} onClick={() => setTab('consulta')}>Consulta y Gestión de Permisos</button>
        <button className={`tab-btn ${tab === 'estadisticas' ? 'active' : ''}`} onClick={() => setTab('estadisticas')}><BarChart3 size={14} /> Estadísticas</button>
      </div>

      {tab === 'consulta' && (
        <>
          <div className="panel no-print">
            <h3 style={{ marginTop: 0 }}>Solicitar Nuevo Permiso</h3>
            <form onSubmit={async (e) => { e.preventDefault(); await api('/api/permissions', { method: 'POST', body: form }); setForm({ ...form, observaciones: '' }); load(); }} className="form-grid" style={{ alignItems: 'end' }}>
              <div className="field"><label>Motivo</label><input className="input" value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} required /></div>
              <div className="field"><label>Duración</label><input className="input" value={form.duracion} onChange={(e) => setForm({ ...form, duracion: e.target.value })} required /></div>
              <div className="field"><label>Fecha</label><input type="date" className="input" value={form.desde} onChange={(e) => setForm({ ...form, desde: e.target.value })} required /></div>
              <div className="field"><label>Hora Inicio</label><input type="time" className="input" value={form.hora_inicio} onChange={(e) => setForm({ ...form, hora_inicio: e.target.value })} /></div>
              <div className="field"><label>Hora Fin</label><input type="time" className="input" value={form.hora_fin} onChange={(e) => setForm({ ...form, hora_fin: e.target.value })} /></div>
              <div className="field"><label>Observaciones</label><input className="input" value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} /></div>
              <button type="submit" className="btn btn-primary"><Plus size={16} /> Radicar Permiso</button>
            </form>
          </div>

          <div className="panel">
            <div className="panel-header no-print">
              <div style={{ display: 'flex', gap: 8 }}>
                {canDecide && (
                  <>
                    <input className="input" style={{ width: 220 }} placeholder="Buscar por cédula o docente" value={cedula} onChange={(e) => setCedula(e.target.value)} />
                    <button className="btn btn-primary btn-sm" onClick={load}>Buscar</button>
                  </>
                )}
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Radicado</th><th>Fecha</th><th>Docente</th><th>Motivo</th><th>Desde</th><th>Horario</th><th>Estado</th><th>Justificación</th>{canDecide && <th className="no-print">Acciones</th>}</tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.radicado}</strong></td>
                      <td>{r.fecha_solicitud}</td>
                      <td>{r.nombres}<br /><span style={{ fontSize: '0.76rem', color: '#64748b' }}>CC {r.cedula}</span></td>
                      <td>{r.motivo} ({r.duracion})</td>
                      <td>{r.desde}</td>
                      <td>{r.hora_inicio} - {r.hora_fin}</td>
                      <td>
                        <span className={`badge ${r.estado === 'Aprobado' ? 'badge-success' : r.estado === 'Negado' ? 'badge-danger' : 'badge-warning'}`}>
                          {r.estado}
                        </span>
                      </td>
                      <td>{r.justificacion_respuesta || '—'}</td>
                      {canDecide && (
                        <td className="no-print" style={{ display: 'flex', gap: 5 }}>
                          <button className="btn btn-success btn-sm" title="Aprobar" onClick={() => decide(r.id, 'Aprobado')}><Check size={14} /></button>
                          <button className="btn btn-danger btn-sm" title="Negar" onClick={() => decide(r.id, 'Negado')}><XCircle size={14} /></button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'estadisticas' && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Resumen Estadístico de Permisos</h3>
          <div className="kpi-grid">
            <div className="kpi-card"><span className="kpi-label">Total Solicitudes</span><span className="kpi-value">{rows.length}</span></div>
            <div className="kpi-card"><span className="kpi-label">Pendientes</span><span className="kpi-value" style={{ color: '#d97706' }}>{countBy('Pendiente')}</span></div>
            <div className="kpi-card"><span className="kpi-label">Aprobados</span><span className="kpi-value" style={{ color: '#16a34a' }}>{countBy('Aprobado')}</span></div>
            <div className="kpi-card"><span className="kpi-label">Negados</span><span className="kpi-value" style={{ color: '#dc2626' }}>{countBy('Negado')}</span></div>
          </div>
        </div>
      )}
    </ModuleLayout>
  );
}

// 20. Registro Incapacidades / Licencia
export function IncapacidadesModule({ onBack }) {
  const [rows, setRows] = useState([]);
  const [anio, setAnio] = useState('');
  const [form, setForm] = useState({ anio: '2026', nombres: '', cargo: 'Docente', motivo: 'Incapacidad Médica General', duracion: '3 días', desde: '2026-12-15', hasta: '2026-12-17', observaciones: '' });

  const load = async () => setRows(await api(`/api/leaves?anio=${anio}`));
  useEffect(() => { load(); }, [anio]);

  return (
    <ModuleLayout
      title="Registro de Incapacidades y Licencias"
      subtitle="Control histórico por año y exportación de soportes"
      onBack={onBack}
      actions={
        <button className="btn btn-success btn-sm" onClick={() => exportToCsv('incapacidades_licencias.csv', ['ID', 'Fecha Solicitud', 'Docente', 'Cargo', 'Motivo', 'Duración', 'Desde', 'Hasta'], rows.map((r) => [r.id, r.fecha_solicitud, r.nombres, r.cargo, r.motivo, r.duracion, r.desde, r.hasta]))}>
          <Download size={15} /> Descargar CSV
        </button>
      }
    >
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Nueva Incapacidad / Licencia</h3>
        <form onSubmit={async (e) => { e.preventDefault(); await api('/api/leaves', { method: 'POST', body: form }); setForm({ ...form, nombres: '', observaciones: '' }); load(); }} className="form-grid">
          <div className="field"><label>Docente / Funcionario</label><input className="input" value={form.nombres} onChange={(e) => setForm({ ...form, nombres: e.target.value })} required /></div>
          <div className="field"><label>Cargo</label><input className="input" value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })} /></div>
          <div className="field"><label>Motivo</label><input className="input" value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} required /></div>
          <div className="field"><label>Duración</label><input className="input" value={form.duracion} onChange={(e) => setForm({ ...form, duracion: e.target.value })} required /></div>
          <div className="field"><label>Desde</label><input type="date" className="input" value={form.desde} onChange={(e) => setForm({ ...form, desde: e.target.value })} /></div>
          <div className="field"><label>Hasta</label><input type="date" className="input" value={form.hasta} onChange={(e) => setForm({ ...form, hasta: e.target.value })} /></div>
          <div className="field"><label>Observaciones</label><input className="input" value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} /></div>
          <div className="field" style={{ justifyContent: 'flex-end' }}><button type="submit" className="btn btn-primary"><Plus size={16} /> Registrar</button></div>
        </form>
      </div>

      <div className="panel">
        <div className="panel-header no-print">
          <select className="select" style={{ width: 150 }} value={anio} onChange={(e) => setAnio(e.target.value)}>
            <option value="">Todos los años</option>
            <option value="2026">2026</option>
            <option value="2025">2025</option>
          </select>
        </div>
        <table className="data-table">
          <thead><tr><th>ID</th><th>Solicitud</th><th>Nombres</th><th>Cargo</th><th>Motivo</th><th>Duración</th><th>Desde</th><th>Hasta</th><th className="no-print"></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                <td>{r.fecha_solicitud}</td>
                <td><strong>{r.nombres}</strong></td>
                <td>{r.cargo}</td>
                <td>{r.motivo}</td>
                <td>{r.duracion}</td>
                <td>{r.desde}</td>
                <td>{r.hasta}</td>
                <td className="no-print"><button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/leaves/${r.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

const COMPETENCIAS_1278 = [
  'Dominio Curricular',
  'Planeación y Organización Académica',
  'Pedagógica y Didáctica',
  'Evaluación del Aprendizaje',
  'Uso Pedagógico de Recursos',
  'Seguimiento de Procesos',
  'Comunicación Institucional',
  'Interacción con la Comunidad y el Entorno',
  'Liderazgo y Trabajo en Equipo',
  'Compromiso Social e Institucional',
];

function nivel1278(score) {
  if (score === null || score === undefined || score === '') return { label: 'Pendiente', cls: 'badge-warning' };
  const n = Number(score);
  if (n >= 90) return { label: 'Sobresaliente', cls: 'badge-success' };
  if (n >= 60) return { label: 'Satisfactorio', cls: 'badge-info' };
  return { label: 'No Satisfactorio', cls: 'badge-danger' };
}

// 26. Evidencias Evaluación Desempeño 1278 (Autoevaluación + Link/Archivo + Validación Rector/Coordinador)
export function EvaluacionDesempenoModule({ user, onBack }) {
  const isEvaluator = ['ADMIN', 'DIRECTIVO'].includes(user?.role);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState([]);
  const [filterDoc, setFilterDoc] = useState('');
  const [filterAnio, setFilterAnio] = useState('2026');
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [evalTarget, setEvalTarget] = useState(null);
  const [evalForm, setEvalForm] = useState({ puntaje: '', observaciones: '', estado: 'Validada' });

  const [form, setForm] = useState({
    anio: '2026',
    competencia: COMPETENCIAS_1278[0],
    evidencia_url: '',
    evidencia: '',
    autoevaluacion_puntaje: '',
    autoevaluacion_justificacion: '',
  });

  const load = async () => {
    const qs = new URLSearchParams({
      ...(filterAnio ? { anio: filterAnio } : {}),
      ...(isEvaluator && filterDoc ? { docente_cedula: filterDoc } : {}),
    }).toString();
    const [r, s] = await Promise.all([
      api(`/api/evaluations?${qs}`),
      api(`/api/evaluations/summary?${filterAnio ? `anio=${encodeURIComponent(filterAnio)}` : ''}`),
    ]);
    setRows(r);
    setSummary(s);
  };

  useEffect(() => { load(); }, [filterAnio]);

  const submitEvidence = async (e) => {
    e.preventDefault();
    if (!form.evidencia_url.trim() && !form.evidencia.trim() && !file) {
      alert('Debes ingresar el enlace (link) de la evidencia, una descripción o adjuntar un archivo.');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append('archivo', file);
      const res = await fetch('/api/evaluations', { method: 'POST', body: fd, credentials: 'same-origin' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Error al guardar evidencia');
      }
      setForm({ ...form, evidencia_url: '', evidencia: '', autoevaluacion_puntaje: '', autoevaluacion_justificacion: '' });
      setFile(null);
      const inp = document.getElementById('eval1278-file-input');
      if (inp) inp.value = '';
      load();
    } catch (err) {
      alert(err.message || 'No se pudo enviar la evidencia');
    } finally {
      setSaving(false);
    }
  };

  const openEvaluate = (row) => {
    setEvalTarget(row);
    setEvalForm({
      puntaje: row.estado === 'Validada' || row.estado === 'Evaluado' ? String(row.puntaje ?? '') : String(row.autoevaluacion_puntaje ?? ''),
      observaciones: row.observaciones || '',
      estado: 'Validada',
    });
  };

  const submitEvaluation = async (e) => {
    e.preventDefault();
    if (!evalTarget) return;
    await api(`/api/evaluations/${evalTarget.id}/evaluate`, {
      method: 'PUT',
      body: {
        puntaje: Number(evalForm.puntaje),
        observaciones: evalForm.observaciones,
        estado: evalForm.estado,
      },
    });
    setEvalTarget(null);
    load();
  };

  const mySummary = !isEvaluator && summary.length ? summary[0] : null;
  const globalAutoAvg = mySummary?.promedio_auto ?? null;
  const globalFinalAvg = mySummary?.promedio_final ?? null;
  const myLevel = nivel1278(globalFinalAvg);

  return (
    <ModuleLayout
      title="Evaluación de Desempeño Docente (Decreto 1278)"
      subtitle={
        isEvaluator
          ? 'Validación de evidencias, autoevaluaciones y calificación final por competencia con promedio automático'
          : 'Sube tus evidencias por enlace o archivo, registra tu autoevaluación y consulta tu promedio final'
      }
      onBack={onBack}
      actions={
        <button
          className="btn btn-success btn-sm"
          onClick={() =>
            exportToCsv(
              `evaluacion_1278_${filterAnio}.csv`,
              ['Año', 'Cédula', 'Docente', 'Competencia', 'Link Evidencia', 'Autoevaluación', 'Justificación Auto', 'Valoración Final', 'Estado', 'Evaluador', 'Observaciones'],
              rows.map((r) => [
                r.anio,
                r.docente_cedula,
                r.docente_nombre,
                r.competencia,
                r.evidencia_url || r.evidencia,
                r.autoevaluacion_puntaje ?? '',
                r.autoevaluacion_justificacion || '',
                r.estado === 'Validada' || r.estado === 'Evaluado' ? r.puntaje : '',
                r.estado,
                r.evaluado_por || '',
                r.observaciones || '',
              ])
            )
          }
        >
          <Download size={14} /> Exportar CSV
        </button>
      }
    >
      {/* KPIs de Promedio para el Docente */}
      {!isEvaluator && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">Competencias Registradas</span>
            <span className="kpi-value">{rows.length}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Promedio Autoevaluación</span>
            <span className="kpi-value" style={{ color: '#2563eb' }}>
              {globalAutoAvg !== null ? globalAutoAvg.toFixed(2) : '—'}
            </span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Promedio Final Validado</span>
            <span className="kpi-value" style={{ color: '#15803d' }}>
              {globalFinalAvg !== null ? globalFinalAvg.toFixed(2) : 'Pendiente'}
            </span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Nivel Decreto 1278</span>
            <span className="kpi-value" style={{ fontSize: '1.1rem' }}>
              <span className={`badge ${myLevel.cls}`}>{myLevel.label}</span>
            </span>
          </div>
        </div>
      )}

      {/* Formulario del Docente para subir Link + Autoevaluación + Justificación */}
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>
          {isEvaluator ? 'Registrar Evidencia o Competencia (Opcional)' : 'Cargar Evidencia y Autoevaluación'}
        </h3>
        <form onSubmit={submitEvidence} className="form-grid" style={{ alignItems: 'end' }}>
          <div className="field">
            <label>Año</label>
            <select className="select" value={form.anio} onChange={(e) => setForm({ ...form, anio: e.target.value })}>
              <option value="2026">2026</option>
              <option value="2027">2027</option>
            </select>
          </div>
          <div className="field">
            <label>Competencia *</label>
            <select className="select" value={form.competencia} onChange={(e) => setForm({ ...form, competencia: e.target.value })}>
              {COMPETENCIAS_1278.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Autoevaluación (0 - 100) *</label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              className="input"
              placeholder="Ej: 90"
              value={form.autoevaluacion_puntaje}
              onChange={(e) => setForm({ ...form, autoevaluacion_puntaje: e.target.value })}
              required
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Enlace / Link de la Evidencia (Google Drive, OneDrive, PDF en la nube)</label>
            <input
              type="url"
              className="input"
              placeholder="https://drive.google.com/..."
              value={form.evidencia_url}
              onChange={(e) => setForm({ ...form, evidencia_url: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Archivo Adjunto (opcional, máx. 10 MB)</label>
            <input
              id="eval1278-file-input"
              type="file"
              className="input"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>
          <div className="field">
            <label>Descripción breve de la evidencia</label>
            <input
              className="input"
              placeholder="Ej: Guías y planeaciones P1–P4"
              value={form.evidencia}
              onChange={(e) => setForm({ ...form, evidencia: e.target.value })}
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Justificación de la Autoevaluación *</label>
            <textarea
              className="input"
              rows={2}
              placeholder="Explica por qué consideras que mereces este puntaje en esta competencia..."
              value={form.autoevaluacion_justificacion}
              onChange={(e) => setForm({ ...form, autoevaluacion_justificacion: e.target.value })}
              required
            />
          </div>
          <div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Plus size={16} /> {saving ? 'Enviando...' : 'Enviar Evidencia y Autoevaluación'}
            </button>
          </div>
        </form>
      </div>

      {/* Tabla Resumen de Promedios Finales por Docente (solo Rector/Coordinador/Admin) */}
      {isEvaluator && (
        <div className="panel">
          <div className="panel-header">
            <h3 style={{ margin: 0 }}>Promedio Final Evaluación 1278 por Docente ({filterAnio})</h3>
            <select className="select no-print" style={{ width: 110 }} value={filterAnio} onChange={(e) => setFilterAnio(e.target.value)}>
              <option value="2026">2026</option>
              <option value="2027">2027</option>
              <option value="">Todos</option>
            </select>
          </div>
          <div className="table-wrap">
            <table className="data-table" style={{ fontSize: '0.83rem' }}>
              <thead>
                <tr>
                  <th>Docente</th>
                  <th>Competencias</th>
                  <th>Validadas</th>
                  <th>Pendientes</th>
                  <th>Prom. Autoevaluación</th>
                  <th>Prom. Final 1278</th>
                  <th>Nivel Desempeño</th>
                </tr>
              </thead>
              <tbody>
                {summary.length === 0 && (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: '#64748b', padding: 14 }}>Sin registros para este año.</td></tr>
                )}
                {summary.map((s) => {
                  const niv = nivel1278(s.promedio_final);
                  return (
                    <tr key={`${s.anio}_${s.docente_cedula}`}>
                      <td><strong>{s.docente_nombre}</strong><br /><span style={{ fontSize: '0.73rem', color: '#64748b' }}>CC {s.docente_cedula}</span></td>
                      <td>{s.total_competencias}</td>
                      <td>{s.validadas}</td>
                      <td>{s.pendientes}</td>
                      <td>{s.promedio_auto !== null ? s.promedio_auto.toFixed(2) : '—'}</td>
                      <td><strong style={{ fontSize: '0.95rem', color: '#15803d' }}>{s.promedio_final !== null ? s.promedio_final.toFixed(2) : '—'}</strong></td>
                      <td><span className={`badge ${niv.cls}`}>{niv.label}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detalle por Competencia */}
      <div className="panel">
        <div className="panel-header">
          <h3 style={{ margin: 0 }}>Detalle por Competencia ({rows.length})</h3>
          {isEvaluator && (
            <div className="no-print" style={{ display: 'flex', gap: 8 }}>
              <input className="input" style={{ width: 210 }} placeholder="Buscar docente o cédula" value={filterDoc} onChange={(e) => setFilterDoc(e.target.value)} />
              <button className="btn btn-primary btn-sm" onClick={load}>Filtrar</button>
            </div>
          )}
        </div>
        <div className="table-wrap">
          <table className="data-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>Año</th>
                {isEvaluator && <th>Docente</th>}
                <th>Competencia</th>
                <th>Evidencia / Link</th>
                <th>Autoevaluación</th>
                <th>Valoración Final</th>
                <th>Estado</th>
                <th className="no-print" style={{ textAlign: 'right' }}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={isEvaluator ? 8 : 7} style={{ textAlign: 'center', color: '#64748b', padding: 18 }}>No hay evidencias registradas aún.</td></tr>
              )}
              {rows.map((r) => {
                const isDone = r.estado === 'Validada' || r.estado === 'Evaluado';
                return (
                  <tr key={r.id}>
                    <td>{r.anio}</td>
                    {isEvaluator && (
                      <td style={{ minWidth: 140 }}>
                        <strong>{r.docente_nombre}</strong>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>CC {r.docente_cedula}</div>
                      </td>
                    )}
                    <td style={{ minWidth: 130 }}><strong>{r.competencia}</strong></td>
                    <td style={{ minWidth: 150 }}>
                      <div>{r.evidencia}</div>
                      <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                        {r.evidencia_url && (
                          <a href={r.evidencia_url} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm" style={{ textDecoration: 'none', padding: '2px 7px', fontSize: '0.72rem' }}>
                            Abrir Link
                          </a>
                        )}
                        {r.archivo_url && (
                          <a href={r.archivo_url} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm" style={{ textDecoration: 'none', padding: '2px 7px', fontSize: '0.72rem' }}>
                            Ver Archivo
                          </a>
                        )}
                      </div>
                    </td>
                    <td style={{ minWidth: 150 }}>
                      <strong>{r.autoevaluacion_puntaje !== null && r.autoevaluacion_puntaje !== undefined ? r.autoevaluacion_puntaje : '—'}</strong>
                      {r.autoevaluacion_justificacion && (
                        <div style={{ fontSize: '0.72rem', color: '#475569', marginTop: 2 }}>{r.autoevaluacion_justificacion}</div>
                      )}
                    </td>
                    <td>
                      <strong style={{ fontSize: '0.92rem', color: isDone ? '#15803d' : '#94a3b8' }}>
                        {isDone ? r.puntaje : '—'}
                      </strong>
                      {r.observaciones && (
                        <div style={{ fontSize: '0.72rem', color: '#475569', marginTop: 2 }}>
                          <strong>{r.evaluado_por || 'Evaluador'}:</strong> {r.observaciones}
                        </div>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span className={`badge ${isDone ? 'badge-success' : r.estado === 'Requiere Ajustes' ? 'badge-danger' : 'badge-warning'}`}>
                        {r.estado}
                      </span>
                    </td>
                    <td className="no-print" style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 5 }}>
                        {isEvaluator && (
                          <button className="btn btn-primary btn-sm" onClick={() => openEvaluate(r)}>
                            {isDone ? 'Editar Nota' : 'Validar y Calificar'}
                          </button>
                        )}
                        {(isEvaluator || !isDone) && (
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={async () => {
                              if (confirm('¿Eliminar este registro?')) {
                                await api(`/api/evaluations/${r.id}`, { method: 'DELETE' });
                                load();
                              }
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Validación y Valoración Final (Rector / Coordinador / Admin) */}
      {evalTarget && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 540 }}>
            <h3 style={{ marginTop: 0 }}>Validar y Calificar · {evalTarget.competencia}</h3>
            <p style={{ fontSize: '0.84rem', color: '#475569', marginTop: 0 }}>
              <strong>Docente:</strong> {evalTarget.docente_nombre} · <strong>Autoevaluación:</strong> {evalTarget.autoevaluacion_puntaje ?? '—'}
            </p>
            {evalTarget.autoevaluacion_justificacion && (
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 12px', fontSize: '0.8rem', marginBottom: 12 }}>
                <strong>Justificación del docente:</strong> {evalTarget.autoevaluacion_justificacion}
              </div>
            )}
            <form onSubmit={submitEvaluation} className="form-grid">
              <div className="field">
                <label>Valoración Final (0 - 100) *</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  className="input"
                  value={evalForm.puntaje}
                  onChange={(e) => setEvalForm({ ...evalForm, puntaje: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Estado</label>
                <select className="select" value={evalForm.estado} onChange={(e) => setEvalForm({ ...evalForm, estado: e.target.value })}>
                  <option value="Validada">Validada (Aprobada)</option>
                  <option value="Requiere Ajustes">Requiere Ajustes</option>
                </select>
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Observaciones del Rector / Coordinador</label>
                <textarea
                  className="input"
                  rows={3}
                  value={evalForm.observaciones}
                  onChange={(e) => setEvalForm({ ...evalForm, observaciones: e.target.value })}
                  placeholder="Retroalimentación sobre la evidencia presentada..."
                />
              </div>
              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setEvalTarget(null)}>Cancelar</button>
                <button type="submit" className="btn btn-success">Guardar Valoración</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ModuleLayout>
  );
}
