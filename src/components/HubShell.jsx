import React, { createContext, useContext } from 'react';
import { ArrowLeft, Home, Printer } from 'lucide-react';
import { SubIconBadge } from './DynamicIcon';

const HubContext = createContext({ embedded: false });

export function useHubEmbedded() {
  return useContext(HubContext);
}

export function HubShell({
  title,
  subtitle,
  subTools = [],
  activeTab,
  onTabChange,
  onBack,
  actions,
  summary = {},
  children,
}) {
  const isFolderView = !activeTab && subTools.length > 1;
  const activeTool = subTools.find((t) => t.tab === activeTab);

  return (
    <div style={{ flex: 1 }}>
      <div className="panel no-print" style={{ padding: '16px 20px', marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {activeTab && subTools.length > 1 ? (
              <button
                className="btn btn-outline btn-sm no-print"
                onClick={() => onTabChange('')}
                title={`Volver a los íconos de ${title}`}
              >
                <ArrowLeft size={16} />
                {title}
              </button>
            ) : (
              <button className="btn btn-outline btn-sm no-print" onClick={onBack} title="Volver al Panel Principal">
                <ArrowLeft size={16} />
                Inicio
              </button>
            )}

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.77rem', color: '#64748b', flexWrap: 'wrap' }}>
                <Home size={13} />
                <span style={{ cursor: 'pointer' }} onClick={onBack}>Panel</span>
                <span>/</span>
                <span
                  style={{
                    color: activeTool ? '#64748b' : '#8e44ad',
                    fontWeight: activeTool ? 500 : 600,
                    cursor: activeTool && subTools.length > 1 ? 'pointer' : 'default',
                  }}
                  onClick={() => activeTool && subTools.length > 1 && onTabChange('')}
                >
                  {title}
                </span>
                {activeTool && subTools.length > 1 && (
                  <>
                    <span>/</span>
                    <span style={{ color: '#8e44ad', fontWeight: 600 }}>{activeTool.label}</span>
                  </>
                )}
              </div>
              <h2 style={{ margin: '2px 0 0', fontSize: '1.22rem', color: '#1e293b' }}>
                {activeTool && subTools.length > 1 ? activeTool.label : title}
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.83rem', color: '#64748b' }}>
                {activeTool && subTools.length > 1 ? activeTool.desc : subtitle}
              </p>
            </div>
          </div>

          {!isFolderView && (
            <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {actions}
              <button className="btn btn-outline btn-sm" onClick={() => window.print()}>
                <Printer size={15} />
                Imprimir / PDF
              </button>
            </div>
          )}
        </div>
      </div>

      {isFolderView ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
            gap: 22,
          }}
        >
          {subTools.map((tool) => {
            const badgeVal = tool.badgeKey ? Number(summary?.[tool.badgeKey] || 0) : 0;
            return (
              <div
                key={tool.tab}
                className="module-card"
                onClick={() => onTabChange(tool.tab)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onTabChange(tool.tab)}
                title={tool.desc}
              >
                {badgeVal > 0 && (
                  <span className="card-badge" title={`${badgeVal} notificación(es) / nuevo(s)`}>
                    {badgeVal}
                  </span>
                )}
                <SubIconBadge iconName={tool.icon} bg={tool.bg || '#ede9fe'} color={tool.color || '#7c3aed'} size={72} radius={20} />
                <div className="module-title">{tool.label}</div>
                {tool.desc && (
                  <div style={{ fontSize: '0.76rem', color: '#64748b', lineHeight: 1.35 }}>
                    {tool.desc}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <HubContext.Provider value={{ embedded: true }}>
          {children}
        </HubContext.Provider>
      )}
    </div>
  );
}
