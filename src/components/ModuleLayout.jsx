import React from 'react';
import { ArrowLeft, Printer, Home } from 'lucide-react';
import { useHubEmbedded } from './HubShell';

export function ModuleLayout({ title, subtitle, onBack, actions, children }) {
  const { embedded } = useHubEmbedded();

  if (embedded) {
    return (
      <div>
        {actions && (
          <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
            {actions}
          </div>
        )}
        {children}
      </div>
    );
  }

  return (
    <div className="container">
      <div className="panel" style={{ padding: '16px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button className="btn btn-outline btn-sm no-print" onClick={onBack} title="Volver al Panel Principal">
              <ArrowLeft size={16} />
              Menú Principal
            </button>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: '#64748b' }}>
                <Home size={13} />
                <span>Panel Principal</span>
                <span>/</span>
                <span style={{ color: '#8e44ad', fontWeight: 600 }}>{title}</span>
              </div>
              <h2 style={{ margin: '2px 0 0', fontSize: '1.25rem', color: '#1e293b' }}>{title}</h2>
              {subtitle && <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: '#64748b' }}>{subtitle}</p>}
            </div>
          </div>
          <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {actions}
            <button className="btn btn-outline btn-sm" onClick={() => window.print()}>
              <Printer size={15} />
              Imprimir / PDF
            </button>
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
