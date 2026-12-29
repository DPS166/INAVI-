import React, { useState } from 'react';
import * as Icons from 'lucide-react';

export const HUB_ICON_IMAGES = {
  scholar: '/icons/scholar.jpg',
  calificaciones: '/icons/calificaciones.jpg',
  'estudiantes-hub': '/icons/estudiantes-hub.svg',
  admisiones: '/icons/admisiones.jpg',
  'asistencia-hub': '/icons/asistencia-hub.jpg',
  'convivencia-hub': '/icons/convivencia-hub.svg',
  'inclusion-piar': '/icons/inclusion-piar.jpg',
  'documentos-hub': '/icons/documentos-hub.jpg',
  'actas-hub': '/icons/actas-hub.svg',
  'talento-permisos': '/icons/talento-permisos.jpg',
  'talento-evaluacion': '/icons/talento-evaluacion.jpg',
  'estructura-hub': '/icons/estructura-hub.svg',
  'estadisticas-hub': '/icons/estadisticas-hub.jpg',
  'evaluacion-electoral': '/icons/evaluacion-electoral.svg',
  'sistema-perfil': '/icons/sistema-perfil.svg',
};

export function DynamicIcon({ name, size = 32, color = '#4361ee' }) {
  const IconComp = Icons[name] || Icons.FileText;
  return <IconComp size={size} color={color} strokeWidth={2} />;
}

export function HubIconBadge({ hubId, iconName, bg = '#f1f5f9', color = '#4361ee', size = 60, radius = 16 }) {
  const [imgErr, setImgErr] = useState(false);
  const src = HUB_ICON_IMAGES[hubId];
  if (src && !imgErr) {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          overflow: 'hidden',
          flexShrink: 0,
          boxShadow: '0 6px 14px rgba(15, 23, 42, 0.12)',
          border: '1px solid rgba(255,255,255,0.85)',
          background: bg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <img
          src={src}
          alt={hubId}
          onError={() => setImgErr(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </div>
    );
  }
  return (
    <div
      className="module-icon-box"
      style={{ background: bg, width: size, height: size, borderRadius: radius, flexShrink: 0 }}
    >
      <DynamicIcon name={iconName} size={Math.round(size * 0.5)} color={color} />
    </div>
  );
}

export function SubIconBadge({ iconName, bg = '#ede9fe', color = '#7c3aed', size = 68, radius = 18 }) {
  const IconComp = Icons[iconName] || Icons.FileText;
  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: radius,
        background: `linear-gradient(145deg, ${bg} 0%, #ffffff 100%)`,
        boxShadow: `0 12px 24px -8px ${color}40, 0 4px 10px -2px rgba(15,23,42,0.08), inset 0 2px 3px rgba(255,255,255,0.95), inset 0 -3px 6px ${color}18`,
        border: `1px solid ${color}24`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      {/* Top glossy glass sheen */}
      <div
        style={{
          position: 'absolute',
          top: -size * 0.32,
          left: -size * 0.15,
          width: size * 1.3,
          height: size * 0.72,
          borderRadius: '50%',
          background: 'linear-gradient(180deg, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.08) 100%)',
          pointerEvents: 'none',
        }}
      />
      {/* Elevated 3D inner medallion */}
      <div
        style={{
          position: 'relative',
          width: Math.round(size * 0.66),
          height: Math.round(size * 0.66),
          borderRadius: Math.round(radius * 0.72),
          background: `linear-gradient(145deg, ${color}ee 0%, ${color} 100%)`,
          boxShadow: `0 8px 16px -4px ${color}66, inset 0 2px 2px rgba(255,255,255,0.45), inset 0 -2px 4px rgba(0,0,0,0.18)`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <IconComp
          size={Math.round(size * 0.34)}
          color="#ffffff"
          strokeWidth={2.2}
          style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.22))' }}
        />
      </div>
    </div>
  );
}
