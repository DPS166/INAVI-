import React, { useState, useEffect } from 'react';
import { LogOut, Bell, Home, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { api } from './api';
import { LoginPage } from './pages/LoginPage';
import { KioskIngresoPage } from './pages/KioskIngresoPage';
import { PortalBoletinesPage } from './pages/PortalBoletinesPage';
import { InscripcionPage } from './pages/InscripcionPage';
import { DashboardPage } from './pages/DashboardPage';
import { UNIFIED_HUBS } from './constants/modules';
import { DynamicIcon, HubIconBadge } from './components/DynamicIcon';
import { UnifiedHubRouter } from './modules/UnifiedHubs';
import { StudentPortalModule } from './modules/StudentPortalModule';

const LEGACY_REDIRECTS = {
  'registrar-firma': ['sistema-perfil', 'firma'],
  configuracion: ['sistema-perfil', 'config'],
  'gestion-usuarios': ['sistema-perfil', 'usuarios'],
  'notas-parciales': ['calificaciones', 'parciales'],
  'novedades-notas': ['calificaciones', 'novedades'],
  'estudiantes-dir': ['estudiantes-hub', 'directorio'],
  listados: ['estudiantes-hub', 'listados'],
  'permisos-docentes': ['talento-permisos', 'permisos'],
  'solicitudes-cupo': ['admisiones', 'cupos'],
};

function applyTheme(cfg) {
  if (!cfg) return;
  const root = document.documentElement;
  if (cfg.theme_primary) root.style.setProperty('--login-primary', cfg.theme_primary);
  if (cfg.theme_secondary) root.style.setProperty('--login-secondary', cfg.theme_secondary);
  if (cfg.theme_topbar_start) root.style.setProperty('--admin-purple', cfg.theme_topbar_start);
  if (cfg.theme_topbar_end) root.style.setProperty('--admin-purple-dark', cfg.theme_topbar_end);
  if (cfg.institution_name) {
    document.title = `Sistema de Información y Control Escolar | ${cfg.institution_name}`;
  }
}

export default function App() {
  const [user, setUser] = useState(null);
  const [config, setConfig] = useState({});
  const [summary, setSummary] = useState({});
  const [activeView, setActiveView] = useState('dashboard'); // 'dashboard' | 'boletines' | 'inscripcion' | <hubId>
  const [activeTab, setActiveTab] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > 960 : true
  );
  const [kioskOpen, setKioskOpen] = useState(false);
  const [booting, setBooting] = useState(true);

  const loadSummary = async () => {
    try {
      const s = await api('/api/dashboard/summary');
      setSummary(s);
    } catch {
      // ignore if unauthenticated
    }
  };

  useEffect(() => {
    applyTheme(config);
  }, [config]);

  const parseHash = () => {
    const raw = (window.location.hash || '').replace(/^#\/?/, '');
    if (!raw) return { view: 'dashboard', tab: '' };
    const [view, tab = ''] = raw.split('/');
    return { view: view || 'dashboard', tab };
  };

  const pushNavState = (view, tab = '', replace = false) => {
    const hash = view === 'dashboard' ? '#/' : tab ? `#/${view}/${tab}` : `#/${view}`;
    const state = { view, tab, kiosk: false };
    try {
      if (replace) window.history.replaceState(state, '', hash);
      else if (window.location.hash !== hash) window.history.pushState(state, '', hash);
    } catch {}
  };

  useEffect(() => {
    const onPopState = (e) => {
      if (e.state && e.state.view) {
        setKioskOpen(Boolean(e.state.kiosk));
        setActiveView(e.state.view);
        setActiveTab(e.state.tab || '');
      } else {
        const parsed = parseHash();
        setKioskOpen(false);
        setActiveView(parsed.view);
        setActiveTab(parsed.tab);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const cfg = await api('/api/public/config');
        setConfig(cfg);
        applyTheme(cfg);
      } catch {}
      try {
        const me = await api('/api/auth/me');
        setUser(me.user);
        const initial = parseHash();
        if (initial.view && !['boletines', 'inscripcion'].includes(initial.view)) {
          setActiveView(initial.view);
          setActiveTab(initial.tab);
          pushNavState(initial.view, initial.tab, true);
        } else {
          pushNavState('dashboard', '', true);
        }
        await loadSummary();
      } catch {
        setUser(null);
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  const handleLogin = async (loggedUser) => {
    setUser(loggedUser);
    setActiveView('dashboard');
    setActiveTab('');
    setKioskOpen(false);
    pushNavState('dashboard', '', true);
    await loadSummary();
  };

  const handleLogout = async () => {
    await api('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setActiveView('dashboard');
    setActiveTab('');
    setKioskOpen(false);
    pushNavState('dashboard', '', true);
  };

  const selectHub = (hubOrLegacyId, tab = '') => {
    let targetView = hubOrLegacyId;
    let targetTab = tab;
    if (LEGACY_REDIRECTS[hubOrLegacyId]) {
      const [h, t] = LEGACY_REDIRECTS[hubOrLegacyId];
      targetView = h;
      targetTab = tab || t;
    }
    setActiveView(targetView);
    setActiveTab(targetTab);
    pushNavState(targetView, targetTab, false);
    if (typeof window !== 'undefined' && window.innerWidth <= 960) {
      setSidebarOpen(false);
    }
  };

  if (booting) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569' }}>
        Cargando Sistema Institucional Unificado...
      </div>
    );
  }

  if (!user) {
    if (activeView === 'boletines') return <PortalBoletinesPage config={config} onBack={() => { setActiveView('dashboard'); pushNavState('dashboard', '', false); }} />;
    if (activeView === 'inscripcion') return <InscripcionPage config={config} onBack={() => { setActiveView('dashboard'); pushNavState('dashboard', '', false); }} />;
    return (
      <LoginPage
        config={config}
        onLoginSuccess={handleLogin}
        onOpenBoletines={() => { setActiveView('boletines'); pushNavState('boletines', '', false); }}
        onOpenInscripcion={() => { setActiveView('inscripcion'); pushNavState('inscripcion', '', false); }}
      />
    );
  }

  const goHome = () => {
    setActiveView('dashboard');
    setActiveTab('');
    pushNavState('dashboard', '', false);
  };

  const canApprove = ['ADMIN', 'DIRECTIVO', 'AUXILIAR'].includes(user.role);
  const totalNotif = (summary.permisosPendientes || 0) + (summary.cuposPendientes || 0);
  const roleHubs = UNIFIED_HUBS.filter((h) => h.roles.includes(user.role));

  if (user.role === 'PORTERIA' || kioskOpen) {
    return (
      <KioskIngresoPage
        config={config}
        user={user}
        onLogout={handleLogout}
        onExitKiosk={user.role !== 'PORTERIA' ? () => setKioskOpen(false) : null}
      />
    );
  }

  return (
    <div className="page-shell">
      <header className="admin-topbar no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          {user.role !== 'ESTUDIANTE' && activeView !== 'dashboard' && (
            <button
              className="btn btn-outline btn-sm"
              style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }}
              onClick={() => setSidebarOpen(!sidebarOpen)}
              title={sidebarOpen ? 'Ocultar barra lateral' : 'Mostrar barra lateral'}
            >
              {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
            </button>
          )}
          <button
            onClick={goHome}
            style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: '1.12rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, padding: 0 }}
          >
            <Home size={20} />
            Bienvenido, {user.firstname || user.display_name}
          </button>
          <span className="role-pill">{user.role}</span>
          <span className="topbar-cargo" style={{ fontSize: '0.82rem', opacity: 0.9 }}>{user.cargo}</span>
        </div>

        <div className="topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {canApprove && (
            <button
              className="btn btn-outline btn-sm"
              style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }}
              onClick={() => selectHub(summary.cuposPendientes > 0 ? 'admisiones' : 'talento-permisos')}
              title="Permisos y solicitudes de cupo pendientes"
            >
              <Bell size={15} />
              <span className="topbar-btn-label">Pendientes:</span> {totalNotif}
            </button>
          )}
          <button className="btn btn-danger btn-sm" onClick={handleLogout} title="Cerrar Sesión">
            <LogOut size={15} />
            <span className="topbar-btn-label">Cerrar Sesión</span>
          </button>
        </div>
      </header>

      {user.role === 'ESTUDIANTE' ? (
        <StudentPortalModule user={user} config={config} onUserUpdate={setUser} />
      ) : activeView === 'dashboard' ? (
        <DashboardPage user={user} summary={summary} onSelectHub={selectHub} />
      ) : (
        <div className="container workspace-layout">
          {sidebarOpen && (
            <>
              <div
                className="workspace-sidebar-backdrop no-print"
                onClick={() => setSidebarOpen(false)}
              />
              <aside className="panel no-print workspace-sidebar">
                <div className="mobile-drawer-header">
                  <strong>Menú de Áreas</strong>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setSidebarOpen(false)}
                    style={{ padding: '4px 10px' }}
                  >
                    ✕
                  </button>
                </div>
                <button
                  className="btn btn-outline btn-sm"
                  style={{ width: '100%', justifyContent: 'flex-start', marginBottom: 8 }}
                  onClick={() => {
                    goHome();
                    if (typeof window !== 'undefined' && window.innerWidth <= 960) setSidebarOpen(false);
                  }}
                >
                  <Home size={15} /> Panel Principal
                </button>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', padding: '4px 8px 6px', textTransform: 'uppercase' }}>
                Áreas ({roleHubs.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {roleHubs.map((h) => {
                  const isActive = activeView === h.id;
                  const sideBadge = h.badgeKey ? Number(summary?.[h.badgeKey] || 0) : 0;
                  return (
                    <button
                      key={h.id}
                      onClick={() => selectHub(h.id)}
                      className={`btn btn-sm ${isActive ? 'btn-purple' : 'btn-outline'}`}
                      style={{
                        justifyContent: 'flex-start',
                        textAlign: 'left',
                        border: isActive ? 'none' : '1px solid transparent',
                        padding: '8px 10px',
                        position: 'relative',
                      }}
                    >
                      <HubIconBadge hubId={h.id} iconName={h.icon} bg={h.bg} color={isActive ? '#fff' : h.color} size={24} radius={7} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{h.title}</span>
                      {sideBadge > 0 && (
                        <span
                          style={{
                            background: '#dc2626',
                            color: '#fff',
                            border: '2px solid #fff',
                            borderRadius: 999,
                            fontSize: '0.66rem',
                            fontWeight: 800,
                            minWidth: 20,
                            height: 20,
                            padding: '0 5px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {sideBadge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>
            </>
          )}

          <div style={{ flex: 1, minWidth: 0 }}>
            <UnifiedHubRouter
              hubId={activeView}
              initialTab={activeTab}
              user={user}
              config={config}
              summary={summary}
              onBack={goHome}
              onNavigate={selectHub}
              onUserUpdate={setUser}
              onConfigUpdate={setConfig}
              refreshSummary={loadSummary}
              onOpenKiosk={() => {
                setKioskOpen(true);
                try {
                  window.history.pushState({ view: activeView, tab: activeTab, kiosk: true }, '', '#/kiosk');
                } catch {}
              }}
            />
          </div>
        </div>
      )}

      <footer className="app-footer no-print">
        © 2027 Sistema de Información y Control Escolar. Todos los derechos reservados.
      </footer>
    </div>
  );
}
