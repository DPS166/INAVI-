import React, { useState, useEffect } from 'react';
import { Search, Command, LayoutGrid, List, ArrowRight, ShieldCheck } from 'lucide-react';
import { UNIFIED_HUBS, MODULE_CATEGORIES } from '../constants/modules';
import { DynamicIcon, HubIconBadge } from '../components/DynamicIcon';

const ROLE_LABELS = {
  ADMIN: 'Modo Administrador — Panel Unificado (15 Centros de Gestión)',
  DIRECTIVO: 'Modo Directivo — Supervisión Académica, Estadísticas y Aprobaciones',
  AUXILIAR: 'Modo Auxiliar Administrativo — Admisiones, Matrículas, Certificados y Documentos',
  DOCENTE: 'Modo Docente — Planillas SINAC, Asistencia, Convivencia, Actas y Autogestión',
  DOCENTE_APOYO: 'Modo Docente de Apoyo — PIAR, Seguimientos, Observador y Asistencia',
};

export function DashboardPage({ user, summary, onSelectHub }) {
  const [category, setCategory] = useState('Todos');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'list'

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        document.getElementById('dashboard-search-input')?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const roleAllowed = UNIFIED_HUBS.filter((h) => h.roles.includes(user.role)).map((h) => ({
    ...h,
    visibleTools: h.subTools.filter((t) => t.roles.includes(user.role)),
  }));

  const q = search.trim().toLowerCase();

  // Direct sub-tool matches for instant jump when searching!
  const directMatches = q
    ? roleAllowed.flatMap((h) =>
        h.visibleTools
          .filter((t) => t.label.toLowerCase().includes(q))
          .map((t) => ({ hubId: h.id, hubTitle: h.title, tab: t.tab, label: t.label }))
      )
    : [];

  const filtered = roleAllowed.filter((h) => {
    const matchCat = category === 'Todos' || h.category === category;
    const matchSearch =
      !q ||
      h.title.toLowerCase().includes(q) ||
      h.desc.toLowerCase().includes(q) ||
      h.category.toLowerCase().includes(q) ||
      h.visibleTools.some((t) => t.label.toLowerCase().includes(q));
    return matchCat && matchSearch;
  });

  const visibleCategories = MODULE_CATEGORIES.filter(
    (c) => c === 'Todos' || roleAllowed.some((h) => h.category === c)
  );

  const isStaffManager = ['ADMIN', 'DIRECTIVO', 'AUXILIAR'].includes(user.role);

  return (
    <div style={{ flex: 1 }}>
      <div style={{ maxWidth: 1240, margin: '18px auto 0', padding: '0 20px' }}>
        {/* Role Banner */}
        <div
          style={{
            background: '#fff',
            border: '1px solid #e2e8f0',
            borderLeft: '4px solid #8e44ad',
            borderRadius: 10,
            padding: '10px 16px',
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            fontSize: '0.86rem',
            color: '#334155',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={17} color="#8e44ad" />
            <strong>{ROLE_LABELS[user.role] || `Rol ${user.role}`}</strong>
          </span>
          <span className="badge badge-purple">{roleAllowed.length} áreas de trabajo</span>
        </div>

        {/* Smart Summary Strip */}
        <div className="kpi-grid" style={{ marginBottom: 18 }}>
          {isStaffManager ? (
            <>
              <div className="kpi-card" style={{ cursor: 'pointer' }} onClick={() => onSelectHub('estudiantes-hub', 'directorio')}>
                <span className="kpi-label">Estudiantes Activos</span>
                <span className="kpi-value" style={{ color: '#0284c7' }}>{summary?.estudiantesActivos ?? 0}</span>
              </div>
              <div className="kpi-card" style={{ cursor: 'pointer' }} onClick={() => onSelectHub('admisiones', 'cupos')}>
                <span className="kpi-label">Solicitudes de Cupo Pendientes</span>
                <span className="kpi-value" style={{ color: '#d97706' }}>{summary?.cuposPendientes ?? 0}</span>
              </div>
              <div className="kpi-card" style={{ cursor: 'pointer' }} onClick={() => onSelectHub('talento-permisos', 'permisos')}>
                <span className="kpi-label">Permisos Docentes Pendientes</span>
                <span className="kpi-value" style={{ color: '#dc2626' }}>{summary?.permisosPendientes ?? 0}</span>
              </div>
              <div className="kpi-card" style={{ cursor: 'pointer' }} onClick={() => onSelectHub('scholar')}>
                <span className="kpi-label">Mensajes sin Leer (SCHOLAR)</span>
                <span className="kpi-value" style={{ color: '#7c3aed' }}>{summary?.mensajesNoLeidos ?? 0}</span>
              </div>
            </>
          ) : (
            <>
              <div className="kpi-card" style={{ cursor: 'pointer' }} onClick={() => onSelectHub('calificaciones', 'planilla')}>
                <span className="kpi-label">Acceso Directo</span>
                <span className="kpi-value" style={{ fontSize: '1.15rem', color: '#15803d' }}>Planilla SINAC →</span>
              </div>
              <div className="kpi-card" style={{ cursor: 'pointer' }} onClick={() => onSelectHub('asistencia-hub', 'asistencia')}>
                <span className="kpi-label">Registro Diario</span>
                <span className="kpi-value" style={{ fontSize: '1.15rem', color: '#2563eb' }}>Tomar Asistencia →</span>
              </div>
              <div className="kpi-card" style={{ cursor: 'pointer' }} onClick={() => onSelectHub('inclusion-piar', 'piar')}>
                <span className="kpi-label">Casos PIAR Activos</span>
                <span className="kpi-value" style={{ color: '#6d28d9' }}>{summary?.piarActivos ?? 0}</span>
              </div>
              <div className="kpi-card" style={{ cursor: 'pointer' }} onClick={() => onSelectHub('sistema-perfil', 'firma')}>
                <span className="kpi-label">Firma Digital</span>
                <span className="kpi-value" style={{ fontSize: '1.1rem', color: summary?.firmaRegistrada ? '#16a34a' : '#d97706' }}>
                  {summary?.firmaRegistrada ? 'Registrada ✓' : 'Pendiente Firma'}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Category Pills + Search + View Switch */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <div className="tabs-bar" style={{ marginBottom: 0 }}>
            {visibleCategories.map((cat) => (
              <button key={cat} className={`tab-btn ${category === cat ? 'active' : ''}`} onClick={() => setCategory(cat)}>
                {cat}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flex: '0 1 380px' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 230 }}>
              <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              <input
                id="dashboard-search-input"
                className="input"
                style={{ paddingLeft: 36, paddingRight: 60 }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar módulo o herramienta (ej. PIAR, Actas)..."
              />
              <span style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', fontSize: '0.72rem', color: '#64748b', background: '#f1f5f9', padding: '2px 6px', borderRadius: 4, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                <Command size={11} />K
              </span>
            </div>
            <button className={`btn btn-sm ${viewMode === 'cards' ? 'btn-purple' : 'btn-outline'}`} title="Vista tarjetas" onClick={() => setViewMode('cards')}>
              <LayoutGrid size={15} />
            </button>
            <button className={`btn btn-sm ${viewMode === 'list' ? 'btn-purple' : 'btn-outline'}`} title="Vista lista" onClick={() => setViewMode('list')}>
              <List size={15} />
            </button>
          </div>
        </div>

        {/* Direct Deep-Link Pills on Search */}
        {directMatches.length > 0 && (
          <div className="panel" style={{ padding: '10px 14px', marginBottom: 16, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>Accesos directos:</span>
            {directMatches.slice(0, 8).map((m, i) => (
              <button
                key={`${m.hubId}-${m.tab}-${i}`}
                className="btn btn-outline btn-sm"
                onClick={() => onSelectHub(m.hubId, m.tab)}
              >
                {m.label} <ArrowRight size={13} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Cards or Compact List */}
      {viewMode === 'cards' ? (
        <div
          style={{
            maxWidth: 1240,
            margin: '8px auto 40px',
            padding: '0 20px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 20,
          }}
        >
          {filtered.map((hub) => {
            const badgeVal = hub.badgeKey ? Number(summary?.[hub.badgeKey] || 0) : 0;
            return (
              <div
                key={hub.id}
                className="module-card"
                style={{ alignItems: 'flex-start', textAlign: 'left', padding: '20px' }}
                onClick={() => onSelectHub(hub.id, hub.visibleTools.length === 1 ? hub.visibleTools[0].tab : '')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onSelectHub(hub.id, hub.visibleTools.length === 1 ? hub.visibleTools[0].tab : '')}
              >
                {badgeVal > 0 && <span className="card-badge" title={`${badgeVal} notificación(es) pendiente(s)`}>{badgeVal}</span>}
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%' }}>
                  <HubIconBadge hubId={hub.id} iconName={hub.icon} bg={hub.bg} color={hub.color} size={64} radius={16} />
                  <div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#8e44ad', textTransform: 'uppercase' }}>{hub.category}</div>
                    <div className="module-title" style={{ fontSize: '1rem', marginTop: 2 }}>{hub.title}</div>
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b', lineHeight: 1.45 }}>{hub.desc}</p>
                {hub.visibleTools.length > 1 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                    {hub.visibleTools.map((t) => {
                      const subBadge = t.badgeKey ? Number(summary?.[t.badgeKey] || 0) : 0;
                      return (
                        <button
                          key={t.tab}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectHub(hub.id, t.tab);
                          }}
                          style={{
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderRadius: 6,
                            padding: '3px 8px',
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            color: '#334155',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          {t.label}
                          {subBadge > 0 && (
                            <span
                              style={{
                                background: '#dc2626',
                                color: '#fff',
                                borderRadius: 999,
                                fontSize: '0.66rem',
                                fontWeight: 800,
                                minWidth: 17,
                                height: 17,
                                padding: '0 4px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              {subBadge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="container" style={{ paddingTop: 4 }}>
          <div className="panel">
            <table className="data-table">
              <thead><tr><th>Área</th><th>Categoría</th><th>Herramientas Incluidas</th><th></th></tr></thead>
              <tbody>
                {filtered.map((hub) => (
                  <tr key={hub.id}>
                    <td><strong>{hub.title}</strong></td>
                    <td><span className="badge badge-purple">{hub.category}</span></td>
                    <td>{hub.visibleTools.map((t) => t.label).join(' · ')}</td>
                    <td><button className="btn btn-primary btn-sm" onClick={() => onSelectHub(hub.id, hub.visibleTools[0]?.tab)}>Abrir</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {filtered.length === 0 && (
        <div className="container">
          <div className="panel" style={{ textAlign: 'center', color: '#64748b' }}>
            No se encontraron áreas para "{search}".
          </div>
        </div>
      )}
    </div>
  );
}
