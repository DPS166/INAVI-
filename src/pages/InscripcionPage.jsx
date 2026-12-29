import React, { useState, useEffect } from 'react';
import { ArrowLeft, CheckCircle2, UserPlus, Search, Upload, FileCheck2, AlertCircle, Clock } from 'lucide-react';
import { api } from '../api';
import { SchoolCrest } from '../components/SchoolCrest';
import { GRADOS_NORMALIZADOS } from '../constants/modules';

const DOC_BADGE = {
  Aprobado: 'badge-success',
  Pendiente: 'badge-warning',
  Rechazado: 'badge-danger',
  'Sin subir': 'badge-info',
};

export function InscripcionPage({ config = {}, onBack }) {
  const [tab, setTab] = useState('nueva'); // 'nueva' | 'seguimiento'
  const [form, setForm] = useState({
    estudiante: '',
    tipo_documento: 'TI',
    documento: '',
    grado: '6°',
    anio_lectivo: '2026',
    acudiente: '',
    telefono: '',
    tiene_boletin: false,
    observaciones: '',
  });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [lookupDoc, setLookupDoc] = useState('');
  const [statusData, setStatusData] = useState(null);
  const [lookupErr, setLookupErr] = useState('');
  const [uploadingKey, setUploadingKey] = useState('');

  const [checklistCatalog, setChecklistCatalog] = useState([]);
  useEffect(() => {
    api('/api/public/enrollment/checklist').then(setChecklistCatalog).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api('/api/public/inscripcion', { method: 'POST', body: form });
      setResult(res);
      setLookupDoc(form.documento);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchStatus = async (docToSearch) => {
    const doc = String(docToSearch ?? lookupDoc).trim();
    if (!doc) return;
    setLookupErr('');
    try {
      const data = await api(`/api/public/enrollment/status/${encodeURIComponent(doc)}`);
      setStatusData(data);
    } catch (err) {
      setStatusData(null);
      setLookupErr(err.message);
    }
  };

  const handleFileUpload = async (docKey, file) => {
    if (!file || !statusData) return;
    setUploadingKey(docKey);
    try {
      const fd = new FormData();
      fd.append('documento', statusData.documento);
      fd.append('doc_key', docKey);
      fd.append('file', file);
      const res = await api('/api/public/enrollment/upload', { method: 'POST', body: fd });
      setStatusData((prev) => ({ ...prev, checklist: res.checklist, summary: res.summary }));
    } catch (err) {
      alert(err.message);
    } finally {
      setUploadingKey('');
    }
  };

  const stepIndex = !statusData
    ? 0
    : statusData.student?.estado === 'Activo' || statusData.seatRequest?.estado === 'Aprobado'
    ? 4
    : statusData.summary.allRequiredApproved
    ? 3
    : statusData.summary.uploadedRequired > 0
    ? 2
    : 1;

  return (
    <div className="page-shell">
      <div className="admin-topbar no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <SchoolCrest size={42} logoUrl={config.institution_logo_url} alt={config.institution_name || 'Logo Institucional'} />
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>Admisiones e Inscripción en Línea (SIMAT)</div>
            <div style={{ fontSize: '0.8rem', opacity: 0.9 }}>{config.institution_name || 'Instituto Académico Victoria – INAVI'} · Solicitud, Cargue y Validación de Documentos</div>
          </div>
        </div>
        <button className="btn btn-outline btn-sm" onClick={onBack}>
          <ArrowLeft size={16} />
          Volver al Inicio de Sesión
        </button>
      </div>

      <div className="container" style={{ maxWidth: 960 }}>
        <div className="tabs-bar no-print">
          <button className={`tab-btn ${tab === 'nueva' ? 'active' : ''}`} onClick={() => setTab('nueva')}>
            <UserPlus size={14} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
            1. Nueva Solicitud de Cupo
          </button>
          <button
            className={`tab-btn ${tab === 'seguimiento' ? 'active' : ''}`}
            onClick={() => {
              setTab('seguimiento');
              if (lookupDoc) fetchStatus(lookupDoc);
            }}
          >
            <FileCheck2 size={14} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
            2. Consultar Estado y Subir Documentos
          </button>
        </div>

        {tab === 'nueva' && (
          result ? (
            <div className="panel" style={{ textAlign: 'center', padding: 36 }}>
              <CheckCircle2 size={54} color="#16a34a" style={{ marginBottom: 12 }} />
              <h2 style={{ marginTop: 0, color: '#166534' }}>¡Solicitud de Matrícula Radicada!</h2>
              <p style={{ fontSize: '1rem' }}>
                Radicado: <strong>{result.radicado}</strong> · Documento: <strong>{form.tipo_documento} {form.documento}</strong>
              </p>
              <p style={{ color: '#475569', maxWidth: 600, margin: '0 auto 20px' }}>
                El siguiente paso es cargar la documentación oficial requerida por el Ministerio de Educación (SIMAT) para que Secretaría y Directivos validen tu expediente.
              </p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  className="btn btn-success"
                  onClick={() => {
                    setTab('seguimiento');
                    fetchStatus(form.documento);
                  }}
                >
                  <Upload size={16} /> Subir Documentos Ahora
                </button>
                <button className="btn btn-outline" onClick={onBack}>Volver al Login</button>
              </div>
            </div>
          ) : (
            <div className="panel">
              <div className="panel-header">
                <div>
                  <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <UserPlus size={20} color="#4361ee" /> Formulario de Solicitud de Matrícula
                  </h2>
                  <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.86rem' }}>
                    Trámite gratuito regulado bajo lineamientos MEN / SIMAT. Al finalizar podrás subir los documentos obligatorios.
                  </p>
                </div>
              </div>

              {error && <div style={{ background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 8, marginBottom: 14 }}>{error}</div>}

              <form onSubmit={handleSubmit} className="form-grid">
                <div className="field">
                  <label>Nombre Completo del Estudiante *</label>
                  <input className="input" value={form.estudiante} onChange={(e) => setForm({ ...form, estudiante: e.target.value })} placeholder="Nombres y Apellidos" required />
                </div>
                <div className="field">
                  <label>Tipo de Documento *</label>
                  <select className="select" value={form.tipo_documento} onChange={(e) => setForm({ ...form, tipo_documento: e.target.value })} required>
                    <option value="TI">TI — Tarjeta de Identidad</option>
                    <option value="RC">RC — Registro Civil</option>
                    <option value="CC">CC — Cédula de Ciudadanía</option>
                    <option value="PPT">PPT — Permiso por Protección Temporal</option>
                    <option value="CE">CE — Cédula de Extranjería</option>
                    <option value="NES">NES — Número Establecido por Secretaría</option>
                  </select>
                </div>
                <div className="field">
                  <label>Número de Documento *</label>
                  <input className="input" value={form.documento} onChange={(e) => setForm({ ...form, documento: e.target.value })} placeholder="Ej: 1098765432" required />
                </div>
                <div className="field">
                  <label>Grado al que Aspira *</label>
                  <select className="select" value={form.grado} onChange={(e) => setForm({ ...form, grado: e.target.value })}>
                    {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Año Lectivo</label>
                  <select className="select" value={form.anio_lectivo} onChange={(e) => setForm({ ...form, anio_lectivo: e.target.value })}>
                    <option value="2026">2026</option>
                    <option value="2027">2027</option>
                  </select>
                </div>
                <div className="field">
                  <label>Nombre del Acudiente *</label>
                  <input className="input" value={form.acudiente} onChange={(e) => setForm({ ...form, acudiente: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Teléfono / WhatsApp *</label>
                  <input className="input" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} required />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label>Institución de Procedencia / Observaciones</label>
                  <textarea className="textarea" rows={2} value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} placeholder="Ej: Traslado municipal, sede preferida, si requiere apoyo PIAR, etc." />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <button type="submit" className="btn btn-primary" disabled={loading}>
                    {loading ? 'Enviando...' : 'Radicar Solicitud de Matrícula'}
                  </button>
                </div>
              </form>

              {checklistCatalog.length > 0 && (
                <div style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
                  <h4 style={{ margin: '0 0 8px', color: '#334155' }}>Documentos que deberás tener en PDF o imagen (Requisitos SIMAT / MEN):</h4>
                  <ul style={{ margin: 0, paddingLeft: 20, fontSize: '0.84rem', color: '#475569', columns: 2, gap: 20 }}>
                    {checklistCatalog.map((c) => (
                      <li key={c.key} style={{ marginBottom: 4 }}>
                        <strong>{c.label}</strong> {c.obligatorio ? <span style={{ color: '#dc2626' }}>*</span> : '(opcional)'}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )
        )}

        {tab === 'seguimiento' && (
          <>
            <div className="panel">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  fetchStatus(lookupDoc);
                }}
                style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}
              >
                <div className="field" style={{ flex: '1 1 260px' }}>
                  <label>Documento del Estudiante / Aspirante</label>
                  <input className="input" value={lookupDoc} onChange={(e) => setLookupDoc(e.target.value)} placeholder="Ej: 1098765432" required />
                </div>
                <button type="submit" className="btn btn-primary">
                  <Search size={16} /> Consultar Expediente
                </button>
              </form>
              {lookupErr && <div style={{ marginTop: 12, background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 8 }}>{lookupErr}</div>}
            </div>

            {statusData && (
              <>
                <div className="panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
                    <div>
                      <h3 style={{ margin: 0 }}>{statusData.student ? `${statusData.student.nombre} ${statusData.student.apellido}` : statusData.seatRequest?.estudiante}</h3>
                      <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                        Doc. {statusData.documento} · Grado {statusData.student?.grado || statusData.seatRequest?.grado}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span className="badge badge-info">
                        Subidos: {statusData.summary.uploadedRequired}/{statusData.summary.totalRequired}
                      </span>
                      <span className={`badge ${statusData.summary.allRequiredApproved ? 'badge-success' : 'badge-warning'}`}>
                        Validados: {statusData.summary.approvedRequired}/{statusData.summary.totalRequired}
                      </span>
                    </div>
                  </div>

                  {/* Stepper de Progreso */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                    {[
                      { n: 1, t: '1. Solicitud Radicada' },
                      { n: 2, t: '2. Subir Documentos' },
                      { n: 3, t: '3. Validación Directivo' },
                      { n: 4, t: '4. Matriculado Oficial' },
                    ].map((s) => (
                      <div
                        key={s.n}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 8,
                          textAlign: 'center',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          background: stepIndex >= s.n ? '#dcfce7' : '#f1f5f9',
                          color: stepIndex >= s.n ? '#166534' : '#64748b',
                          border: stepIndex === s.n ? '2px solid #16a34a' : '1px solid #e2e8f0',
                        }}
                      >
                        {s.t}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="panel">
                  <h3 style={{ marginTop: 0 }}>Lista de Documentos de Matrícula (MEN / SIMAT)</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr><th>Documento Requerido</th><th>Categoría</th><th>Archivo Cargado</th><th>Estado</th><th>Observación</th><th>Acción</th></tr>
                      </thead>
                      <tbody>
                        {statusData.checklist.map((item) => (
                          <tr key={item.key}>
                            <td>
                              <strong>{item.label}</strong> {item.obligatorio && <span style={{ color: '#dc2626' }}>*</span>}
                              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.hint}</div>
                            </td>
                            <td>{item.category}</td>
                            <td>{item.uploaded ? item.uploaded.original_name : '—'}</td>
                            <td>
                              <span className={`badge ${DOC_BADGE[item.estado] || 'badge-info'}`}>
                                {item.estado === 'Aprobado' && <CheckCircle2 size={12} />}
                                {item.estado === 'Pendiente' && <Clock size={12} />}
                                {item.estado === 'Rechazado' && <AlertCircle size={12} />}
                                {item.estado}
                              </span>
                            </td>
                            <td style={{ fontSize: '0.8rem', color: item.estado === 'Rechazado' ? '#991b1b' : '#475569' }}>
                              {item.uploaded?.observacion || '—'}
                            </td>
                            <td>
                              <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
                                <Upload size={13} /> {uploadingKey === item.key ? 'Subiendo...' : item.uploaded ? 'Reemplazar' : 'Subir'}
                                <input
                                  type="file"
                                  accept=".pdf,.jpg,.jpeg,.png"
                                  style={{ display: 'none' }}
                                  onChange={(e) => handleFileUpload(item.key, e.target.files?.[0])}
                                />
                              </label>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
