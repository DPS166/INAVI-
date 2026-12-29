import React, { useState, useEffect } from 'react';
import { Upload, Download, Trash2, Plus, Eye, FileText, Users, Printer } from 'lucide-react';
import { api, downloadDocx } from '../api';
import { ModuleLayout } from '../components/ModuleLayout';
import { OfficialLetterhead, OfficialFooter, SignatureSelector, SignatureBlocks, useOfficialTemplate } from '../components/OfficialDocument';
import { GRADOS_NORMALIZADOS } from '../constants/modules';

// 5. Subir Documentos
export function SubirDocumentosModule({ onBack }) {
  const [tab, setTab] = useState('subir');
  const [docs, setDocs] = useState([]);
  const [config, setConfig] = useState({ types: [], extensions: [], periods: [] });
  const [subjects, setSubjects] = useState([]);
  const [missing, setMissing] = useState([]);
  const [file, setFile] = useState(null);
  const [form, setForm] = useState({ tipo_documento: 'Plan de Área', periodo: 'Periodo 1 - 2026', subject_id: '', descripcion: '' });
  const [newType, setNewType] = useState({ nombre: '', descripcion: '', obligatorio: false });

  const load = async () => {
    const [d, cfg, sub, m] = await Promise.all([
      api('/api/documents'),
      api('/api/documents/config'),
      api('/api/subjects'),
      api('/api/documents/missing-teachers'),
    ]);
    setDocs(d);
    setConfig(cfg);
    setSubjects(sub);
    setMissing(m);
  };
  useEffect(() => { load(); }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    if (file) fd.append('file', file);
    else fd.append('mock_filename', `${form.tipo_documento.replace(/\s+/g, '_')}.pdf`);
    fd.append('tipo_documento', form.tipo_documento);
    fd.append('periodo', form.periodo);
    if (form.subject_id) fd.append('subject_id', form.subject_id);
    fd.append('descripcion', form.descripcion);
    await api('/api/documents', { method: 'POST', body: fd });
    setFile(null);
    setForm({ ...form, descripcion: '' });
    load();
  };

  return (
    <ModuleLayout title="Subir Documentos Institucionales" subtitle="Almacenamiento local real de archivos, tipos documentales y control de entregas" onBack={onBack}>
      <div className="tabs-bar no-print">
        <button className={`tab-btn ${tab === 'subir' ? 'active' : ''}`} onClick={() => setTab('subir')}>Subir y Consultar</button>
        <button className={`tab-btn ${tab === 'tipos' ? 'active' : ''}`} onClick={() => setTab('tipos')}>Gestionar Tipos y Períodos</button>
        <button className={`tab-btn ${tab === 'docentes' ? 'active' : ''}`} onClick={() => setTab('docentes')}>Docentes Faltantes</button>
      </div>

      {tab === 'subir' && (
        <>
          <div className="panel no-print">
            <h3 style={{ marginTop: 0 }}>Cargar Nuevo Documento</h3>
            <form onSubmit={handleUpload} className="form-grid" style={{ alignItems: 'end' }}>
              <div className="field">
                <label>Tipo de Documento</label>
                <select className="select" value={form.tipo_documento} onChange={(e) => setForm({ ...form, tipo_documento: e.target.value })}>
                  {config.types.map((t) => <option key={t.id} value={t.nombre}>{t.nombre}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Período</label>
                <select className="select" value={form.periodo} onChange={(e) => setForm({ ...form, periodo: e.target.value })}>
                  {config.periods.map((p) => <option key={p.id} value={p.nombre}>{p.nombre}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Asignatura (Opcional)</label>
                <select className="select" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
                  <option value="">General Institucional</option>
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Archivo</label>
                <input type="file" className="input" onChange={(e) => setFile(e.target.files?.[0] || null)} />
              </div>
              <div className="field">
                <label>Descripción</label>
                <input className="input" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} placeholder="Detalle del soporte" />
              </div>
              <button type="submit" className="btn btn-primary"><Upload size={16} /> Subir Archivo</button>
            </form>
          </div>

          <div className="panel">
            <table className="data-table">
              <thead><tr><th>Archivo</th><th>Tamaño</th><th>Almacenamiento</th><th>Fecha</th><th>Tipo</th><th>Período</th><th>Subido por</th><th className="no-print">Acción</th></tr></thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id}>
                    <td><strong>{d.original_name}</strong></td>
                    <td>{Math.max(1, Math.round(d.size_bytes / 1024))} KB</td>
                    <td><span className="badge badge-info">{d.storage_type}</span></td>
                    <td>{d.created_at.slice(0, 10)}</td>
                    <td>{d.tipo_documento}</td>
                    <td>{d.periodo}</td>
                    <td>{d.uploaded_by}</td>
                    <td className="no-print" style={{ display: 'flex', gap: 6 }}>
                      <a className="btn btn-success btn-sm" href={`/api/documents/${d.id}/download`}><Download size={14} /></a>
                      <button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/documents/${d.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'tipos' && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Tipos de Documentos</h3>
          <form onSubmit={async (e) => { e.preventDefault(); await api('/api/documents/types', { method: 'POST', body: newType }); setNewType({ nombre: '', descripcion: '', obligatorio: false }); load(); }} className="form-grid" style={{ marginBottom: 16 }}>
            <input className="input" placeholder="Nombre del tipo" value={newType.nombre} onChange={(e) => setNewType({ ...newType, nombre: e.target.value })} required />
            <input className="input" placeholder="Descripción" value={newType.descripcion} onChange={(e) => setNewType({ ...newType, descripcion: e.target.value })} />
            <button type="submit" className="btn btn-primary"><Plus size={16} /> Agregar Tipo</button>
          </form>
          <table className="data-table">
            <thead><tr><th>Tipo</th><th>Descripción</th><th>Extensiones Permitidas</th><th></th></tr></thead>
            <tbody>
              {config.types.map((t) => (
                <tr key={t.id}>
                  <td><strong>{t.nombre}</strong></td>
                  <td>{t.descripcion}</td>
                  <td>{config.extensions.map((x) => `.${x.extension}`).join(', ')}</td>
                  <td><button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/documents/types/${t.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'docentes' && (
        <div className="panel">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}><Users size={18} /> Control de Entregas por Docente</h3>
          <table className="data-table">
            <thead><tr><th>Cédula</th><th>Docente</th><th>Cargo</th><th>Sede</th><th>Docs Subidos</th><th>Estado</th></tr></thead>
            <tbody>
              {missing.map((m) => (
                <tr key={m.id}>
                  <td>{m.username}</td>
                  <td><strong>{m.display_name}</strong></td>
                  <td>{m.cargo}</td>
                  <td>{m.sede}</td>
                  <td>{m.docs_subidos}</td>
                  <td><span className={`badge ${m.docs_subidos > 0 ? 'badge-success' : 'badge-warning'}`}>{m.docs_subidos > 0 ? 'Al día' : 'Pendiente'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ModuleLayout>
  );
}

// 8. AAE (Acuerdo de Aula)
export function AaeModule({ onBack }) {
  const [rows, setRows] = useState([]);
  const [year, setYear] = useState('');
  const [cedula, setCedula] = useState('');
  const [form, setForm] = useState({ asignatura: 'Matemáticas', grado: '11°', periodo: '1', observaciones: '', acuerdos_texto: '' });
  const [preview, setPreview] = useState(null);
  const { template, signatories, selectedSigIds, toggleSig } = useOfficialTemplate(['CURRENT', 'COORDINADOR']);

  const load = async () => {
    const q = new URLSearchParams({ year, cedula }).toString();
    setRows(await api(`/api/aae?${q}`));
  };
  useEffect(() => { load(); }, [year]);

  return (
    <ModuleLayout title="AAE — Acuerdo de Aula" subtitle="Registro, firma digital y consulta de acuerdos pedagógicos" onBack={onBack}>
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Nuevo Acuerdo de Aula</h3>
        <form onSubmit={async (e) => { e.preventDefault(); await api('/api/aae', { method: 'POST', body: form }); setForm({ ...form, observaciones: '', acuerdos_texto: '' }); load(); }} className="form-grid" style={{ alignItems: 'end' }}>
          <div className="field"><label>Asignatura</label><input className="input" value={form.asignatura} onChange={(e) => setForm({ ...form, asignatura: e.target.value })} required /></div>
          <div className="field">
            <label>Grado</label>
            <select className="select" value={form.grado} onChange={(e) => setForm({ ...form, grado: e.target.value })}>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Periodo</label>
            <select className="select" value={form.periodo} onChange={(e) => setForm({ ...form, periodo: e.target.value })}>
              <option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option>
            </select>
          </div>
          <div className="field"><label>Acuerdos Establecidos</label><input className="input" value={form.acuerdos_texto} onChange={(e) => setForm({ ...form, acuerdos_texto: e.target.value })} required /></div>
          <div className="field"><label>Observaciones</label><input className="input" value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary"><Plus size={16} /> Registrar AAE</button>
        </form>
      </div>

      <div className="panel">
        <div className="panel-header no-print">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select className="select" style={{ width: 130 }} value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="">Todos los años</option>
              <option value="2026">2026</option>
              <option value="2025">2025</option>
            </select>
            <input className="input" style={{ width: 220 }} placeholder="Buscar por cédula o profesor" value={cedula} onChange={(e) => setCedula(e.target.value)} />
            <button className="btn btn-primary btn-sm" onClick={load}>Buscar</button>
          </div>
        </div>
        <table className="data-table">
          <thead><tr><th>Fecha</th><th>Cédula</th><th>Profesor</th><th>Asignatura</th><th>Grado</th><th>Periodo</th><th>Estado</th><th className="no-print">Acciones</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.fecha}</td>
                <td>{r.cedula}</td>
                <td><strong>{r.profesor}</strong></td>
                <td>{r.asignatura}</td>
                <td>{r.grado}</td>
                <td>{r.periodo}</td>
                <td><span className="badge badge-success">Firmado {r.fecha_firma}</span></td>
                <td className="no-print" style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => setPreview(r)}><Eye size={14} /> PDF</button>
                  <button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/aae/${r.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {preview && (
        <div className="modal-backdrop">
          <div className="modal-card printable-modal official-print-sheet" style={{ maxWidth: 820, display: 'flex', flexDirection: 'column' }}>
            <div className="panel-header no-print">
              <h3 style={{ margin: 0 }}>Acuerdo de Aula — {preview.asignatura} ({preview.grado})</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    downloadDocx({
                      filename: `AAE_${preview.asignatura}_${preview.grado}.docx`,
                      title: 'ACUERDO DE AULA ESCOLAR (AAE)',
                      subtitle: `${preview.asignatura} · Grado ${preview.grado} · Periodo ${preview.periodo}`,
                      meta: [
                        { label: 'Docente', value: preview.profesor },
                        { label: 'Cédula', value: preview.cedula },
                        { label: 'Fecha', value: preview.fecha },
                        { label: 'Estado', value: `Firmado ${preview.fecha_firma || preview.fecha}` },
                      ],
                      paragraphs: [
                        { heading: 'Acuerdos Establecidos', text: preview.acuerdos_texto },
                        { heading: 'Observaciones', text: preview.observaciones || 'Ninguna.' },
                      ],
                      signatureIds: selectedSigIds,
                    })
                  }
                >
                  <FileText size={14} /> Word (.docx)
                </button>
                <button className="btn btn-purple btn-sm" onClick={() => window.print()}><Printer size={14} /> Imprimir PDF</button>
                <button className="btn btn-outline btn-sm" onClick={() => setPreview(null)}>Cerrar</button>
              </div>
            </div>
            <SignatureSelector signatories={signatories} selectedIds={selectedSigIds} onToggle={toggleSig} />
            <OfficialLetterhead template={template} />
            <div className="official-print-body">
              <h3 style={{ textAlign: 'center', color: '#1e3a8a', margin: '0 0 12px' }}>ACUERDO DE AULA ESCOLAR (AAE)</h3>
              <p><strong>Docente:</strong> {preview.profesor} (CC {preview.cedula}) · <strong>Fecha:</strong> {preview.fecha} · <strong>Grado:</strong> {preview.grado} · <strong>Periodo:</strong> {preview.periodo}</p>
              <p><strong>Asignatura:</strong> {preview.asignatura}</p>
              <p><strong>Acuerdos:</strong> {preview.acuerdos_texto}</p>
              <p><strong>Observaciones:</strong> {preview.observaciones || 'Ninguna.'}</p>
            </div>
            <SignatureBlocks signatories={signatories} selectedIds={selectedSigIds} />
            <OfficialFooter template={template} />
          </div>
        </div>
      )}
    </ModuleLayout>
  );
}

// Unified Actas Module for: 10. Actas Titularidad, 11. Reunión de Área, 12. Reuniones Varias, 13. Actas Reunión de Padres, 22. Comisiones de Evaluación
const ACTA_META = {
  titularidad: { title: 'Actas de Titularidad', labelTipo: 'Dirección de Grupo', hasGrado: true },
  reu_area: { title: 'Actas Reunión de Área', labelTipo: 'Área Académica', hasGrado: false },
  reu_varias: { title: 'Actas de Reuniones Varias', labelTipo: 'Tipo de Acta (Gestión / Logística / Foro)', hasGrado: false },
  reu_padres: { title: 'Actas Reunión de Padres', labelTipo: 'Tema de Reunión', hasGrado: true },
  comision_eva: { title: 'Actas Comisiones de Evaluación', labelTipo: 'Comisión de Evaluación y Promoción', hasGrado: true },
};

export function ActasModule({ categoria, onBack }) {
  const meta = ACTA_META[categoria] || ACTA_META.titularidad;
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [fecha, setFecha] = useState('');
  const [modalActa, setModalActa] = useState(null);
  const { template, signatories, selectedSigIds, toggleSig } = useOfficialTemplate(
    categoria === 'comision_eva' ? ['RECTOR', 'COORDINADOR', 'CURRENT'] : ['CURRENT', 'COORDINADOR']
  );
  const [form, setForm] = useState({
    numero_acta: '',
    fecha: '2026-12-15',
    titulo_area_tipo: '',
    grado: '11°',
    periodo: '1',
    objetivo: '',
    desarrollo: '',
    compromisos: '',
    asistentes: '',
  });

  const load = async () => {
    const q = new URLSearchParams({ search, fecha }).toString();
    setRows(await api(`/api/actas/${categoria}?${q}`));
  };
  useEffect(() => { load(); }, [categoria, fecha]);

  const create = async (e) => {
    e.preventDefault();
    await api(`/api/actas/${categoria}`, { method: 'POST', body: form });
    setForm({ numero_acta: '', fecha: '2026-12-15', titulo_area_tipo: '', grado: '11°', periodo: '1', objetivo: '', desarrollo: '', compromisos: '', asistentes: '' });
    load();
  };

  return (
    <ModuleLayout title={meta.title} subtitle="Registro estructurado de actas institucionales con generación de PDF imprimible" onBack={onBack}>
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Crear Nueva Acta</h3>
        <form onSubmit={create} className="form-grid">
          <div className="field"><label>Número de Acta</label><input className="input" value={form.numero_acta} onChange={(e) => setForm({ ...form, numero_acta: e.target.value })} placeholder="Ej: ACT-001 (o automático)" /></div>
          <div className="field"><label>Fecha</label><input type="date" className="input" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} required /></div>
          <div className="field"><label>{meta.labelTipo}</label><input className="input" value={form.titulo_area_tipo} onChange={(e) => setForm({ ...form, titulo_area_tipo: e.target.value })} required /></div>
          {meta.hasGrado && (
            <div className="field">
              <label>Grado</label>
              <select className="select" value={form.grado} onChange={(e) => setForm({ ...form, grado: e.target.value })}>
                {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
          )}
          <div className="field"><label>Objetivo</label><input className="input" value={form.objetivo} onChange={(e) => setForm({ ...form, objetivo: e.target.value })} required /></div>
          <div className="field"><label>Asistentes</label><input className="input" value={form.asistentes} onChange={(e) => setForm({ ...form, asistentes: e.target.value })} /></div>
          <div className="field" style={{ gridColumn: '1 / -1' }}><label>Desarrollo / Orden del Día</label><textarea className="textarea" rows={2} value={form.desarrollo} onChange={(e) => setForm({ ...form, desarrollo: e.target.value })} /></div>
          <div className="field" style={{ gridColumn: '1 / -1' }}><label>Compromisos</label><textarea className="textarea" rows={2} value={form.compromisos} onChange={(e) => setForm({ ...form, compromisos: e.target.value })} /></div>
          <div><button type="submit" className="btn btn-primary"><Plus size={16} /> Guardar Acta</button></div>
        </form>
      </div>

      <div className="panel">
        <div className="panel-header no-print">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input className="input" style={{ width: 240 }} placeholder="Buscar por acta, área o elaboró" value={search} onChange={(e) => setSearch(e.target.value)} />
            <input type="date" className="input" style={{ width: 170 }} value={fecha} onChange={(e) => setFecha(e.target.value)} />
            <button className="btn btn-primary btn-sm" onClick={load}>Filtrar</button>
          </div>
        </div>
        <table className="data-table">
          <thead><tr><th>Fecha</th><th>Acta No.</th><th>{meta.labelTipo}</th>{meta.hasGrado && <th>Grado</th>}<th>Elaboró</th><th>Objetivo</th><th>Estado</th><th className="no-print">Acciones</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.fecha}</td>
                <td><strong>{r.numero_acta}</strong></td>
                <td>{r.titulo_area_tipo}</td>
                {meta.hasGrado && <td>{r.grado}</td>}
                <td>{r.elaboro}</td>
                <td>{r.objetivo}</td>
                <td><span className="badge badge-success">Firmada</span></td>
                <td className="no-print" style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => setModalActa(r)}><FileText size={14} /> Ver / PDF</button>
                  <button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/actas/${categoria}/${r.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalActa && (
        <div className="modal-backdrop">
          <div className="modal-card printable-modal official-print-sheet" style={{ maxWidth: 840, display: 'flex', flexDirection: 'column' }}>
            <div className="panel-header no-print">
              <h3 style={{ margin: 0 }}>Acta {modalActa.numero_acta} — {modalActa.titulo_area_tipo}</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    downloadDocx({
                      filename: `Acta_${modalActa.numero_acta}.docx`,
                      title: `${meta.title.toUpperCase()} — No. ${modalActa.numero_acta}`,
                      subtitle: modalActa.titulo_area_tipo,
                      meta: [
                        { label: 'Fecha', value: modalActa.fecha },
                        { label: 'Elaboró', value: modalActa.elaboro },
                        { label: 'Grado', value: modalActa.grado || 'Institucional' },
                        { label: 'Periodo', value: modalActa.periodo || '1' },
                      ],
                      paragraphs: [
                        { heading: 'Objetivo', text: modalActa.objetivo },
                        { heading: 'Asistentes', text: modalActa.asistentes || 'Ver lista de asistencia anexa.' },
                        { heading: 'Desarrollo / Orden del Día', text: modalActa.desarrollo },
                        { heading: 'Compromisos', text: modalActa.compromisos },
                      ],
                      signatureIds: selectedSigIds,
                    })
                  }
                >
                  <FileText size={14} /> Descargar Word (.docx)
                </button>
                <button className="btn btn-purple btn-sm" onClick={() => window.print()}><Printer size={14} /> Imprimir PDF</button>
                <button className="btn btn-outline btn-sm" onClick={() => setModalActa(null)}>Cerrar</button>
              </div>
            </div>
            <SignatureSelector signatories={signatories} selectedIds={selectedSigIds} onToggle={toggleSig} />
            <OfficialLetterhead template={template} />
            <div className="official-print-body">
              <div style={{ textAlign: 'center', marginBottom: 14 }}>
                <div style={{ fontWeight: 800, fontSize: '1.02rem', color: '#1e3a8a' }}>{meta.title.toUpperCase()} — No. {modalActa.numero_acta}</div>
                <div style={{ fontSize: '0.86rem', color: '#475569' }}>{modalActa.titulo_area_tipo}</div>
              </div>
              <p><strong>Fecha:</strong> {modalActa.fecha} · <strong>Elaboró:</strong> {modalActa.elaboro} {modalActa.grado ? `· Grado: ${modalActa.grado}` : ''}</p>
              <p><strong>Objetivo:</strong> {modalActa.objetivo}</p>
              <p><strong>Asistentes:</strong> {modalActa.asistentes}</p>
              <p><strong>Desarrollo:</strong> {modalActa.desarrollo}</p>
              <p><strong>Compromisos:</strong> {modalActa.compromisos}</p>
            </div>
            <SignatureBlocks signatories={signatories} selectedIds={selectedSigIds} />
            <OfficialFooter template={template} />
          </div>
        </div>
      )}
    </ModuleLayout>
  );
}
