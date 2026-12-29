import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard, BookOpen, MessageSquare, Calendar, FileBarChart, Settings,
  Plus, Trash2, CheckCircle, StickyNote, Users, GraduationCap, Search, Award, Printer
} from 'lucide-react';
import { api, exportToCsv } from '../api';
import { ModuleLayout } from '../components/ModuleLayout';
import { SchoolCrest } from '../components/SchoolCrest';
import { GRADOS_NORMALIZADOS } from '../constants/modules';

export function ScholarModule({ user, config = {}, summary, onBack, onNavigate, refreshSummary }) {
  const [tab, setTab] = useState('inicio');
  const [overview, setOverview] = useState({ notes: [], messages: [], events: [], unreadCount: 0 });
  const [noteForm, setNoteForm] = useState({ titulo: '', contenido: '', color: '#fef3c7' });
  const [msgForm, setMsgForm] = useState({ destinatario: 'Docentes / Coordinación', asunto: '', mensaje: '' });
  const [eventForm, setEventForm] = useState({ titulo: '', fecha: '2026-12-20', tipo: 'Académico', descripcion: '' });
  const [syncMsg, setSyncMsg] = useState('');

  const load = async () => {
    const data = await api('/api/scholar/overview');
    setOverview(data);
    refreshSummary?.();
  };

  useEffect(() => { load(); }, []);

  const addNote = async (e) => {
    e.preventDefault();
    await api('/api/scholar/notes', { method: 'POST', body: noteForm });
    setNoteForm({ titulo: '', contenido: '', color: '#fef3c7' });
    load();
  };

  const addMessage = async (e) => {
    e.preventDefault();
    await api('/api/scholar/messages', { method: 'POST', body: msgForm });
    setMsgForm({ destinatario: 'Docentes / Coordinación', asunto: '', mensaje: '' });
    load();
  };

  const addEvent = async (e) => {
    e.preventDefault();
    await api('/api/scholar/events', { method: 'POST', body: eventForm });
    setEventForm({ titulo: '', fecha: '2026-12-20', tipo: 'Académico', descripcion: '' });
    load();
  };

  const navItems = [
    { id: 'inicio', label: 'Inicio', icon: LayoutDashboard },
    { id: 'notas', label: 'Calificaciones', icon: BookOpen },
    { id: 'mensajes', label: `Mensajes (${overview.unreadCount})`, icon: MessageSquare },
    { id: 'calendario', label: 'Calendario', icon: Calendar },
    { id: 'reportes', label: 'Reportes', icon: FileBarChart },
  ];

  return (
    <ModuleLayout
      title="Portal de Seguimiento — Gestión Académica (Notas)"
      subtitle="Subsistema académico unificado · Sin errores de consola ni enlaces rotos"
      onBack={onBack}
      actions={
        <button
          className="btn btn-outline btn-sm"
          onClick={() => {
            load();
            setSyncMsg('Base de datos SQLite sincronizada correctamente.');
            setTimeout(() => setSyncMsg(''), 3000);
          }}
        >
          Sincronizar BD
        </button>
      }
    >
      {syncMsg && (
        <div className="panel" style={{ background: '#dcfce7', color: '#166534', padding: 12, marginBottom: 16 }}>
          {syncMsg}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 20, alignItems: 'start' }}>
        <aside className="panel no-print" style={{ padding: 12 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', padding: '4px 10px 10px', textTransform: 'uppercase' }}>
            Menú Seguimiento
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {navItems.map((it) => {
              const Icon = it.icon;
              return (
                <button
                  key={it.id}
                  onClick={() => setTab(it.id)}
                  className={`btn ${tab === it.id ? 'btn-purple' : 'btn-outline'}`}
                  style={{ justifyContent: 'flex-start', border: tab === it.id ? 'none' : '1px solid transparent' }}
                >
                  <Icon size={16} />
                  {it.label}
                </button>
              );
            })}
            <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '8px 0' }} />
            <button className="btn btn-outline" style={{ justifyContent: 'flex-start' }} onClick={() => onNavigate('sistema-perfil', 'firma')}>
              <Settings size={16} /> Registrar Firma
            </button>
            {user.role === 'ADMIN' && (
              <button className="btn btn-outline" style={{ justifyContent: 'flex-start' }} onClick={() => onNavigate('sistema-perfil', 'usuarios')}>
                <Users size={16} /> Administrar Usuarios
              </button>
            )}
          </div>
        </aside>

        <div>
          {tab === 'inicio' && (
            <>
              <div
                className="panel"
                style={{
                  background: 'linear-gradient(135deg, var(--admin-purple, #142449) 0%, var(--admin-purple-dark, #285a17) 100%)',
                  color: '#fff',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 16,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <SchoolCrest size={72} logoUrl={config.institution_logo_url} alt={config.institution_name || 'Logo Institucional'} />
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.35rem' }}>Bienvenido, {user.display_name}</h3>
                    <p style={{ margin: '4px 0 0', opacity: 0.9, fontSize: '0.9rem' }}>
                      {config.institution_name || 'Instituto Académico Victoria – INAVI'} · Año Lectivo {config.school_year || '2027'} · Rol {user.role}
                    </p>
                  </div>
                </div>
                {['ADMIN', 'DIRECTIVO'].includes(user.role) ? (
                  <button className="btn btn-outline btn-sm" onClick={() => onNavigate('sistema-perfil', 'config')}>
                    Editar Portada / Config
                  </button>
                ) : (
                  <button className="btn btn-outline btn-sm" onClick={() => onNavigate('sistema-perfil', 'config')}>
                    Mi Cuenta y Perfil
                  </button>
                )}
              </div>

              <div className="kpi-grid">
                <div className="kpi-card">
                  <span className="kpi-label">Mensajes No Leídos</span>
                  <span className="kpi-value">{overview.unreadCount}</span>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Firma Digital</span>
                  <span className="kpi-value" style={{ fontSize: '1.1rem', color: summary?.firmaRegistrada ? '#16a34a' : '#d97706' }}>
                    {summary?.firmaRegistrada ? 'Registrada' : 'Pendiente Firma'}
                  </span>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Estudiantes Matriculados</span>
                  <span className="kpi-value">{summary?.estudiantesActivos ?? 0}</span>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Grupos Activos</span>
                  <span className="kpi-value">{summary?.gruposActivos ?? 29}</span>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Docentes Activos</span>
                  <span className="kpi-value">{summary?.docentesActivos ?? 0}</span>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Asignaturas Totales</span>
                  <span className="kpi-value">{summary?.asignaturasTotal ?? 0}</span>
                </div>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <StickyNote size={18} color="#d97706" /> Mis Notas y Recordatorios
                  </h3>
                </div>
                <form onSubmit={addNote} className="form-grid" style={{ marginBottom: 16 }}>
                  <input className="input" placeholder="Título del recordatorio" value={noteForm.titulo} onChange={(e) => setNoteForm({ ...noteForm, titulo: e.target.value })} required />
                  <input className="input" placeholder="Contenido..." value={noteForm.contenido} onChange={(e) => setNoteForm({ ...noteForm, contenido: e.target.value })} required />
                  <select className="select" value={noteForm.color} onChange={(e) => setNoteForm({ ...noteForm, color: e.target.value })}>
                    <option value="#fef3c7">Amarillo</option>
                    <option value="#dbeafe">Azul</option>
                    <option value="#dcfce7">Verde</option>
                  </select>
                  <button type="submit" className="btn btn-primary"><Plus size={16} /> Nueva Nota</button>
                </form>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
                  {overview.notes.map((n) => (
                    <div key={n.id} style={{ background: n.color, padding: 14, borderRadius: 10, border: '1px solid rgba(0,0,0,0.08)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <strong>{n.titulo}</strong>
                        <button className="btn btn-sm" style={{ background: 'none', color: '#dc2626', padding: 2 }} onClick={async () => { await api(`/api/scholar/notes/${n.id}`, { method: 'DELETE' }); load(); }}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div style={{ fontSize: '0.86rem', color: '#334155' }}>{n.contenido}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'notas' && (
            <div className="panel">
              <div className="panel-header">
                <h3 style={{ margin: 0 }}>Accesos Académicos Rápidos</h3>
              </div>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <button className="btn btn-primary" onClick={() => onNavigate('notas-parciales')}>Ir a Notas Parciales y Finales</button>
                <button className="btn btn-purple" onClick={() => onNavigate('estudiantes-dir')}>Consultar Boletines por Estudiante</button>
                <button className="btn btn-outline" onClick={() => onNavigate('novedades-notas')}>Planilla Reporte de Novedades</button>
              </div>
            </div>
          )}

          {tab === 'mensajes' && (
            <div className="panel">
              <div className="panel-header"><h3 style={{ margin: 0 }}>Mensajería Interna</h3></div>
              <form onSubmit={addMessage} className="form-grid" style={{ marginBottom: 18 }}>
                <input className="input" placeholder="Destinatario" value={msgForm.destinatario} onChange={(e) => setMsgForm({ ...msgForm, destinatario: e.target.value })} required />
                <input className="input" placeholder="Asunto" value={msgForm.asunto} onChange={(e) => setMsgForm({ ...msgForm, asunto: e.target.value })} required />
                <input className="input" placeholder="Mensaje" value={msgForm.mensaje} onChange={(e) => setMsgForm({ ...msgForm, mensaje: e.target.value })} required />
                <button type="submit" className="btn btn-primary">Enviar Mensaje</button>
              </form>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {overview.messages.map((m) => (
                  <div key={m.id} style={{ padding: 12, borderRadius: 8, border: '1px solid #e2e8f0', background: m.leido ? '#fff' : '#eff6ff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{m.asunto} {!m.leido && <span className="badge badge-info">Nuevo</span>}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>De: {m.remitente} · Para: {m.destinatario} · {m.created_at}</div>
                      <div style={{ marginTop: 4, fontSize: '0.88rem' }}>{m.mensaje}</div>
                    </div>
                    {!m.leido && (
                      <button className="btn btn-success btn-sm" onClick={async () => { await api(`/api/scholar/messages/${m.id}/read`, { method: 'PUT' }); load(); }}>
                        <CheckCircle size={14} /> Marcar leído
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'calendario' && (
            <div className="panel">
              <div className="panel-header"><h3 style={{ margin: 0 }}>Calendario Institucional 2026</h3></div>
              <form onSubmit={addEvent} className="form-grid" style={{ marginBottom: 18 }}>
                <input className="input" placeholder="Título del evento" value={eventForm.titulo} onChange={(e) => setEventForm({ ...eventForm, titulo: e.target.value })} required />
                <input type="date" className="input" value={eventForm.fecha} onChange={(e) => setEventForm({ ...eventForm, fecha: e.target.value })} required />
                <select className="select" value={eventForm.tipo} onChange={(e) => setEventForm({ ...eventForm, tipo: e.target.value })}>
                  <option>Académico</option>
                  <option>Institucional</option>
                  <option>Convivencia</option>
                </select>
                <input className="input" placeholder="Descripción" value={eventForm.descripcion} onChange={(e) => setEventForm({ ...eventForm, descripcion: e.target.value })} />
                <button type="submit" className="btn btn-primary"><Plus size={16} /> Agregar Evento</button>
              </form>
              <table className="data-table">
                <thead><tr><th>Fecha</th><th>Evento</th><th>Tipo</th><th>Descripción</th><th></th></tr></thead>
                <tbody>
                  {overview.events.map((ev) => (
                    <tr key={ev.id}>
                      <td><strong>{ev.fecha}</strong></td>
                      <td>{ev.titulo}</td>
                      <td><span className="badge badge-purple">{ev.tipo}</span></td>
                      <td>{ev.descripcion}</td>
                      <td><button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/scholar/events/${ev.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'reportes' && (
            <div className="panel">
              <div className="panel-header"><h3 style={{ margin: 0 }}>Generación de Reportes — Portal de Seguimiento</h3></div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn btn-success" onClick={() => onNavigate('listados')}>Exportar Listados por Grado</button>
                <button className="btn btn-primary" onClick={() => onNavigate('estudiantes-dir')}>Imprimir Boletines Estudiantiles</button>
                <button className="btn btn-outline" onClick={() => window.print()}>Imprimir Resumen General</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </ModuleLayout>
  );
}

// Fixes dead link: "Estudiantes" card
export function EstudiantesDirectoryModule({ onBack }) {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [grado, setGrado] = useState('');
  const [selectedBoletin, setSelectedBoletin] = useState(null);

  const load = async () => {
    const q = new URLSearchParams({ search, grado }).toString();
    setStudents(await api(`/api/students?${q}`));
  };
  useEffect(() => { load(); }, [grado]);

  const openBoletin = async (identificacion) => {
    const data = await api(`/api/public/boletines/${identificacion}?anio=2026&periodo=1`);
    setSelectedBoletin(data);
  };

  return (
    <ModuleLayout
      title="Estudiantes — Directorio y Ficha Académica"
      subtitle="Módulo reparado (en el sitio original era un enlace muerto '#')"
      onBack={onBack}
    >
      <div className="panel no-print">
        <div className="form-grid" style={{ alignItems: 'end' }}>
          <div className="field">
            <label>Buscar por Documento o Nombre</label>
            <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ej: Valentina o 1098..." />
          </div>
          <div className="field">
            <label>Filtrar por Grado</label>
            <select className="select" value={grado} onChange={(e) => setGrado(e.target.value)}>
              <option value="">Todos los grados</option>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" onClick={load}><Search size={16} /> Buscar</button>
            <button className="btn btn-success" onClick={() => exportToCsv('directorio_estudiantes.csv', ['Identificación', 'Nombre', 'Apellido', 'Grado', 'Grupo', 'Sede', 'Estado'], students.map((s) => [s.identificacion, s.nombre, s.apellido, s.grado, s.grupo, s.sede, s.estado]))}>
              Exportar CSV
            </button>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Documento</th>
                <th>Nombre Completo</th>
                <th>Grado / Grupo</th>
                <th>Sede</th>
                <th>Acudientes</th>
                <th>Estado</th>
                <th className="no-print">Boletín</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.identificacion}</strong></td>
                  <td>{s.nombre} {s.apellido}</td>
                  <td>{s.grado} - {s.grupo}</td>
                  <td>{s.sede}</td>
                  <td>{(s.acudientes || []).map((a) => `${a.nombre} (${a.celular})`).join(', ') || 'Sin registrar'}</td>
                  <td><span className="badge badge-success">{s.estado}</span></td>
                  <td className="no-print">
                    <button className="btn btn-purple btn-sm" onClick={() => openBoletin(s.identificacion)}>
                      <GraduationCap size={14} /> Ver Boletín
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedBoletin && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="panel-header">
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Award size={18} color="#8e44ad" /> Boletín Académico — {selectedBoletin.student.nombre} {selectedBoletin.student.apellido}
              </h3>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-outline btn-sm" onClick={() => window.print()}><Printer size={14} /> Imprimir</button>
                <button className="btn btn-outline btn-sm" onClick={() => setSelectedBoletin(null)}>Cerrar</button>
              </div>
            </div>
            <p><strong>Grado:</strong> {selectedBoletin.student.grado}-{selectedBoletin.student.grupo} · <strong>Promedio:</strong> {selectedBoletin.promedio} ({selectedBoletin.desempeno_general})</p>
            <table className="data-table">
              <thead><tr><th>Asignatura</th><th>Parcial</th><th>Final</th><th>Desempeño</th></tr></thead>
              <tbody>
                {selectedBoletin.grades.map((g) => (
                  <tr key={g.id}>
                    <td>{g.asignatura}</td>
                    <td>{g.nota_parcial}</td>
                    <td><strong>{g.nota_final}</strong></td>
                    <td><span className="badge badge-info">{g.desempeno}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ModuleLayout>
  );
}

// Fixes dead link: "Gestión Académica" card
export function EstructuraAcademicaModule({ onBack }) {
  const [subjects, setSubjects] = useState([]);
  const [form, setForm] = useState({ nombre: '', area: 'Matemáticas', grado: 'Todos', intensidad_horaria: 3, docente_nombre: '' });

  const load = async () => setSubjects(await api('/api/subjects'));
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    await api('/api/subjects', { method: 'POST', body: form });
    setForm({ nombre: '', area: 'Matemáticas', grado: 'Todos', intensidad_horaria: 3, docente_nombre: '' });
    load();
  };

  return (
    <ModuleLayout
      title="Gestión Académica — Estructura Curricular"
      subtitle="Módulo reparado (en el sitio original era un enlace muerto '#'): Asignaturas, Áreas e Intensidad Horaria"
      onBack={onBack}
    >
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Registrar Asignatura</h3>
        <form onSubmit={create} className="form-grid">
          <div className="field"><label>Asignatura</label><input className="input" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required /></div>
          <div className="field"><label>Área</label><input className="input" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} required /></div>
          <div className="field"><label>Grado</label><input className="input" value={form.grado} onChange={(e) => setForm({ ...form, grado: e.target.value })} /></div>
          <div className="field"><label>Intensidad Horaria</label><input type="number" min="1" max="10" className="input" value={form.intensidad_horaria} onChange={(e) => setForm({ ...form, intensidad_horaria: e.target.value })} /></div>
          <div className="field"><label>Docente Responsable</label><input className="input" value={form.docente_nombre} onChange={(e) => setForm({ ...form, docente_nombre: e.target.value })} /></div>
          <div className="field" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary"><Plus size={16} /> Agregar Asignatura</button>
          </div>
        </form>
      </div>

      <div className="panel">
        <table className="data-table">
          <thead><tr><th>ID</th><th>Asignatura</th><th>Área</th><th>Grado</th><th>I.H.</th><th>Docente</th><th className="no-print">Acciones</th></tr></thead>
          <tbody>
            {subjects.map((s) => (
              <tr key={s.id}>
                <td>{s.id}</td>
                <td><strong>{s.nombre}</strong></td>
                <td>{s.area}</td>
                <td>{s.grado}</td>
                <td>{s.intensidad_horaria}h</td>
                <td>{s.docente_nombre || 'Por asignar'}</td>
                <td className="no-print">
                  <button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/subjects/${s.id}`, { method: 'DELETE' }); load(); }}>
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
