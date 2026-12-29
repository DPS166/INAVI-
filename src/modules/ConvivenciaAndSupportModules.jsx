import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Eye, Download, MessageSquarePlus } from 'lucide-react';
import { api, exportToCsv } from '../api';
import { ModuleLayout } from '../components/ModuleLayout';
import { GRADOS_NORMALIZADOS, GRUPOS, SEDES } from '../constants/modules';

// 6. Terna de Convivencia
export function TernaConvivenciaModule({ onBack }) {
  const [rows, setRows] = useState([]);
  const [preview, setPreview] = useState(null);
  const [form, setForm] = useState({
    semana: 'Semana 41 (14/12 - 18/12)',
    sede: 'Principal',
    aspectos_positivos: '',
    aspectos_mejorar: '',
    compromisos: '',
    casos_especiales: '',
  });

  const load = async () => setRows(await api('/api/discipline'));
  useEffect(() => { load(); }, []);

  return (
    <ModuleLayout title="Terna de Convivencia" subtitle="Reportes semanales de convivencia y disciplina escolar" onBack={onBack}>
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Diligenciar Reporte Semanal</h3>
        <form onSubmit={async (e) => { e.preventDefault(); await api('/api/discipline', { method: 'POST', body: form }); setForm({ ...form, aspectos_positivos: '', aspectos_mejorar: '', compromisos: '', casos_especiales: '' }); load(); }} className="form-grid">
          <div className="field"><label>Semana</label><input className="input" value={form.semana} onChange={(e) => setForm({ ...form, semana: e.target.value })} required /></div>
          <div className="field">
            <label>Sede</label>
            <select className="select" value={form.sede} onChange={(e) => setForm({ ...form, sede: e.target.value })}>
              {SEDES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="field"><label>Aspectos Positivos</label><input className="input" value={form.aspectos_positivos} onChange={(e) => setForm({ ...form, aspectos_positivos: e.target.value })} required /></div>
          <div className="field"><label>Aspectos por Mejorar</label><input className="input" value={form.aspectos_mejorar} onChange={(e) => setForm({ ...form, aspectos_mejorar: e.target.value })} /></div>
          <div className="field"><label>Compromisos</label><input className="input" value={form.compromisos} onChange={(e) => setForm({ ...form, compromisos: e.target.value })} /></div>
          <div className="field"><label>Casos Especiales</label><input className="input" value={form.casos_especiales} onChange={(e) => setForm({ ...form, casos_especiales: e.target.value })} /></div>
          <div><button type="submit" className="btn btn-primary"><Plus size={16} /> Enviar Reporte</button></div>
        </form>
      </div>

      <div className="panel">
        <table className="data-table">
          <thead><tr><th>ID</th><th>Docente Encargado</th><th>Semana</th><th>Fecha Envío</th><th>Sede</th><th>Estado</th><th className="no-print">Acciones</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                <td><strong>{r.docente_encargado}</strong></td>
                <td>{r.semana}</td>
                <td>{r.fecha_envio}</td>
                <td>{r.sede}</td>
                <td><span className="badge badge-success">{r.estado}</span></td>
                <td className="no-print" style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => setPreview(r)}><Eye size={14} /> PDF</button>
                  <button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/discipline/${r.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {preview && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="panel-header">
              <h3 style={{ margin: 0 }}>Reporte Terna de Convivencia — {preview.semana}</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setPreview(null)}>Cerrar</button>
            </div>
            <p><strong>Docente:</strong> {preview.docente_encargado} · <strong>Sede:</strong> {preview.sede} · <strong>Fecha:</strong> {preview.fecha_envio}</p>
            <p><strong>Aspectos Positivos:</strong> {preview.aspectos_positivos}</p>
            <p><strong>Aspectos a Mejorar:</strong> {preview.aspectos_mejorar}</p>
            <p><strong>Compromisos:</strong> {preview.compromisos}</p>
            <p><strong>Casos Especiales:</strong> {preview.casos_especiales}</p>
          </div>
        </div>
      )}
    </ModuleLayout>
  );
}

