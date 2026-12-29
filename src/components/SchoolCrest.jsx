import React, { useState, useEffect } from 'react';

const REMOTE_LOGO = '/uploads/inavi_logo.png';

export function SchoolCrest({ size = 110, logoUrl = '', alt = 'Logo Institucional' }) {
  const [imgError, setImgError] = useState(false);
  const src = logoUrl && logoUrl.trim() ? logoUrl.trim() : REMOTE_LOGO;

  useEffect(() => {
    setImgError(false);
  }, [src]);

  if (!imgError) {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          background: '#fff',
          padding: 4,
          boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        <img
          src={src}
          alt={alt}
          onError={() => setImgError(true)}
          style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '50%' }}
        />
      </div>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-label={alt}>
      <circle cx="60" cy="60" r="56" fill="#ffffff" stroke="#eab308" strokeWidth="5" />
      <circle cx="60" cy="60" r="46" fill="#1e3a8a" />
      <path d="M36 40 H84 V64 C84 80 60 92 60 92 C60 92 36 80 36 64 Z" fill="#ffffff" stroke="#eab308" strokeWidth="3" />
      <path d="M38 42 H60 V64 H38 Z" fill="#facc15" />
      <path d="M60 42 H82 V64 H60 Z" fill="#dc2626" />
      <text x="60" y="80" textAnchor="middle" fontSize="13" fontWeight="bold" fill="#166534">I.E.</text>
    </svg>
  );
}
