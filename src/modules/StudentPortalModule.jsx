import React, { useState, useEffect } from 'react';
import {
  GraduationCap, ClipboardCheck, FileCheck2, Sparkles, Vote, Camera,
  MessageSquare, KeyRound, Printer, AlertTriangle, CheckCircle2, Plus, Upload, FolderUp
} from 'lucide-react';
import { api } from '../api';
import { SchoolCrest } from '../components/SchoolCrest';

export function StudentPortalModule({ user, config = {}, onUserUpdate }) {
  const [tab, setTab] = useState('boletin');
  const [portalData, setPortalData] = useState(null);
  const [icfes, setIcfes] = useState({ exams: [], questions: [], results: [] });
  const [elections, setElections] = useState([]);
  const [scholar, setScholar] = useState({ messages: [], events: [] });
  const [justForm, setJustForm] = useState({ fecha_inicio: '2026-12-16', fecha_fin: '2026-12-16', dias: 1, motivo: '' });
  const [imgAuthForm, setImgAuthForm] = useState({ acudiente: '', documento_acudiente: '', autoriza: 'Sí', observaciones: '' });
  const [activeExam, setActiveExam] = useState(null);
  const [answers, setAnswers] = useState({});
  const [newPwd, setNewPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');
  const [showPwdBanner, setShowPwdBanner] = useState(true);
  const [enrollDocs, setEnrollDocs] = useState({ checklist: [], summary: null });
  const [uploadingKey, setUploadingKey] = useState('');

  const loadAll = async () => {
    const [sp, ic, el, sc, ed] = await Promise.all([
      api('/api/student-portal/me'),
      api('/api/icfes'),
      api('/api/elections'),
      api('/api/scholar/overview'),
      api(`/api/enrollment/documents/${encodeURIComponent(user.username)}`),
    ]);
    setPortalData(sp);
    setIcfes(ic);
    setElections(el);
    setScholar(sc);
    setEnrollDocs(ed);
  };
  useEffect(() => { loadAll(); }, []);

  const uploadEnrollDoc = async (docKey, file) => {
    if (!file) return;
    setUploadingKey(docKey);
    try {
      const fd = new FormData();
      fd.append('documento', user.username);
      fd.append('doc_key', docKey);
      fd.append('file', file);
      const res = await api('/api/public/enrollment/upload', { method: 'POST', body: fd });
      setEnrollDocs({ checklist: res.checklist, summary: res.summary });
    } catch (err) {
      alert(err.message);
    } finally {
      setUploadingKey('');
    }
  };

  const submitJust = async (e) => {
    e.preventDefault();
    await api('/api/justifications', {
      method: 'POST',
      body: {
        ...justForm,
        curso: portalData?.student ? `${portalData.student.grado} - ${portalData.student.grupo}` : '11° - 01',
      },
    });
    setJustForm({ ...justForm, motivo: '' });
    loadAll();
  };

  const castVote = async (electionId, candidateId) => {
    try {
      await api(`/api/elections/${electionId}/vote`, { method: 'POST', body: { candidate_id: candidateId } });
      alert('¡Voto registrado exitosamente!');
      loadAll();
    } catch (err) {
      alert(err.message);
    }
  };

  const submitExam = async () => {
    const res = await api(`/api/icfes/exams/${activeExam.id}/submit`, { method: 'POST', body: { answers } });
    alert(`Simulacro finalizado: ${res.puntaje} / ${res.total} aciertos.`);
    setActiveExam(null);
    setAnswers({});
    loadAll();
  };

  const changePwd = async (e) => {
    e.preventDefault();
    const res = await api('/api/profile/account', { method: 'PUT', body: { password: newPwd } });
    onUserUpdate(res.user);
    setNewPwd('');
    setShowPwdBanner(false);
    setPwdMsg('Contraseña actualizada correctamente.');
  };

  const student = portalData?.student;
  const grades = portalData?.grades || [];
  const avg = grades.length ? (grades.reduce((a, g) => a + Number(g.nota_final || 0), 0) / grades.length).toFixed(2) : '0.00';

  const tabs = [
    { id: 'boletin', label: 'Mi Boletín y Notas', icon: GraduationCap },
    { id: 'documentos', label: 'Documentos Matrícula', icon: FolderUp },
    { id: 'observador', label: 'Mi Observador', icon: ClipboardCheck },
    { id: 'justificaciones', label: 'Justificar Inasistencia', icon: FileCheck2 },
    { id: 'simulacros', label: 'Misión Excelencia (ICFES)', icon: Sparkles },
    { id: 'elecciones', label: 'Votación Electoral', icon: Vote },
    { id: 'imagen', label: 'Autorización Imagen', icon: Camera },
    { id: 'mensajes', label: 'Mensajes y Calendario', icon: MessageSquare },
    { id: 'clave', label: 'Cambiar Contraseña', icon: KeyRound },
  ];

  return (
    <div className="container">
      {showPwdBanner && (
        <div className="panel no-print" style={{ background: '#fef3c7', borderColor: '#f59e0b', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#92400e', fontSize: '0.88rem' }}>
            <AlertTriangle size={18} />
            <span><strong>Recomendación de seguridad:</strong> Si aún usas tu número de documento como contraseña, cámbiala por una clave personal.</span>
          </div>
          <button className="btn btn-warning btn-sm" onClick={() => setTab('clave')}>Cambiar Clave</button>
        </div>
      )}

      <div className="panel" style={{ background: 'linear-gradient(135deg, #4361ee 0%, #3f37c9 100%)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <SchoolCrest size={68} logoUrl={config.institution_logo_url} alt={config.institution_name || 'Logo Institucional'} />
          <div>
            <h2 style={{ margin: 0 }}>{user.display_name}</h2>
            <div style={{ opacity: 0.9, fontSize: '0.9rem' }}>
              Portal Estudiantil y Acudientes · Doc. {user.username} {student ? `· Grado ${student.grado}-${student.grupo} (${student.sede})` : ''}
            </div>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.8rem', opacity: 0.85 }}>Promedio Acumulado</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 700 }}>{avg}</div>
        </div>
      </div>

      <div className="tabs-bar no-print">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} className={`tab-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'boletin' && (
        <div className="panel">
          <div className="panel-header">
            <h3 style={{ margin: 0 }}>Boletín de Calificaciones 2026</h3>
            <button className="btn btn-outline btn-sm no-print" onClick={() => window.print()}><Printer size={14} /> Imprimir Boletín</button>
          </div>
          <table className="data-table">
            <thead><tr><th>Periodo</th><th>Asignatura</th><th>Cognitivo (70%)</th><th>Actitudinal (30%)</th><th>Nota Final</th><th>Desempeño</th><th>Fallas (FJ/FI)</th></tr></thead>
            <tbody>
              {grades.map((g) => (
                <tr key={g.id}>
                  <td>P{g.periodo}</td>
                  <td><strong>{g.asignatura}</strong></td>
                  <td>{g.cognitivo}</td>
                  <td>{g.actitudinal}</td>
                  <td><strong>{g.nota_final}</strong></td>
                  <td><span className={`badge ${g.desempeno === 'Superior' || g.desempeno === 'Alto' ? 'badge-success' : g.desempeno === 'Básico' ? 'badge-warning' : 'badge-danger'}`}>{g.desempeno}</span></td>
                  <td>{g.fj} / {g.fi}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'documentos' && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 style={{ margin: 0 }}>Mis Documentos de Matrícula (MEN / SIMAT)</h3>
              <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                Obligatorios subidos: {enrollDocs.summary?.uploadedRequired ?? 0}/{enrollDocs.summary?.totalRequired ?? 7} · Aprobados por Secretaría/Directivo: {enrollDocs.summary?.approvedRequired ?? 0}/{enrollDocs.summary?.totalRequired ?? 7}
              </div>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Documento</th><th>Archivo</th><th>Estado</th><th>Observación</th><th>Subir / Actualizar</th></tr></thead>
              <tbody>
                {(enrollDocs.checklist || []).map((item) => (
                  <tr key={item.key}>
                    <td>
                      <strong>{item.label}</strong> {item.obligatorio && <span style={{ color: '#dc2626' }}>*</span>}
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.hint}</div>
                    </td>
                    <td>{item.uploaded ? item.uploaded.original_name : '—'}</td>
                    <td><span className={`badge ${item.estado === 'Aprobado' ? 'badge-success' : item.estado === 'Rechazado' ? 'badge-danger' : item.estado === 'Pendiente' ? 'badge-warning' : 'badge-info'}`}>{item.estado}</span></td>
                    <td style={{ fontSize: '0.8rem' }}>{item.uploaded?.observacion || '—'}</td>
                    <td>
                      <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
                        <Upload size={13} /> {uploadingKey === item.key ? 'Subiendo...' : item.uploaded ? 'Reemplazar' : 'Subir'}
                        <input type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ display: 'none' }} onChange={(e) => uploadEnrollDoc(item.key, e.target.files?.[0])} />
                      </label>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'observador' && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Mi Observador Virtual</h3>
          {(portalData?.observador || []).length === 0 ? <p style={{ color: '#64748b' }}>Sin anotaciones registradas.</p> : (
            <table className="data-table">
              <thead><tr><th>Fecha</th><th>Tipo</th><th>Descripción</th><th>Compromisos</th><th>Docente</th></tr></thead>
              <tbody>
                {portalData.observador.map((o) => (
                  <tr key={o.id}>
                    <td>{o.fecha}</td>
                    <td><span className={`badge ${o.tipo === 'Positivo' ? 'badge-success' : 'badge-info'}`}>{o.tipo}</span></td>
                    <td>{o.descripcion}</td>
                    <td>{o.compromisos}</td>
                    <td>{o.autor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'justificaciones' && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Enviar Justificación de Inasistencia</h3>
          <form onSubmit={submitJust} className="form-grid" style={{ marginBottom: 18, alignItems: 'end' }}>
            <div className="field"><label>Fecha Inicio</label><input type="date" className="input" value={justForm.fecha_inicio} onChange={(e) => setJustForm({ ...justForm, fecha_inicio: e.target.value })} required /></div>
            <div className="field"><label>Fecha Fin</label><input type="date" className="input" value={justForm.fecha_fin} onChange={(e) => setJustForm({ ...justForm, fecha_fin: e.target.value })} required /></div>
            <div className="field"><label>Días</label><input type="number" min="1" className="input" value={justForm.dias} onChange={(e) => setJustForm({ ...justForm, dias: e.target.value })} /></div>
            <div className="field"><label>Motivo / Excusa</label><input className="input" value={justForm.motivo} onChange={(e) => setJustForm({ ...justForm, motivo: e.target.value })} required /></div>
            <button type="submit" className="btn btn-primary"><Plus size={15} /> Radicar Excusa</button>
          </form>
          <table className="data-table">
            <thead><tr><th>Desde</th><th>Hasta</th><th>Días</th><th>Motivo</th><th>Estado</th></tr></thead>
            <tbody>
              {(portalData?.justifications || []).map((j) => (
                <tr key={j.id}><td>{j.fecha_inicio}</td><td>{j.fecha_fin}</td><td>{j.dias}</td><td>{j.motivo}</td><td><span className={`badge ${j.estado === 'Autorizada' ? 'badge-success' : 'badge-warning'}`}>{j.estado}</span></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'simulacros' && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Simulacros Tipo ICFES — Misión Excelencia</h3>
          {icfes.exams.map((ex) => (
            <div key={ex.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, border: '1px solid #e2e8f0', borderRadius: 10, marginBottom: 10 }}>
              <div><strong>{ex.titulo}</strong><div style={{ fontSize: '0.82rem', color: '#64748b' }}>{ex.area} · {ex.question_ids.length} preguntas</div></div>
              <button className="btn btn-purple btn-sm" onClick={() => setActiveExam(ex)}>Presentar Simulacro</button>
            </div>
          ))}
          <h4>Mis Resultados</h4>
          <table className="data-table">
            <thead><tr><th>Prueba</th><th>Puntaje</th><th>Fecha</th></tr></thead>
            <tbody>{(portalData?.icfesResults || []).map((r) => <tr key={r.id}><td>{r.exam_titulo}</td><td><span className="badge badge-success">{r.puntaje} / {r.total_preguntas}</span></td><td>{r.fecha}</td></tr>)}</tbody>
          </table>
        </div>
      )}

      {tab === 'elecciones' && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Elecciones Escolares Activas</h3>
          {elections.filter((e) => e.estado === 'Activa').map((el) => {
            const voted = (portalData?.myVotes || []).find((v) => v.election_id === el.id);
            return (
              <div key={el.id} style={{ marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <h4 style={{ margin: 0 }}>{el.titulo} ({el.cargo})</h4>
                  {voted && <span className="badge badge-success"><CheckCircle2 size={14} /> Ya ejerciste tu voto</span>}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                  {el.candidates.map((c) => (
                    <div key={c.id} style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: 14 }}>
                      <span className="badge badge-purple">Tarjetón #{c.tarjeton_num}</span>
                      <h4 style={{ margin: '8px 0 4px' }}>{c.nombre}</h4>
                      <p style={{ fontSize: '0.82rem', color: '#475569' }}>{c.propuesta}</p>
                      <button className="btn btn-primary btn-sm" disabled={Boolean(voted)} onClick={() => castVote(el.id, c.id)}>
                        <Vote size={14} /> {voted ? 'Voto registrado' : 'Votar'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'imagen' && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Autorización de Uso de Imágenes</h3>
          <form onSubmit={async (e) => {
            e.preventDefault();
            await api('/api/image-auth', {
              method: 'POST',
              body: { ...imgAuthForm, estudiante: user.display_name, documento_estudiante: user.username, grado: student?.grado || '11°' },
            });
            alert('Autorización registrada.');
            setImgAuthForm({ acudiente: '', documento_acudiente: '', autoriza: 'Sí', observaciones: '' });
          }} className="form-grid">
            <div className="field"><label>Acudiente</label><input className="input" value={imgAuthForm.acudiente} onChange={(e) => setImgAuthForm({ ...imgAuthForm, acudiente: e.target.value })} required /></div>
            <div className="field"><label>Doc. Acudiente</label><input className="input" value={imgAuthForm.documento_acudiente} onChange={(e) => setImgAuthForm({ ...imgAuthForm, documento_acudiente: e.target.value })} required /></div>
            <div className="field"><label>¿Autoriza?</label><select className="select" value={imgAuthForm.autoriza} onChange={(e) => setImgAuthForm({ ...imgAuthForm, autoriza: e.target.value })}><option value="Sí">Sí</option><option value="No">No</option></select></div>
            <div className="field" style={{ justifyContent: 'flex-end' }}><button type="submit" className="btn btn-primary">Guardar Autorización</button></div>
          </form>
        </div>
      )}

      {tab === 'mensajes' && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Calendario y Comunicados Institucionales</h3>
          <table className="data-table">
            <thead><tr><th>Fecha</th><th>Evento</th><th>Tipo</th><th>Descripción</th></tr></thead>
            <tbody>{scholar.events.map((ev) => <tr key={ev.id}><td><strong>{ev.fecha}</strong></td><td>{ev.titulo}</td><td><span className="badge badge-purple">{ev.tipo}</span></td><td>{ev.descripcion}</td></tr>)}</tbody>
          </table>
        </div>
      )}

      {tab === 'clave' && (
        <div className="panel" style={{ maxWidth: 460 }}>
          <h3 style={{ marginTop: 0 }}>Cambiar Contraseña de Acceso</h3>
          {pwdMsg && <div style={{ background: '#dcfce7', color: '#166534', padding: 10, borderRadius: 8, marginBottom: 12 }}>{pwdMsg}</div>}
          <form onSubmit={changePwd} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field"><label>Nueva Contraseña (mínimo 4 caracteres)</label><input type="password" minLength={4} className="input" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} required /></div>
            <button type="submit" className="btn btn-primary">Actualizar Contraseña</button>
          </form>
        </div>
      )}

      {activeExam && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="panel-header">
              <h3 style={{ margin: 0 }}>{activeExam.titulo}</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setActiveExam(null)}>Cerrar</button>
            </div>
            {icfes.questions.filter((q) => activeExam.question_ids.includes(q.id)).map((q) => (
              <div key={q.id} style={{ marginBottom: 14 }}>
                <p style={{ fontWeight: 600 }}>{q.enunciado}</p>
                {['A', 'B', 'C', 'D'].map((opt) => (
                  <label key={opt} style={{ display: 'block', padding: '4px 0', cursor: 'pointer' }}>
                    <input type="radio" name={`sq_${q.id}`} checked={answers[q.id] === opt} onChange={() => setAnswers({ ...answers, [q.id]: opt })} /> <strong>{opt})</strong> {q[`opcion_${opt.toLowerCase()}`]}
                  </label>
                ))}
              </div>
            ))}
            <button className="btn btn-success" onClick={submitExam}>Finalizar y Calificar</button>
          </div>
        </div>
      )}
    </div>
  );
}
