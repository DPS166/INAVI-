import React, { useState, useEffect } from 'react';
import { PenTool } from 'lucide-react';
import { api } from '../api';
import { SchoolCrest } from './SchoolCrest';

export function useOfficialTemplate(defaultSignRoles = []) {
  const [template, setTemplate] = useState(null);
  const [signatories, setSignatories] = useState([]);
  const [selectedSigIds, setSelectedSigIds] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const t = await api('/api/templates/current');
        setTemplate(t);
      } catch {}
      try {
        const s = await api('/api/signatures/catalog');
        const list = s.signatories || [];
        setSignatories(list);
        if (defaultSignRoles.length > 0) {
          const auto = list
            .filter((u) => {
              if (defaultSignRoles.includes('CURRENT') && u.id === s.currentUserId) return true;
              if (defaultSignRoles.includes('RECTOR') && /rector/i.test(u.cargo)) return true;
              if (defaultSignRoles.includes('COORDINADOR') && /coordinad/i.test(u.cargo)) return true;
              if (defaultSignRoles.includes('SECRETARIA') && /secretar|auxiliar/i.test(u.cargo)) return true;
              return defaultSignRoles.includes(u.role);
            })
            .slice(0, 3)
            .map((u) => u.id);
          setSelectedSigIds(auto);
        }
      } catch {}
    })();
  }, []);

  const toggleSig = (id) => {
    setSelectedSigIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return { template, setTemplate, signatories, selectedSigIds, setSelectedSigIds, toggleSig };
}

export function OfficialLetterhead({ template }) {
  if (!template) return null;
  const lines = [
    { text: template.tpl_header_line1, size: '0.78rem', weight: 700 },
    { text: template.tpl_header_line2, size: '0.78rem', weight: 700 },
    { text: template.tpl_header_line3, size: '1.05rem', weight: 800 },
    { text: template.tpl_header_line4, size: '0.67rem', weight: 500 },
    { text: template.tpl_header_line5, size: '0.7rem', weight: 700 },
    { text: template.tpl_header_line6, size: '0.72rem', weight: 700 },
  ].filter((l) => l.text && l.text.trim());

  return (
    <div
      className="official-letterhead"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        width: '100%',
        boxSizing: 'border-box',
        paddingBottom: 12,
        marginBottom: 16,
        borderBottom: '2px solid #1e3a8a',
      }}
    >
      <SchoolCrest size={76} logoUrl={template.logoUrl} alt={template.tpl_header_line3 || 'Escudo'} />
      <div style={{ flex: 1, textAlign: 'center', lineHeight: 1.32, color: '#111827' }}>
        {lines.map((l, idx) => (
          <div key={idx} style={{ fontSize: l.size, fontWeight: l.weight }}>
            {l.text}
          </div>
        ))}
      </div>
    </div>
  );
}

export function OfficialFooter({ template }) {
  if (!template) return null;
  return (
    <div
      className="official-footer"
      style={{
        width: '100%',
        boxSizing: 'border-box',
        marginTop: 18,
        paddingTop: 10,
        borderTop: '1.5px solid #334155',
        textAlign: 'center',
        color: '#1e293b',
        lineHeight: 1.4,
      }}
    >
      <div style={{ fontStyle: 'italic', fontWeight: 700, fontSize: '0.84rem' }}>
        {template.tpl_footer_motto}
      </div>
      <div style={{ fontSize: '0.72rem', color: '#334155', marginTop: 2 }}>
        {template.tpl_footer_contact}
      </div>
    </div>
  );
}

export function SignatureSelector({ signatories = [], selectedIds = [], onToggle }) {
  if (!signatories.length) return null;
  // Prioritize Rector, Coordinador, Secretaria, Admin, and teachers with signature
  const sorted = [...signatories].slice(0, 12);

  return (
    <div
      className="no-print"
      style={{
        background: '#f8fafc',
        border: '1px solid #e2e8f0',
        borderRadius: 10,
        padding: '10px 14px',
        marginBottom: 14,
      }}
    >
      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
        <PenTool size={14} color="#8e44ad" />
        Firmas a incluir en PDF / Word:
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {sorted.map((s) => {
          const checked = selectedIds.includes(s.id);
          return (
            <label
              key={s.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: '0.76rem',
                fontWeight: 600,
                cursor: 'pointer',
                background: checked ? '#f3e8ff' : '#fff',
                color: checked ? '#6b21a8' : '#475569',
                border: checked ? '1px solid #9b59b6' : '1px solid #cbd5e1',
              }}
              title={s.has_signature ? 'Incluye firma digital registrada' : 'Incluirá línea para firma manual'}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(s.id)}
                style={{ margin: 0 }}
              />
              <span>{s.cargo.split('|')[0].trim()} — {s.display_name.split(' ')[0]}</span>
              {s.has_signature && <span style={{ color: '#16a34a', fontWeight: 800 }}>✓</span>}
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function SignatureBlocks({ signatories = [], selectedIds = [], customSignatures = [] }) {
  const dbPicked = signatories.filter((s) => selectedIds.includes(s.id)).map((s) => ({
    key: `db_${s.id}`,
    name: s.display_name,
    cargo: s.cargo,
    cedula: s.username,
    signature_data: s.signature_data,
  }));
  const all = [
    ...dbPicked,
    ...customSignatures.map((c, idx) => ({ key: `c_${idx}`, ...c })),
  ];
  if (all.length === 0) return null;

  return (
    <div
      className="official-signatures"
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${Math.min(3, all.length)}, 1fr)`,
        gap: 24,
        width: '100%',
        marginTop: 52,
        marginBottom: 14,
        pageBreakInside: 'avoid',
      }}
    >
      {all.map((sig) => (
        <div key={sig.key} style={{ textAlign: 'center' }}>
          <div style={{ height: 56, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
            {sig.signature_data ? (
              <img
                src={sig.signature_data}
                alt={`Firma de ${sig.name}`}
                style={{ maxHeight: 52, maxWidth: 180, objectFit: 'contain' }}
              />
            ) : null}
          </div>
          <div style={{ borderTop: '1px solid #334155', margin: '4px 12px 6px' }} />
          <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0f172a' }}>{sig.name}</div>
          <div style={{ fontSize: '0.74rem', color: '#475569' }}>{sig.cargo}</div>
          {sig.cedula && <div style={{ fontSize: '0.7rem', color: '#64748b' }}>C.C. {sig.cedula}</div>}
        </div>
      ))}
    </div>
  );
}
