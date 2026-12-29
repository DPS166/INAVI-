import React, { useState, useEffect, useCallback } from 'react';
import {
  ScanBarcode,
  Search,
  Download,
  RefreshCw,
  MessageCircle,
  Clock,
  CheckCircle2,
  AlertCircle,
  Send,
  Settings,
  Users,
  ShieldCheck,
} from 'lucide-react';
import { api, exportToCsv } from '../api';
import { ModuleLayout } from '../components/ModuleLayout';
import { GRADOS_NORMALIZADOS, GRUPOS } from '../constants/modules';

const todayISO = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export function ControlIngresoModule({ user, onBack, onOpenKiosk }) {
  const canConfig = ['ADMIN', 'DIRECTIVO'].includes(user?.role);
  const [tab, setTab] = useState('monitor'); // monitor | historial | reglas | whatsapp
  const [todayData, setTodayData] = useState({ fecha: todayISO(), counts: {}, recent: [] });
  const [logs, setLogs] = useState([]);
  const [waLogs, setWaLogs] = useState([]);
  const [cfg, setCfg] = useState(null);
  const [toast, setToast] = useState(null);
  const [testForm, setTestForm] = useState({ telefono: '', mensaje: '' });

  const [filters, setFilters] = useState({
    fecha_inicio: todayISO(),
    fecha_fin: todayISO(),
    tipo_persona: 'TODOS',
    grado: 'TODOS',
    grupo: 'TODOS',
    estado: 'TODOS',
    notif_estado: 'TODOS',
    search: '',
  });

  const notify = (text, type = 'ok') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadToday = useCallback(async () => {
    try {
      setTodayData(await api('/api/ingreso/today'));
    } catch {}
  }, []);

  const loadLogs = useCallback(async (override = {}) => {
    const merged = { ...filters, ...override };
    const qs = new URLSearchParams(
      Object.entries(merged).filter(([, v]) => v !== '' && v !== null && v !== undefined)
    ).toString();
    try {
      const res = await api(`/api/ingreso/logs?${qs}`);
      setLogs(res.rows || []);
    } catch (e) {
      notify(e.message || 'Error al consultar historial', 'err');
    }
  }, [filters]);

  const loadConfig = useCallback(async () => {
    try {
      setCfg(await api('/api/ingreso/config'));
    } catch {}
  }, []);

  const loadWaLogs = useCallback(async () => {
    try {
      setWaLogs(await api('/api/ingreso/whatsapp/logs'));
    } catch {}
  }, []);

  useEffect(() => {
    loadToday();
    loadConfig();
    loadLogs();
    loadWaLogs();
  }, []);

  const saveCfg = async (e) => {
    e.preventDefault();
    try {
      const res = await api('/api/ingreso/config', { method: 'PUT', body: cfg });
      setCfg(res.config);
      notify('Configuración guardada correctamente.');
    } catch (err) {
      notify(err.message || 'Error al guardar configuración', 'err');
    }
  };

  const sendTestWa = async (e) => {
    e.preventDefault();
    try {
      await api('/api/ingreso/whatsapp/test', { method: 'POST', body: testForm });
      notify('Mensaje de prueba encolado.');
      setTestForm({ telefono: '', mensaje: '' });
      setTimeout(loadWaLogs, 600);
    } catch (err) {
      notify(err.message || 'Error al enviar prueba', 'err');
    }
  };

  const retryWa = async (id) => {
    try {
      await api(`/api/ingreso/whatsapp/${id}/retry`, { method: 'POST' });
      notify('Reintento ejecutado.');
      loadWaLogs();
    } catch (err) {
      notify(err.message || 'Error en reintento', 'err');
    }
  };

  const c = todayData.counts || {};

  return (
    <ModuleLayout
      title="Control de Ingreso Diario (Carnet / Escáner)"
      subtitle="Registro en portería para estudiantes, docentes y administrativos con notificaciones por SMS"
      onBack={onBack}
      actions={
        <button className="btn btn-primary btn-sm no-print" onClick={onOpenKiosk}>
          <ScanBarcode size={15} /> Abrir Modo Quiosco
        </button>
      }
    >
      {toast && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 9999,
            padding: '12px 18px',
            borderRadius: 10,
            background: toast.type === 'err' ? '#991b1b' : '#166534',
            color: '#fff',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
          }}
        >
          {toast.type === 'err' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          {toast.text}
        </div>
      )}

      <div className="tabs-bar no-print">
        <button className={`tab-btn ${tab === 'monitor' ? 'active' : ''}`} onClick={() => { setTab('monitor'); loadToday(); }}>
          <Users size={14} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} /> Monitor del Día
        </button>
        <button className={`tab-btn ${tab === 'historial' ? 'active' : ''}`} onClick={() => { setTab('historial'); loadLogs(); }}>
          <Search size={14} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} /> Historial y Filtros
        </button>
        {canConfig && (
          <>
            <button className={`tab-btn ${tab === 'reglas' ? 'active' : ''}`} onClick={() => setTab('reglas')}>
              <Settings size={14} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} /> Horarios y Reglas
            </button>
            <button className={`tab-btn ${tab === 'whatsapp' ? 'active' : ''}`} onClick={() => { setTab('whatsapp'); loadWaLogs(); }}>
              <MessageCircle size={14} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} /> SMS (SIM Card) y Envíos
            </button>
          </>
        )}
      </div>

      {/* === TAB 1: MONITOR DEL DÍA === */}
      {tab === 'monitor' && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card"><span className="kpi-label">Total Ingresos Hoy</span><span className="kpi-value">{c.total ?? 0}</span></div>
            <div className="kpi-card"><span className="kpi-label">Estudiantes</span><span className="kpi-value" style={{ color: '#2563eb' }}>{c.estudiantes ?? 0}</span></div>
            <div className="kpi-card"><span className="kpi-label">Docentes</span><span className="kpi-value" style={{ color: '#15803d' }}>{c.docentes ?? 0}</span></div>
            <div className="kpi-card"><span className="kpi-label">Administrativos</span><span className="kpi-value" style={{ color: '#7c3aed' }}>{c.administrativos ?? 0}</span></div>
            <div className="kpi-card"><span className="kpi-label">Llegadas Tarde</span><span className="kpi-value" style={{ color: '#d97706' }}>{c.tardes ?? 0}</span></div>
            <div className="kpi-card"><span className="kpi-label">SMS Enviados</span><span className="kpi-value" style={{ color: '#059669' }}>{c.notif_enviadas ?? 0}</span></div>
          </div>

          <div className="panel no-print" style={{ background: '#f0f9ff', border: '1px solid #bae6fd', fontSize: '0.86rem', color: '#0c4a6e' }}>
            <ShieldCheck size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            <strong>Usuario especial de portería:</strong> inicia sesión en el portátil de la entrada con el usuario{' '}
            <code>porteria</code> / clave <code>porteria123</code> para abrir automáticamente la pantalla minimalista de escaneo.
          </div>

          <div className="panel">
            <div className="panel-header">
              <h3 style={{ margin: 0 }}>Últimos Ingresos de Hoy ({todayData.fecha})</h3>
              <button className="btn btn-outline btn-sm no-print" onClick={loadToday}><RefreshCw size={14} /> Actualizar</button>
            </div>
            <table className="data-table">
              <thead>
                <tr><th>Hora Ingreso</th><th>Salida</th><th>Tipo</th><th>Documento</th><th>Nombre Completo</th><th>Grado / Cargo</th><th>Estado</th><th>SMS</th></tr>
              </thead>
              <tbody>
                {(todayData.recent || []).length === 0 && (
                  <tr><td colSpan={8} style={{ textAlign: 'center', color: '#64748b', padding: 20 }}>Aún no hay registros de ingreso hoy. Usa el botón <strong>Abrir Modo Quiosco</strong> para probar el lector.</td></tr>
                )}
                {(todayData.recent || []).map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.hora_ingreso}</strong></td>
                    <td>{r.hora_salida || '—'}</td>
                    <td><span className="badge badge-info">{r.tipo_persona}</span></td>
                    <td>{r.identificacion}</td>
                    <td><strong>{r.nombre_completo}</strong></td>
                    <td>{r.grado ? `${r.grado}-${r.grupo}` : r.cargo_sede}</td>
                    <td><span className={`badge ${r.estado === 'TARDE' ? 'badge-warning' : 'badge-success'}`}>{r.estado}</span></td>
                    <td><WaStatusBadge status={r.notif_estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* === TAB 2: HISTORIAL Y FILTROS === */}
      {tab === 'historial' && (
        <>
          <div className="panel no-print">
            <form
              onSubmit={(e) => { e.preventDefault(); loadLogs(); }}
              className="form-grid"
              style={{ alignItems: 'end' }}
            >
              <div className="field"><label>Desde Fecha</label><input type="date" className="input" value={filters.fecha_inicio} onChange={(e) => setFilters({ ...filters, fecha_inicio: e.target.value })} /></div>
              <div className="field"><label>Hasta Fecha</label><input type="date" className="input" value={filters.fecha_fin} onChange={(e) => setFilters({ ...filters, fecha_fin: e.target.value })} /></div>
              <div className="field">
                <label>Tipo de Persona</label>
                <select className="select" value={filters.tipo_persona} onChange={(e) => setFilters({ ...filters, tipo_persona: e.target.value })}>
                  <option value="TODOS">Todos</option>
                  <option value="ESTUDIANTE">Estudiantes</option>
                  <option value="DOCENTE">Docentes</option>
                  <option value="ADMINISTRATIVO">Administrativos</option>
                </select>
              </div>
              <div className="field">
                <label>Grado / Ciclo</label>
                <select className="select" value={filters.grado} onChange={(e) => setFilters({ ...filters, grado: e.target.value })}>
                  <option value="TODOS">Todos</option>
                  {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Grupo</label>
                <select className="select" value={filters.grupo} onChange={(e) => setFilters({ ...filters, grupo: e.target.value })}>
                  <option value="TODOS">Todos</option>
                  {GRUPOS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Estado</label>
                <select className="select" value={filters.estado} onChange={(e) => setFilters({ ...filters, estado: e.target.value })}>
                  <option value="TODOS">Todos</option>
                  <option value="PUNTUAL">Puntual</option>
                  <option value="TARDE">Llegada Tarde</option>
                </select>
              </div>
              <div className="field">
                <label>Notif. SMS</label>
                <select className="select" value={filters.notif_estado} onChange={(e) => setFilters({ ...filters, notif_estado: e.target.value })}>
                  <option value="TODOS">Todos</option>
                  <option value="ENVIADO">Enviado</option>
                  <option value="PENDIENTE">Pendiente</option>
                  <option value="NO_AUTORIZADO">Sin autorización</option>
                  <option value="ERROR">Error</option>
                </select>
              </div>
              <div className="field"><label>Nombre / Documento</label><input className="input" placeholder="Buscar..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} /></div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-primary"><Search size={14} /> Filtrar</button>
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  onClick={() =>
                    exportToCsv(
                      `ingreso_diario_${filters.fecha_inicio}_${filters.fecha_fin}.csv`,
                      ['Fecha', 'Hora Ingreso', 'Hora Salida', 'Tipo', 'Documento', 'Nombre', 'Grado', 'Grupo', 'Estado', 'Jornada', 'Método', 'SMS'],
                      logs.map((r) => [r.fecha, r.hora_ingreso, r.hora_salida, r.tipo_persona, r.identificacion, r.nombre_completo, r.grado, r.grupo, r.estado, r.jornada, r.metodo, r.notif_estado])
                    )
                  }
                >
                  <Download size={14} /> CSV
                </button>
              </div>
            </form>
          </div>

          <div className="panel">
            <div style={{ marginBottom: 10, fontSize: '0.84rem', color: '#475569' }}>
              Mostrando <strong>{logs.length}</strong> registro(s)
            </div>
            <table className="data-table">
              <thead>
                <tr><th>Fecha</th><th>Ingreso</th><th>Salida</th><th>Tipo</th><th>Documento</th><th>Nombre Completo</th><th>Grado / Cargo</th><th>Jornada</th><th>Estado</th><th>SMS</th></tr>
              </thead>
              <tbody>
                {logs.length === 0 && (
                  <tr><td colSpan={10} style={{ textAlign: 'center', color: '#64748b', padding: 18 }}>Sin registros para los filtros seleccionados.</td></tr>
                )}
                {logs.map((r) => (
                  <tr key={r.id}>
                    <td>{r.fecha}</td>
                    <td><strong>{r.hora_ingreso}</strong></td>
                    <td>{r.hora_salida || '—'}</td>
                    <td>{r.tipo_persona}</td>
                    <td>{r.identificacion}</td>
                    <td><strong>{r.nombre_completo}</strong></td>
                    <td>{r.grado ? `${r.grado}-${r.grupo}` : r.cargo_sede}</td>
                    <td>{r.jornada}</td>
                    <td><span className={`badge ${r.estado === 'TARDE' ? 'badge-warning' : 'badge-success'}`}>{r.estado}</span></td>
                    <td><WaStatusBadge status={r.notif_estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* === TAB 3: HORARIOS Y REGLAS === */}
      {tab === 'reglas' && cfg && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}><Clock size={17} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} /> Configuración de Jornadas y Escáner</h3>
          <form onSubmit={saveCfg} className="form-grid">
            <div className="field">
              <label>Modo de Jornada</label>
              <select className="select" value={cfg.ingreso_jornada_mode} onChange={(e) => setCfg({ ...cfg, ingreso_jornada_mode: e.target.value })}>
                <option value="DOS_JORNADAS">Dos jornadas (Mañana / Tarde)</option>
                <option value="UNICA">Jornada única</option>
              </select>
            </div>
            <div className="field">
              <label>Hora límite puntual (Mañana / Única)</label>
              <input type="time" className="input" value={cfg.ingreso_hora_limite_manana} onChange={(e) => setCfg({ ...cfg, ingreso_hora_limite_manana: e.target.value })} />
            </div>
            {cfg.ingreso_jornada_mode === 'DOS_JORNADAS' && (
              <>
                <div className="field">
                  <label>Hora de corte Mañana / Tarde</label>
                  <input type="time" className="input" value={cfg.ingreso_hora_corte_jornada} onChange={(e) => setCfg({ ...cfg, ingreso_hora_corte_jornada: e.target.value })} />
                </div>
                <div className="field">
                  <label>Hora límite puntual (Tarde)</label>
                  <input type="time" className="input" value={cfg.ingreso_hora_limite_tarde} onChange={(e) => setCfg({ ...cfg, ingreso_hora_limite_tarde: e.target.value })} />
                </div>
              </>
            )}
            <div className="field">
              <label>Anti-duplicado (minutos)</label>
              <input type="number" min="0" max="60" className="input" value={cfg.ingreso_cooldown_min} onChange={(e) => setCfg({ ...cfg, ingreso_cooldown_min: e.target.value })} />
            </div>
            <div className="field">
              <label>Registrar Salida al 2° escaneo</label>
              <select className="select" value={cfg.ingreso_permitir_salida} onChange={(e) => setCfg({ ...cfg, ingreso_permitir_salida: e.target.value })}>
                <option value="1">Sí (Ingreso y Salida)</option>
                <option value="0">No (Solo Ingreso)</option>
              </select>
            </div>
            <div className="field">
              <label>Notificar también a Docentes / Admin</label>
              <select className="select" value={cfg.ingreso_notif_docentes} onChange={(e) => setCfg({ ...cfg, ingreso_notif_docentes: e.target.value })}>
                <option value="0">No (Solo acudientes de estudiantes autorizados)</option>
                <option value="1">Sí (si tienen teléfono registrado)</option>
              </select>
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Plantilla de Mensaje SMS (máx. 160 caracteres recomendado)</label>
              <textarea className="input" rows={3} value={cfg.ingreso_wa_mensaje_tpl} onChange={(e) => setCfg({ ...cfg, ingreso_wa_mensaje_tpl: e.target.value })} />
              <small style={{ color: '#64748b' }}>
                Variables: <code>{'{acudiente}'}</code> <code>{'{colegio}'}</code> <code>{'{estudiante}'}</code> <code>{'{grado}'}</code> <code>{'{grupo}'}</code> <code>{'{evento}'}</code> <code>{'{fecha}'}</code> <code>{'{hora}'}</code> <code>{'{estado}'}</code>
              </small>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="btn btn-primary">Guardar Horarios y Reglas</button>
            </div>
          </form>
        </div>
      )}

      {/* === TAB 4: WHATSAPP Y LOGS === */}
      {tab === 'whatsapp' && cfg && (
        <>
          <div className="panel">
            <h3 style={{ marginTop: 0 }}><MessageCircle size={17} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} /> Conexión de Envío Automático por SMS (SIM Card)</h3>
            <form onSubmit={saveCfg} className="form-grid">
              <div className="field">
                <label>Envíos Automáticos SMS</label>
                <select className="select" value={cfg.ingreso_wa_enabled} onChange={(e) => setCfg({ ...cfg, ingreso_wa_enabled: e.target.value })}>
                  <option value="1">Activados</option>
                  <option value="0">Pausados</option>
                </select>
              </div>
              <div className="field">
                <label>Proveedor de Envío SMS</label>
                <select className="select" value={cfg.ingreso_wa_provider} onChange={(e) => setCfg({ ...cfg, ingreso_wa_provider: e.target.value })}>
                  <option value="simulation">Modo Simulación (pruebas locales seguras)</option>
                  <option value="sms_gateway">SIM Card Propia — Android SMS Gateway (ilimitado)</option>
                  <option value="twilio">Twilio SMS (API en la nube)</option>
                </select>
              </div>

              {cfg.ingreso_wa_provider === 'simulation' && (
                <div style={{ gridColumn: '1 / -1', background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '10px 14px', borderRadius: 8, fontSize: '0.84rem', color: '#065f46' }}>
                  <strong>Modo Simulación SMS activo:</strong> cada ingreso de un estudiante cuyo acudiente autorizó notificaciones queda registrado en el historial inferior exactamente con el número celular y texto SMS, sin consumir ni enviar mensajes reales hasta que conectes tu celular.
                </div>
              )}

              {cfg.ingreso_wa_provider === 'sms_gateway' && (
                <>
                  <div className="field">
                    <label>URL del Gateway SMS (Celular Android)</label>
                    <input className="input" value={cfg.ingreso_wa_webhook_url} onChange={(e) => setCfg({ ...cfg, ingreso_wa_webhook_url: e.target.value })} placeholder="http://192.168.1.50:8082/" />
                  </div>
                  <div className="field">
                    <label>Token / API Key (del app Android)</label>
                    <input type="password" className="input" value={cfg.ingreso_wa_webhook_key} onChange={(e) => setCfg({ ...cfg, ingreso_wa_webhook_key: e.target.value })} placeholder="Token generado en la app" />
                  </div>
                  <div className="field">
                    <label>Formato del Gateway</label>
                    <select className="select" value={cfg.ingreso_sms_gateway_format || 'traccar'} onChange={(e) => setCfg({ ...cfg, ingreso_sms_gateway_format: e.target.value })}>
                      <option value="traccar">Traccar SMS Gateway (recomendado)</option>
                      <option value="generic">Webhook JSON Genérico</option>
                    </select>
                  </div>
                  <div style={{ gridColumn: '1 / -1', background: '#eff6ff', border: '1px solid #bfdbfe', padding: '10px 14px', borderRadius: 8, fontSize: '0.83rem', color: '#1e3a8a', lineHeight: 1.5 }}>
                    <strong>Cómo usar tu SIM card ilimitada en 3 pasos:</strong>
                    <ol style={{ margin: '6px 0 0', paddingLeft: 20 }}>
                      <li>Instala una app gratuita de pasarela SMS en tu celular Android con la SIM (por ejemplo <strong>Traccar SMS Gateway</strong>) y conéctalo al mismo Wi-Fi del portátil de portería.</li>
                      <li>En la app activa <em>Modo Local</em>, copia la dirección IP/puerto (ej. <code>http://192.168.1.50:8082/</code>) y el <strong>Token</strong>, y pégalos arriba.</li>
                      <li>Guarda y presiona <strong>Probar Envío SMS</strong>. Los mensajes saldrán directamente desde tu SIM card.</li>
                    </ol>
                  </div>
                </>
              )}

              {cfg.ingreso_wa_provider === 'twilio' && (
                <>
                  <div className="field"><label>Account SID (Twilio)</label><input className="input" value={cfg.ingreso_wa_phone_id} onChange={(e) => setCfg({ ...cfg, ingreso_wa_phone_id: e.target.value })} placeholder="ACxxxxxxxxxxxxxxxx" /></div>
                  <div className="field"><label>Auth Token (Twilio)</label><input type="password" className="input" value={cfg.ingreso_wa_token} onChange={(e) => setCfg({ ...cfg, ingreso_wa_token: e.target.value })} /></div>
                  <div className="field"><label>Número Remitente (Twilio)</label><input className="input" value={cfg.ingreso_sms_from || ''} onChange={(e) => setCfg({ ...cfg, ingreso_sms_from: e.target.value })} placeholder="+15017122661" /></div>
                </>
              )}

              <div style={{ gridColumn: '1 / -1' }}>
                <button type="submit" className="btn btn-primary">Guardar Conexión SMS</button>
              </div>
            </form>
          </div>

          <div className="panel no-print">
            <h3 style={{ marginTop: 0 }}><Send size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} /> Enviar SMS de Prueba</h3>
            <form onSubmit={sendTestWa} className="form-grid" style={{ alignItems: 'end' }}>
              <div className="field"><label>Número Celular (Colombia)</label><input className="input" placeholder="3236389662" value={testForm.telefono} onChange={(e) => setTestForm({ ...testForm, telefono: e.target.value })} required /></div>
              <div className="field" style={{ gridColumn: 'span 2' }}><label>Mensaje SMS (opcional)</label><input className="input" placeholder="Prueba de SMS de asistencia escolar..." value={testForm.mensaje} onChange={(e) => setTestForm({ ...testForm, mensaje: e.target.value })} /></div>
              <button type="submit" className="btn btn-success"><Send size={14} /> Probar Envío SMS</button>
            </form>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h3 style={{ margin: 0 }}>Historial de Notificaciones SMS</h3>
              <button className="btn btn-outline btn-sm" onClick={loadWaLogs}><RefreshCw size={14} /> Actualizar</button>
            </div>
            <table className="data-table">
              <thead><tr><th>Fecha</th><th>Destinatario</th><th>Teléfono</th><th>Proveedor</th><th>Estado</th><th>Detalle</th><th></th></tr></thead>
              <tbody>
                {waLogs.length === 0 && (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: '#64748b', padding: 18 }}>No hay notificaciones registradas aún.</td></tr>
                )}
                {waLogs.map((w) => (
                  <tr key={w.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.76rem' }}>{String(w.created_at || '').slice(0, 19)}</td>
                    <td>{w.destinatario}</td>
                    <td><code>{w.telefono}</code></td>
                    <td>{w.proveedor}</td>
                    <td><WaStatusBadge status={w.estado} /></td>
                    <td style={{ fontSize: '0.76rem', maxWidth: 280 }}>{w.respuesta || w.mensaje}</td>
                    <td>
                      {w.estado === 'ERROR' && (
                        <button className="btn btn-outline btn-sm" onClick={() => retryWa(w.id)}>Reintentar</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </ModuleLayout>
  );
}

function WaStatusBadge({ status }) {
  if (status === 'ENVIADO') return <span className="badge badge-success">Enviado</span>;
  if (status === 'PENDIENTE') return <span className="badge badge-warning">Pendiente</span>;
  if (status === 'ERROR') return <span className="badge badge-danger">Error</span>;
  if (status === 'NO_AUTORIZADO') return <span className="badge" style={{ background: '#f1f5f9', color: '#475569' }}>Sin autorización</span>;
  return <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>—</span>;
}