// 7. Justificaciones Inasistencias
export function JustificacionesModule({ onBack }) {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ estudiante_nombre: '', identificacion: '', curso: '11° - 01', fecha_inicio: '2026-12-15', fecha_fin: '2026-12-15', dias: 1, motivo: '' });

  const load = async () => setRows(await api(`/api/justifications?search=${encodeURIComponent(search)}`));
  useEffect(() => { load(); }, []);

  return (
    <ModuleLayout title="Justificaciones de Inasistencias" subtitle="Registro y autorización de excusas estudiantiles" onBack={onBack}>
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Nueva Justificación</h3>
        <form onSubmit={async (e) => { e.preventDefault(); await api('/api/justifications', { method: 'POST', body: form }); setForm({ ...form, estudiante_nombre: '', identificacion: '', motivo: '' }); load(); }} className="form-grid" style={{ alignItems: 'end' }}>
          <div className="field"><label>Estudiante</label><input className="input" value={form.estudiante_nombre} onChange={(e) => setForm({ ...form, estudiante_nombre: e.target.value })} required /></div>
          <div className="field"><label>Curso</label><input className="input" value={form.curso} onChange={(e) => setForm({ ...form, curso: e.target.value })} required /></div>
          <div className="field"><label>Fecha Inicio</label><input type="date" className="input" value={form.fecha_inicio} onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })} required /></div>
          <div className="field"><label>Fecha Fin</label><input type="date" className="input" value={form.fecha_fin} onChange={(e) => setForm({ ...form, fecha_fin: e.target.value })} required /></div>
          <div className="field"><label>Días</label><input type="number" min="1" className="input" value={form.dias} onChange={(e) => setForm({ ...form, dias: e.target.value })} /></div>
          <div className="field"><label>Motivo / Soporte</label><input className="input" value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} required /></div>
          <button type="submit" className="btn btn-primary"><Plus size={16} /> Autorizar Excusa</button>
        </form>
      </div>

      <div className="panel">
        <div className="panel-header no-print">
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="input" style={{ width: 250 }} placeholder="Buscar por ID, estudiante o curso" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button className="btn btn-primary btn-sm" onClick={load}>Buscar</button>
            <button className="btn btn-outline btn-sm" onClick={() => { setSearch(''); api('/api/justifications').then(setRows); }}>Mostrar Todas</button>
          </div>
        </div>
        <table className="data-table">
          <thead><tr><th>ID</th><th>Estudiante</th><th>Curso</th><th>Desde</th><th>Hasta</th><th>Días</th><th>Motivo</th><th>Autorización</th><th className="no-print">Acción</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                <td><strong>{r.estudiante_nombre}</strong></td>
                <td>{r.curso}</td>
                <td>{r.fecha_inicio}</td>
                <td>{r.fecha_fin}</td>
                <td>{r.dias}</td>
                <td>{r.motivo}</td>
                <td><span className="badge badge-success">{r.fecha_autorizacion}</span></td>
                <td className="no-print">
                  <button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/justifications/${r.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

// 15 & 17. PIAR & Docente de Apoyo
export function PiarModule({ mode = 'piar', onBack }) {
  const [cases, setCases] = useState([]);
  const [selected, setSelected] = useState(null);
  const [segText, setSegText] = useState('');
  const [form, setForm] = useState({ estudiante_nombre: '', identificacion: '', grado: '7°', grupo: '01', nee: '', entorno: '', ajustes: '', recomendaciones: '' });

  const load = async () => setCases(await api('/api/piar'));
  useEffect(() => { load(); }, []);

  const addSeguimiento = async (e) => {
    e.preventDefault();
    if (!selected || !segText.trim()) return;
    const res = await api(`/api/piar/${selected.id}/seguimiento`, { method: 'POST', body: { detalle: segText } });
    setSegText('');
    setSelected({ ...selected, seguimientos: res.seguimientos });
    load();
  };

  const title = mode === 'docente-apoyo' ? 'Docente de Apoyo — Bitácora de Seguimientos' : 'PIAR (Docente de Apoyo)';
  const subtitle = mode === 'docente-apoyo'
    ? 'Vista dedicada de seguimiento pedagógico y remisiones (resuelve el duplicado del sitio original)'
    : 'Planes Individuales de Ajustes Razonables y atención a NEE';

  return (
    <ModuleLayout title={title} subtitle={subtitle} onBack={onBack}>
      {mode === 'piar' && (
        <div className="panel no-print">
          <h3 style={{ marginTop: 0 }}>Registrar Nuevo Caso PIAR</h3>
          <form onSubmit={async (e) => { e.preventDefault(); await api('/api/piar', { method: 'POST', body: form }); setForm({ estudiante_nombre: '', identificacion: '', grado: '7°', grupo: '01', nee: '', entorno: '', ajustes: '', recomendaciones: '' }); load(); }} className="form-grid">
            <div className="field"><label>Estudiante</label><input className="input" value={form.estudiante_nombre} onChange={(e) => setForm({ ...form, estudiante_nombre: e.target.value })} required /></div>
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
            <div className="field"><label>NEE / Diagnóstico</label><input className="input" value={form.nee} onChange={(e) => setForm({ ...form, nee: e.target.value })} required /></div>
            <div className="field"><label>Entorno Familiar</label><input className="input" value={form.entorno} onChange={(e) => setForm({ ...form, entorno: e.target.value })} /></div>
            <div className="field"><label>Ajustes Razonables</label><input className="input" value={form.ajustes} onChange={(e) => setForm({ ...form, ajustes: e.target.value })} /></div>
            <div className="field"><label>Recomendaciones</label><input className="input" value={form.recomendaciones} onChange={(e) => setForm({ ...form, recomendaciones: e.target.value })} /></div>
            <div className="field" style={{ justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary"><Plus size={16} /> Crear PIAR</button>
            </div>
          </form>
        </div>
      )}

      <div className="panel">
        <table className="data-table">
          <thead><tr><th>Estudiante</th><th>Año</th><th>Grado/Grupo</th><th>NEE</th><th>Docente de Apoyo</th><th>Seguimientos</th><th className="no-print">Acciones</th></tr></thead>
          <tbody>
            {cases.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.estudiante_nombre}</strong></td>
                <td>{c.anio_lectivo}</td>
                <td>{c.grado}-{c.grupo}</td>
                <td>{c.nee}</td>
                <td>{c.docente_apoyo}</td>
                <td><span className="badge badge-purple">{c.seguimientos.length} registros</span></td>
                <td className="no-print" style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-purple btn-sm" onClick={() => setSelected(c)}>
                    <MessageSquarePlus size={14} /> Ver / Seguimiento
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/piar/${c.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="panel-header">
              <h3 style={{ margin: 0 }}>PIAR — {selected.estudiante_nombre} ({selected.grado}-{selected.grupo})</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setSelected(null)}>Cerrar</button>
            </div>
            <p><strong>NEE:</strong> {selected.nee}</p>
            <p><strong>Entorno:</strong> {selected.entorno || 'Sin registrar'}</p>
            <p><strong>Ajustes Razonables:</strong> {selected.ajustes || 'Sin registrar'}</p>
            <p><strong>Recomendaciones:</strong> {selected.recomendaciones || 'Sin registrar'}</p>
            <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '14px 0' }} />
            <h4>Bitácora de Seguimiento Docente de Apoyo</h4>
            <form onSubmit={addSeguimiento} style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
              <input className="input" placeholder="Registrar nueva sesión o avance..." value={segText} onChange={(e) => setSegText(e.target.value)} required />
              <button type="submit" className="btn btn-primary">Agregar</button>
            </form>
            {selected.seguimientos.map((s, idx) => (
              <div key={idx} style={{ background: '#f8fafc', padding: 10, borderRadius: 8, marginBottom: 8 }}>
                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{s.fecha} · {s.docente}</div>
                <div>{s.detalle}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </ModuleLayout>
  );
}

// 21. Formatos Atención a Padres
export function FormatosAtencionModule({ onBack }) {
  const [rows, setRows] = useState([]);
  const [fecha, setFecha] = useState('');
  const [profesor, setProfesor] = useState('');
  const [form, setForm] = useState({ fecha: '2026-12-15', hora: '08:30', profesor: '', estudiante: '', acudiente: '', grado: '10°', motivo: '', acuerdos: '' });

  const load = async () => setRows(await api(`/api/attentions?fecha=${fecha}&profesor=${encodeURIComponent(profesor)}`));
  useEffect(() => { load(); }, [fecha]);

  return (
    <ModuleLayout
      title="Formatos de Atención a Padres"
      subtitle="Nombres normalizados y exportación directa de reporte"
      onBack={onBack}
      actions={
        <button className="btn btn-success btn-sm" onClick={() => exportToCsv('atencion_padres.csv', ['Fecha', 'Hora', 'Profesor', 'Estudiante', 'Acudiente', 'Grado', 'Motivo', 'Acuerdos'], rows.map((r) => [r.fecha, r.hora, r.profesor, r.estudiante, r.acudiente, r.grado, r.motivo, r.acuerdos]))}>
          <Download size={15} /> Descargar Reporte
        </button>
      }
    >
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Registrar Atención</h3>
        <form onSubmit={async (e) => { e.preventDefault(); await api('/api/attentions', { method: 'POST', body: form }); setForm({ ...form, estudiante: '', acudiente: '', motivo: '', acuerdos: '' }); load(); }} className="form-grid">
          <div className="field"><label>Fecha</label><input type="date" className="input" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} /></div>
          <div className="field"><label>Profesor</label><input className="input" value={form.profesor} onChange={(e) => setForm({ ...form, profesor: e.target.value })} placeholder="Nombre docente" required /></div>
          <div className="field"><label>Estudiante</label><input className="input" value={form.estudiante} onChange={(e) => setForm({ ...form, estudiante: e.target.value })} required /></div>
          <div className="field"><label>Acudiente</label><input className="input" value={form.acudiente} onChange={(e) => setForm({ ...form, acudiente: e.target.value })} required /></div>
          <div className="field">
            <label>Grado</label>
            <select className="select" value={form.grado} onChange={(e) => setForm({ ...form, grado: e.target.value })}>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="field"><label>Motivo</label><input className="input" value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} required /></div>
          <div className="field"><label>Acuerdos</label><input className="input" value={form.acuerdos} onChange={(e) => setForm({ ...form, acuerdos: e.target.value })} /></div>
          <div className="field" style={{ justifyContent: 'flex-end' }}><button type="submit" className="btn btn-primary"><Plus size={16} /> Guardar</button></div>
        </form>
      </div>

      <div className="panel">
        <div className="panel-header no-print">
          <div style={{ display: 'flex', gap: 8 }}>
            <input type="date" className="input" style={{ width: 170 }} value={fecha} onChange={(e) => setFecha(e.target.value)} />
            <input className="input" style={{ width: 220 }} placeholder="Filtrar por profesor" value={profesor} onChange={(e) => setProfesor(e.target.value)} />
            <button className="btn btn-primary btn-sm" onClick={load}>Filtrar</button>
          </div>
        </div>
        <table className="data-table">
          <thead><tr><th>Fecha</th><th>Profesor</th><th>Estudiante</th><th>Acudiente</th><th>Grado</th><th>Motivo</th><th>Acuerdos</th><th className="no-print"></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.fecha}</td>
                <td>{r.profesor}</td>
                <td><strong>{r.estudiante}</strong></td>
                <td>{r.acudiente}</td>
                <td>{r.grado}</td>
                <td>{r.motivo}</td>
                <td>{r.acuerdos}</td>
                <td className="no-print"><button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/attentions/${r.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

// 24. Autorizaciones Uso de Imágenes
export function UsoImagenesModule({ onBack }) {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ estudiante: '', documento_estudiante: '', grado: '11°', acudiente: '', documento_acudiente: '', autoriza: 'Sí', observaciones: '' });

  const load = async () => setRows(await api(`/api/image-auth?search=${encodeURIComponent(search)}`));
  useEffect(() => { load(); }, []);

  return (
    <ModuleLayout title="Autorizaciones Uso de Imágenes" subtitle="Consentimientos informados de acudientes para registro audiovisual institucional" onBack={onBack}>
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Diligenciar Autorización</h3>
        <form onSubmit={async (e) => { e.preventDefault(); await api('/api/image-auth', { method: 'POST', body: form }); setForm({ estudiante: '', documento_estudiante: '', grado: '11°', acudiente: '', documento_acudiente: '', autoriza: 'Sí', observaciones: '' }); load(); }} className="form-grid">
          <div className="field"><label>Estudiante</label><input className="input" value={form.estudiante} onChange={(e) => setForm({ ...form, estudiante: e.target.value })} required /></div>
          <div className="field"><label>Doc. Estudiante</label><input className="input" value={form.documento_estudiante} onChange={(e) => setForm({ ...form, documento_estudiante: e.target.value })} required /></div>
          <div className="field">
            <label>Grado</label>
            <select className="select" value={form.grado} onChange={(e) => setForm({ ...form, grado: e.target.value })}>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="field"><label>Acudiente</label><input className="input" value={form.acudiente} onChange={(e) => setForm({ ...form, acudiente: e.target.value })} required /></div>
          <div className="field"><label>Doc. Acudiente</label><input className="input" value={form.documento_acudiente} onChange={(e) => setForm({ ...form, documento_acudiente: e.target.value })} required /></div>
          <div className="field">
            <label>¿Autoriza?</label>
            <select className="select" value={form.autoriza} onChange={(e) => setForm({ ...form, autoriza: e.target.value })}>
              <option value="Sí">Sí</option>
              <option value="No">No</option>
            </select>
          </div>
          <div className="field" style={{ justifyContent: 'flex-end' }}><button type="submit" className="btn btn-primary"><Plus size={16} /> Registrar</button></div>
        </form>
      </div>

      <div className="panel">
        <div className="panel-header no-print">
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="input" style={{ width: 250 }} placeholder="Buscar estudiante o acudiente" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button className="btn btn-primary btn-sm" onClick={load}>Buscar</button>
          </div>
        </div>
        <table className="data-table">
          <thead><tr><th>Fecha</th><th>Estudiante</th><th>Doc. Est</th><th>Grado</th><th>Acudiente</th><th>Autoriza</th><th className="no-print"></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.fecha}</td>
                <td><strong>{r.estudiante}</strong></td>
                <td>{r.documento_estudiante}</td>
                <td>{r.grado}</td>
                <td>{r.acudiente}</td>
                <td><span className={`badge ${r.autoriza === 'Sí' ? 'badge-success' : 'badge-danger'}`}>{r.autoriza}</span></td>
                <td className="no-print"><button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/image-auth/${r.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}
