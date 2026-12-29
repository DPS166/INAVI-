import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Save, Eraser, Check, XCircle, Vote, Sparkles, Download, RotateCcw, KeyRound, Upload } from 'lucide-react';
import { api, exportToCsv } from '../api';
import { ModuleLayout } from '../components/ModuleLayout';
import { GRADOS_NORMALIZADOS, GRUPOS, SEDES } from '../constants/modules';

// 27. Registrar Firma (Dibujar en canvas o subir imagen PNG local)
export function RegistrarFirmaModule({ user, onBack, onUserUpdate, refreshSummary }) {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const getPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const startDraw = (e) => {
    const ctx = canvasRef.current.getContext('2d');
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    setDrawing(true);
  };

  const moveDraw = (e) => {
    if (!drawing) return;
    const ctx = canvasRef.current.getContext('2d');
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setMsg('');
    setError('');
  };

  const handleUploadPng = (file) => {
    setError('');
    setMsg('');
    if (!file) return;
    if (file.type !== 'image/png' && !/\.png$/i.test(file.name)) {
      setError('Por favor selecciona un archivo de imagen en formato PNG.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('La imagen PNG no debe superar 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const pad = 16;
        const maxW = canvas.width - pad * 2;
        const maxH = canvas.height - pad * 2;
        const scale = Math.min(maxW / img.width, maxH / img.height, 1);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const x = (canvas.width - drawW) / 2;
        const y = (canvas.height - drawH) / 2;
        ctx.drawImage(img, x, y, drawW, drawH);
        setMsg(`Firma "${file.name}" cargada en el recuadro. Pulsa "Guardar Firma" para confirmarla.`);
      };
      img.onerror = () => setError('No se pudo leer la imagen PNG.');
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const saveSignature = async () => {
    setError('');
    const dataUrl = canvasRef.current.toDataURL('image/png');
    const res = await api('/api/profile/signature', { method: 'POST', body: { signatureData: dataUrl } });
    onUserUpdate({ ...user, signature_data: res.signature_data });
    refreshSummary?.();
    setMsg('Firma digital guardada correctamente en la base de datos.');
  };

  const deleteSignature = async () => {
    if (!confirm('¿Deseas eliminar tu firma digital guardada?')) return;
    await api('/api/profile/signature', { method: 'POST', body: { signatureData: '' } });
    onUserUpdate({ ...user, signature_data: '' });
    clearCanvas();
    refreshSummary?.();
    setMsg('Firma digital eliminada.');
  };

  return (
    <ModuleLayout title="Registrar Firma Digital" subtitle="Dibuja tu firma o sube una imagen PNG local con fondo transparente" onBack={onBack}>
      <div className="panel" style={{ maxWidth: 680, margin: '0 auto' }}>
        <p style={{ marginTop: 0 }}>
          <strong>Usuario:</strong> {user.display_name} ({user.email || user.username})
        </p>
        {error && <div style={{ background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 8, marginBottom: 14, fontSize: '0.86rem' }}>{error}</div>}
        {msg && <div style={{ background: '#dcfce7', color: '#166534', padding: 10, borderRadius: 8, marginBottom: 14, fontSize: '0.86rem' }}>{msg}</div>}
        <div style={{ border: '2px dashed #94a3b8', borderRadius: 10, background: '#fff', display: 'inline-block', touchAction: 'none' }}>
          <canvas
            ref={canvasRef}
            width={560}
            height={220}
            style={{ display: 'block', maxWidth: '100%', cursor: 'crosshair' }}
            onMouseDown={startDraw}
            onMouseMove={moveDraw}
            onMouseUp={() => setDrawing(false)}
            onMouseLeave={() => setDrawing(false)}
            onTouchStart={startDraw}
            onTouchMove={moveDraw}
            onTouchEnd={() => setDrawing(false)}
          />
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
          <button className="btn btn-outline" onClick={clearCanvas}><Eraser size={16} /> Limpiar</button>
          <label className="btn btn-purple" style={{ cursor: 'pointer' }}>
            <Upload size={16} /> Subir Firma (PNG)
            <input
              type="file"
              accept=".png,image/png"
              style={{ display: 'none' }}
              onChange={(e) => {
                handleUploadPng(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          <button className="btn btn-primary" onClick={saveSignature}><Save size={16} /> Guardar Firma</button>
        </div>

        <p style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 10, marginBottom: 0 }}>
          Sugerencia: para un mejor acabado en actas, certificados y carnets, usa un archivo <strong>PNG con fondo transparente</strong> (máx. 4 MB).
        </p>

        {user.signature_data && (
          <div style={{ marginTop: 20, paddingTop: 14, borderTop: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>Firma Guardada Actual:</span>
              <button className="btn btn-danger btn-sm" onClick={deleteSignature}><Trash2 size={14} /> Eliminar Firma</button>
            </div>
            <img src={user.signature_data} alt="Firma guardada" style={{ maxHeight: 90, border: '1px solid #e2e8f0', borderRadius: 8, padding: 6, background: '#fff' }} />
          </div>
        )}
      </div>
    </ModuleLayout>
  );
}

import { SchoolCrest } from '../components/SchoolCrest';
import { OfficialLetterhead, OfficialFooter } from '../components/OfficialDocument';

const THEME_PRESETS = [
  { name: 'INAVI Oficial (Azul Marino / Verde)', theme_primary: '#285a17', theme_secondary: '#548b24', theme_topbar_start: '#142449', theme_topbar_end: '#285a17' },
  { name: 'Verde Institucional', theme_primary: '#15803d', theme_secondary: '#166534', theme_topbar_start: '#059669', theme_topbar_end: '#047857' },
  { name: 'Azul Marino Ejecutivo', theme_primary: '#1e3a8a', theme_secondary: '#1d4ed8', theme_topbar_start: '#0f172a', theme_topbar_end: '#1e3a8a' },
  { name: 'Vino Tinto / Dorado', theme_primary: '#9f1239', theme_secondary: '#881337', theme_topbar_start: '#be123c', theme_topbar_end: '#881337' },
  { name: 'Turquesa Moderno', theme_primary: '#0891b2', theme_secondary: '#0e7490', theme_topbar_start: '#0284c7', theme_topbar_end: '#0369a1' },
  { name: 'Clásico (Azul / Morado)', theme_primary: '#4361ee', theme_secondary: '#3f37c9', theme_topbar_start: '#9b59b6', theme_topbar_end: '#8e44ad' },
];

// 28. Configuración + Estudio de Identidad Institucional (Multi-Colegio)
export function ConfiguracionModule({ user, config, onBack, onUserUpdate, onConfigUpdate }) {
  const [account, setAccount] = useState({ firstname: user.firstname, lastname: user.lastname, email: user.email || '', phone: user.phone || '', password: '' });
  const [inst, setInst] = useState({
    theme_primary: '#4361ee',
    theme_secondary: '#3f37c9',
    theme_topbar_start: '#9b59b6',
    theme_topbar_end: '#8e44ad',
    ...config,
  });
  const [audit, setAudit] = useState([]);
  const [msg, setMsg] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [tpl, setTpl] = useState(null);
  const [uploadingTpl, setUploadingTpl] = useState(false);
  const canManageBranding = ['ADMIN', 'DIRECTIVO'].includes(user.role);

  useEffect(() => {
    api('/api/audit').then(setAudit);
    api('/api/templates/current').then(setTpl).catch(() => {});
  }, []);

  const handleTemplateUpload = async (file) => {
    if (!file) return;
    setUploadingTpl(true);
    try {
      const fd = new FormData();
      fd.append('template', file);
      const res = await api('/api/templates/upload', { method: 'POST', body: fd });
      setTpl(res.template);
      const notes = [];
      if (res.parsedInfo?.extractedHeader) notes.push('encabezado');
      if (res.parsedInfo?.extractedFooter) notes.push('pie de página');
      if (res.parsedInfo?.extractedLogo) notes.push('logo');
      setMsg(
        notes.length
          ? `Plantilla subida correctamente. Se extrajo automáticamente: ${notes.join(', ')}.`
          : 'Plantilla oficial subida y activada correctamente.'
      );
    } catch (err) {
      alert(err.message);
    } finally {
      setUploadingTpl(false);
    }
  };

  const saveTplConfig = async (e) => {
    e.preventDefault();
    const res = await api('/api/templates/config', { method: 'PUT', body: tpl });
    setTpl(res.template);
    setMsg('Textos del encabezado y pie de la plantilla oficial guardados.');
  };

  const saveAccount = async (e) => {
    e.preventDefault();
    const res = await api('/api/profile/account', { method: 'PUT', body: account });
    onUserUpdate(res.user);
    setAccount({ ...account, password: '' });
    setMsg('Cuenta actualizada correctamente.');
  };

  const saveInst = async (e) => {
    e.preventDefault();
    await api('/api/settings', { method: 'PUT', body: inst });
    onConfigUpdate(inst);
    setMsg('Identidad institucional, datos del colegio y colores guardados y aplicados.');
  };

  const applyPreset = (p) => {
    const next = {
      ...inst,
      theme_primary: p.theme_primary,
      theme_secondary: p.theme_secondary,
      theme_topbar_start: p.theme_topbar_start,
      theme_topbar_end: p.theme_topbar_end,
    };
    setInst(next);
    onConfigUpdate(next);
  };

  const handleLogoUpload = async (file) => {
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('logo', file);
      const res = await api('/api/settings/logo', { method: 'POST', body: fd });
      const next = { ...inst, institution_logo_url: res.institution_logo_url };
      setInst(next);
      onConfigUpdate(next);
      setMsg('Logo del colegio subido y aplicado en toda la plataforma.');
    } catch (err) {
      alert(err.message);
    } finally {
      setUploadingLogo(false);
    }
  };

  return (
    <ModuleLayout title="Configuración e Identidad Institucional" subtitle="Personalización multi-colegio: logo, datos oficiales, paleta de colores y auditoría" onBack={onBack}>
      {msg && <div className="panel" style={{ background: '#dcfce7', color: '#166534', padding: 12 }}>{msg}</div>}

      {canManageBranding && tpl && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 style={{ margin: 0 }}>Plantilla Escolar Oficial (Word / PDF)</h3>
              <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                Disponible para Administrador, Rector y Coordinador · Se aplica automáticamente a Listados, Certificados, Actas y Reportes en Word/PDF.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {tpl.docxExists && (
                <a className="btn btn-outline btn-sm" href="/api/templates/file/docx">
                  <Download size={14} /> Plantilla .DOCX
                </a>
              )}
              {tpl.pdfExists && (
                <a className="btn btn-outline btn-sm" href="/api/templates/file/pdf">
                  <Download size={14} /> Plantilla .PDF
                </a>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
            <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
              {uploadingTpl ? 'Procesando plantilla...' : 'Subir Plantilla Word (.docx)'}
              <input type="file" accept=".docx" style={{ display: 'none' }} onChange={(e) => handleTemplateUpload(e.target.files?.[0])} />
            </label>
            <label className="btn btn-purple btn-sm" style={{ cursor: 'pointer' }}>
              {uploadingTpl ? 'Subiendo...' : 'Subir Plantilla PDF (.pdf)'}
              <input type="file" accept=".pdf" style={{ display: 'none' }} onChange={(e) => handleTemplateUpload(e.target.files?.[0])} />
            </label>
            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
              Actual: <strong>{tpl.tpl_docx_original}</strong> / <strong>{tpl.tpl_pdf_original}</strong> (act. {tpl.tpl_updated_at})
            </span>
          </div>

          <div style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: 18, background: '#fff', marginBottom: 16 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>
              Vista Previa del Membrete Oficial
            </div>
            <OfficialLetterhead template={tpl} />
            <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '0.82rem', padding: '10px 0' }}>
              [ Aquí se insertará automáticamente el contenido, tablas y firmas del reporte o acta ]
            </div>
            <OfficialFooter template={tpl} />
          </div>

          <form onSubmit={saveTplConfig} className="form-grid">
            <div className="field"><label>Línea 1 (Ministerio)</label><input className="input" value={tpl.tpl_header_line1 || ''} onChange={(e) => setTpl({ ...tpl, tpl_header_line1: e.target.value })} /></div>
            <div className="field"><label>Línea 2 (Secretaría)</label><input className="input" value={tpl.tpl_header_line2 || ''} onChange={(e) => setTpl({ ...tpl, tpl_header_line2: e.target.value })} /></div>
            <div className="field"><label>Línea 3 (Institución)</label><input className="input" value={tpl.tpl_header_line3 || ''} onChange={(e) => setTpl({ ...tpl, tpl_header_line3: e.target.value })} /></div>
            <div className="field"><label>Línea 6 (Municipio / Depto)</label><input className="input" value={tpl.tpl_header_line6 || ''} onChange={(e) => setTpl({ ...tpl, tpl_header_line6: e.target.value })} /></div>
            <div className="field" style={{ gridColumn: '1 / -1' }}><label>Línea 4 (Decreto y Resoluciones)</label><input className="input" value={tpl.tpl_header_line4 || ''} onChange={(e) => setTpl({ ...tpl, tpl_header_line4: e.target.value })} /></div>
            <div className="field" style={{ gridColumn: '1 / -1' }}><label>Línea 5 (DANE, ICFES, NIT)</label><input className="input" value={tpl.tpl_header_line5 || ''} onChange={(e) => setTpl({ ...tpl, tpl_header_line5: e.target.value })} /></div>
            <div className="field"><label>Lema (Pie de página)</label><input className="input" value={tpl.tpl_footer_motto || ''} onChange={(e) => setTpl({ ...tpl, tpl_footer_motto: e.target.value })} /></div>
            <div className="field"><label>Dirección / Tel / Correo / Web</label><input className="input" value={tpl.tpl_footer_contact || ''} onChange={(e) => setTpl({ ...tpl, tpl_footer_contact: e.target.value })} /></div>
            <div style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="btn btn-success btn-sm"><Save size={15} /> Guardar Textos de Plantilla</button>
            </div>
          </form>
        </div>
      )}

      {user.role === 'ADMIN' && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Identidad Visual del Colegio (Multi-Institución)</h3>
          <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap', marginBottom: 18, padding: 14, background: '#f8fafc', borderRadius: 10, border: '1px solid #e2e8f0' }}>
            <SchoolCrest size={88} logoUrl={inst.institution_logo_url} alt={inst.institution_name || 'Logo'} />
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>{inst.institution_name || 'Nombre del Colegio'}</div>
              <div style={{ fontSize: '0.84rem', color: '#64748b', marginBottom: 10 }}>
                {inst.institution_city || 'Ciudad'} {inst.institution_nit ? `· NIT ${inst.institution_nit}` : ''} {inst.institution_dane ? `· DANE ${inst.institution_dane}` : ''}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
                  {uploadingLogo ? 'Subiendo...' : 'Subir Logo del Colegio'}
                  <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleLogoUpload(e.target.files?.[0])} />
                </label>
                {inst.institution_logo_url && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      const next = { ...inst, institution_logo_url: '' };
                      setInst(next);
                      onConfigUpdate(next);
                    }}
                  >
                    Restaurar Logo por Defecto
                  </button>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={saveInst}>
            <div className="form-grid" style={{ marginBottom: 16 }}>
              <div className="field"><label>Nombre de la Institución</label><input className="input" value={inst.institution_name || ''} onChange={(e) => setInst({ ...inst, institution_name: e.target.value })} /></div>
              <div className="field"><label>Ciudad / Departamento</label><input className="input" value={inst.institution_city || ''} onChange={(e) => setInst({ ...inst, institution_city: e.target.value })} /></div>
              <div className="field"><label>NIT</label><input className="input" value={inst.institution_nit || ''} onChange={(e) => setInst({ ...inst, institution_nit: e.target.value })} placeholder="Ej: 800.123.456-7" /></div>
              <div className="field"><label>Código DANE</label><input className="input" value={inst.institution_dane || ''} onChange={(e) => setInst({ ...inst, institution_dane: e.target.value })} placeholder="Ej: 118001000234" /></div>
              <div className="field"><label>Año Lectivo</label><input className="input" value={inst.school_year || ''} onChange={(e) => setInst({ ...inst, school_year: e.target.value })} /></div>
              <div className="field"><label>WhatsApp Soporte</label><input className="input" value={inst.support_whatsapp || ''} onChange={(e) => setInst({ ...inst, support_whatsapp: e.target.value })} /></div>
              <div className="field" style={{ gridColumn: '1 / -1' }}><label>Eslogan / Mensaje de Bienvenida</label><input className="input" value={inst.slogan || ''} onChange={(e) => setInst({ ...inst, slogan: e.target.value })} /></div>
              <div className="field" style={{ gridColumn: '1 / -1' }}><label>URL de Logo (opcional si no subes archivo)</label><input className="input" value={inst.institution_logo_url || ''} onChange={(e) => setInst({ ...inst, institution_logo_url: e.target.value })} placeholder="https://..." /></div>
            </div>

            <div style={{ paddingTop: 14, borderTop: '1px solid #e2e8f0', marginBottom: 16 }}>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: 10 }}>Paletas Institucionales Rápidas</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                {THEME_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => applyPreset(p)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <span style={{ width: 12, height: 12, borderRadius: '50%', background: p.theme_primary, display: 'inline-block' }} />
                    <span style={{ width: 12, height: 12, borderRadius: '50%', background: p.theme_topbar_start, display: 'inline-block' }} />
                    {p.name}
                  </button>
                ))}
              </div>

              <div className="form-grid">
                <div className="field">
                  <label>Color Primario (Botones / Login)</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="color" value={inst.theme_primary || '#4361ee'} onChange={(e) => { const n = { ...inst, theme_primary: e.target.value }; setInst(n); onConfigUpdate(n); }} style={{ width: 42, height: 34, padding: 2, borderRadius: 6, border: '1px solid #cbd5e1' }} />
                    <input className="input" value={inst.theme_primary || '#4361ee'} onChange={(e) => setInst({ ...inst, theme_primary: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label>Color Secundario (Gradiente Login)</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="color" value={inst.theme_secondary || '#3f37c9'} onChange={(e) => { const n = { ...inst, theme_secondary: e.target.value }; setInst(n); onConfigUpdate(n); }} style={{ width: 42, height: 34, padding: 2, borderRadius: 6, border: '1px solid #cbd5e1' }} />
                    <input className="input" value={inst.theme_secondary || '#3f37c9'} onChange={(e) => setInst({ ...inst, theme_secondary: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label>Barra Superior (Inicio Gradiente)</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="color" value={inst.theme_topbar_start || '#9b59b6'} onChange={(e) => { const n = { ...inst, theme_topbar_start: e.target.value }; setInst(n); onConfigUpdate(n); }} style={{ width: 42, height: 34, padding: 2, borderRadius: 6, border: '1px solid #cbd5e1' }} />
                    <input className="input" value={inst.theme_topbar_start || '#9b59b6'} onChange={(e) => setInst({ ...inst, theme_topbar_start: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label>Barra Superior (Fin Gradiente)</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="color" value={inst.theme_topbar_end || '#8e44ad'} onChange={(e) => { const n = { ...inst, theme_topbar_end: e.target.value }; setInst(n); onConfigUpdate(n); }} style={{ width: 42, height: 34, padding: 2, borderRadius: 6, border: '1px solid #cbd5e1' }} />
                    <input className="input" value={inst.theme_topbar_end || '#8e44ad'} onChange={(e) => setInst({ ...inst, theme_topbar_end: e.target.value })} />
                  </div>
                </div>
              </div>
            </div>

            <button type="submit" className="btn btn-purple"><Save size={16} /> Guardar Identidad y Colores</button>
          </form>
        </div>
      )}

      <div className="panel">
        <h3 style={{ marginTop: 0 }}>Gestión de Cuenta ({user.username})</h3>
        <form onSubmit={saveAccount} className="form-grid" style={{ alignItems: 'end' }}>
          <div className="field"><label>Nombres</label><input className="input" value={account.firstname} onChange={(e) => setAccount({ ...account, firstname: e.target.value })} required /></div>
          <div className="field"><label>Apellidos</label><input className="input" value={account.lastname} onChange={(e) => setAccount({ ...account, lastname: e.target.value })} required /></div>
          <div className="field"><label>Correo Electrónico</label><input className="input" value={account.email} onChange={(e) => setAccount({ ...account, email: e.target.value })} /></div>
          <div className="field"><label>Teléfono</label><input className="input" value={account.phone} onChange={(e) => setAccount({ ...account, phone: e.target.value })} /></div>
          <div className="field"><label>Nueva Contraseña (opcional)</label><input type="password" className="input" value={account.password} onChange={(e) => setAccount({ ...account, password: e.target.value })} placeholder="Dejar vacío para mantener" /></div>
          <button type="submit" className="btn btn-primary"><Save size={16} /> Actualizar Cuenta</button>
        </form>
      </div>

      <div className="panel">
        <h3 style={{ marginTop: 0 }}>Registro Reciente de Auditoría (Mejora de Seguridad)</h3>
        <table className="data-table">
          <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Módulo</th><th>Detalle</th></tr></thead>
          <tbody>
            {audit.slice(0, 10).map((a) => (
              <tr key={a.id}><td>{a.created_at}</td><td>{a.username}</td><td><span className="badge badge-info">{a.accion}</span></td><td>{a.modulo}</td><td>{a.detalle}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

// 29. Gestión de Usuarios (Fixes HTTP 500 Fatal Error!)
export function GestionUsuariosModule({ onBack }) {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ username: '', password: '', role: 'DOCENTE', firstname: '', lastname: '', cargo: 'Docente', sede: 'Principal', email: '' });
  const [error, setError] = useState('');

  const load = async () => setUsers(await api(`/api/users?search=${encodeURIComponent(search)}`));
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api('/api/users', { method: 'POST', body: form });
      setForm({ username: '', password: '', role: 'DOCENTE', firstname: '', lastname: '', cargo: 'Docente', sede: 'Principal', email: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const resetPwd = async (u) => {
    const newPwd = prompt(`Nueva contraseña para ${u.display_name}:`, u.username);
    if (!newPwd) return;
    await api(`/api/users/${u.id}`, { method: 'PUT', body: { password: newPwd } });
    alert('Contraseña restablecida.');
  };

  return (
    <ModuleLayout title="Gestión de Usuarios y Roles" subtitle="Módulo reparado (en el sitio original devolvía HTTP 500): CRUD completo con contraseñas cifradas" onBack={onBack}>
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Crear Usuario</h3>
        {error && <div style={{ background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 8, marginBottom: 12 }}>{error}</div>}
        <form onSubmit={create} className="form-grid">
          <div className="field"><label>Usuario / Cédula</label><input className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required /></div>
          <div className="field"><label>Contraseña</label><input type="password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Por defecto = usuario" /></div>
          <div className="field">
            <label>Rol</label>
            <select className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="ADMIN">ADMIN</option>
              <option value="DIRECTIVO">DIRECTIVO</option>
              <option value="AUXILIAR">AUXILIAR</option>
              <option value="DOCENTE">DOCENTE</option>
              <option value="DOCENTE_APOYO">DOCENTE_APOYO</option>
              <option value="ESTUDIANTE">ESTUDIANTE</option>
            </select>
          </div>
          <div className="field"><label>Nombres</label><input className="input" value={form.firstname} onChange={(e) => setForm({ ...form, firstname: e.target.value })} required /></div>
          <div className="field"><label>Apellidos</label><input className="input" value={form.lastname} onChange={(e) => setForm({ ...form, lastname: e.target.value })} required /></div>
          <div className="field"><label>Cargo</label><input className="input" value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })} /></div>
          <div className="field">
            <label>Sede</label>
            <select className="select" value={form.sede} onChange={(e) => setForm({ ...form, sede: e.target.value })}>
              {SEDES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="field" style={{ justifyContent: 'flex-end' }}><button type="submit" className="btn btn-primary"><Plus size={16} /> Crear Usuario</button></div>
        </form>
      </div>

      <div className="panel">
        <div className="panel-header no-print">
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="input" style={{ width: 240 }} placeholder="Buscar usuario o nombre" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button className="btn btn-primary btn-sm" onClick={load}>Buscar</button>
          </div>
        </div>
        <table className="data-table">
          <thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Cargo</th><th>Sede</th><th>Estado</th><th className="no-print">Acciones</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><strong>{u.username}</strong></td>
                <td>{u.display_name}</td>
                <td><span className="badge badge-purple">{u.role}</span></td>
                <td>{u.cargo}</td>
                <td>{u.sede}</td>
                <td><span className={`badge ${u.active ? 'badge-success' : 'badge-danger'}`}>{u.active ? 'Activo' : 'Inactivo'}</span></td>
                <td className="no-print" style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-outline btn-sm" title="Restablecer clave" onClick={() => resetPwd(u)}><KeyRound size={14} /></button>
                  <button className="btn btn-warning btn-sm" onClick={async () => { await api(`/api/users/${u.id}`, { method: 'PUT', body: { active: !u.active } }); load(); }}>
                    {u.active ? 'Desactivar' : 'Activar'}
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={async () => { if (confirm(`¿Eliminar usuario ${u.username}?`)) { await api(`/api/users/${u.id}`, { method: 'DELETE' }); load(); } }}><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

// 30. Gestión de Estudiantes
export function GestionEstudiantesModule({ onBack }) {
  const [students, setStudents] = useState([]);
  const [filters, setFilters] = useState({ grado: '', grupo: '', search: '' });
  const [form, setForm] = useState({
    identificacion: '', nombre: '', apellido: '', anio_lectivo: '2026', grado: '6°', grupo: '01', especialidad: 'Académica', sede: 'SECUNDARIA',
    acudientes: [{ cc: '', nombre: '', celular: '' }],
  });

  const load = async () => {
    const q = new URLSearchParams(filters).toString();
    setStudents(await api(`/api/students?${q}`));
  };
  useEffect(() => { load(); }, [filters.grado, filters.grupo]);

  const create = async (e) => {
    e.preventDefault();
    await api('/api/students', { method: 'POST', body: form });
    setForm({ identificacion: '', nombre: '', apellido: '', anio_lectivo: '2026', grado: '6°', grupo: '01', especialidad: 'Académica', sede: 'SECUNDARIA', acudientes: [{ cc: '', nombre: '', celular: '' }] });
    load();
  };

  const handleCsvImport = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const text = await f.text();
    const lines = text.split(/\r?\n/).slice(1).filter(Boolean);
    const rows = lines.map((l) => {
      const [identificacion, nombre, apellido, grado, grupo, sede] = l.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      return { identificacion, nombre, apellido, grado, grupo, sede };
    });
    const res = await api('/api/students/import-csv', { method: 'POST', body: { rows } });
    alert(`Importados ${res.inserted} estudiantes nuevos.`);
    load();
  };

  return (
    <ModuleLayout
      title="Gestión de Estudiantes y Matrículas"
      subtitle="CRUD completo, múltiples acudientes dinámicos, importación y exportación CSV"
      onBack={onBack}
      actions={
        <button className="btn btn-success btn-sm" onClick={() => exportToCsv('estudiantes_inavi.csv', ['Identificación', 'Nombre', 'Apellido', 'Grado', 'Grupo', 'Sede', 'Estado'], students.map((s) => [s.identificacion, s.nombre, s.apellido, s.grado, s.grupo, s.sede, s.estado]))}>
          <Download size={15} /> Descargar CSV
        </button>
      }
    >
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Matricular Nuevo Estudiante</h3>
        <form onSubmit={create} className="form-grid">
          <div className="field"><label>Identificación</label><input className="input" value={form.identificacion} onChange={(e) => setForm({ ...form, identificacion: e.target.value })} required /></div>
          <div className="field"><label>Nombres</label><input className="input" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required /></div>
          <div className="field"><label>Apellidos</label><input className="input" value={form.apellido} onChange={(e) => setForm({ ...form, apellido: e.target.value })} required /></div>
          <div className="field">
            <label>Grado</label>
            <select className="select" value={form.grado} onChange={(e) => setForm({ ...form, grado: e.target.value })}>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Grupo</label>
            <select className="select" value={form.grupo} onChange={(e) => setForm({ ...form, grupo: e.target.value })}>
              {GRUPOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Sede</label>
            <select className="select" value={form.sede} onChange={(e) => setForm({ ...form, sede: e.target.value })}>
              {SEDES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Acudientes</label>
            {form.acudientes.map((ac, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr 1fr auto', gap: 8, marginBottom: 6 }}>
                <input className="input" placeholder="Cédula acudiente" value={ac.cc} onChange={(e) => { const n = [...form.acudientes]; n[idx].cc = e.target.value; setForm({ ...form, acudientes: n }); }} />
                <input className="input" placeholder="Nombre acudiente" value={ac.nombre} onChange={(e) => { const n = [...form.acudientes]; n[idx].nombre = e.target.value; setForm({ ...form, acudientes: n }); }} />
                <input className="input" placeholder="Celular" value={ac.celular} onChange={(e) => { const n = [...form.acudientes]; n[idx].celular = e.target.value; setForm({ ...form, acudientes: n }); }} />
                {idx === form.acudientes.length - 1 && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setForm({ ...form, acudientes: [...form.acudientes, { cc: '', nombre: '', celular: '' }] })}>+ Acudiente</button>
                )}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', gridColumn: '1 / -1', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary"><Plus size={16} /> Guardar Estudiante</button>
            <label className="btn btn-outline" style={{ cursor: 'pointer' }}>
              Importar CSV (id,nombre,apellido,grado,grupo,sede)
              <input type="file" accept=".csv" style={{ display: 'none' }} onChange={handleCsvImport} />
            </label>
          </div>
        </form>
      </div>

      <div className="panel">
        <div className="panel-header no-print">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input className="input" style={{ width: 220 }} placeholder="Buscar identificación o nombre" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
            <select className="select" style={{ width: 160 }} value={filters.grado} onChange={(e) => setFilters({ ...filters, grado: e.target.value })}>
              <option value="">Todos los grados</option>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <button className="btn btn-primary btn-sm" onClick={load}>Filtrar</button>
          </div>
        </div>
        <table className="data-table">
          <thead><tr><th>ID</th><th>Identificación</th><th>Nombre Completo</th><th>Grado/Grupo</th><th>Sede</th><th>Acudientes</th><th>Estado</th><th className="no-print"></th></tr></thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.id}>
                <td>{s.id}</td>
                <td><strong>{s.identificacion}</strong></td>
                <td>{s.nombre} {s.apellido}</td>
                <td>{s.grado} - {s.grupo}</td>
                <td>{s.sede}</td>
                <td>{(s.acudientes || []).map((a) => `${a.nombre} (${a.celular})`).join(', ') || '—'}</td>
                <td><span className="badge badge-success">{s.estado}</span></td>
                <td className="no-print"><button className="btn btn-danger btn-sm" onClick={async () => { await api(`/api/students/${s.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModuleLayout>
  );
}

// 31. Proceso Electoral (Fixes empty grade row & 0 enabled voters!)
export function ProcesoElectoralModule({ onBack }) {
  const [elections, setElections] = useState([]);
  const [selected, setSelected] = useState(null);
  const [elForm, setElForm] = useState({ titulo: '', cargo: 'Representante Estudiantil', fecha_inicio: '2026-12-16', fecha_fin: '2026-12-20' });
  const [candForm, setCandForm] = useState({ nombre: '', grado: '11°', tarjeton_num: '03', propuesta: '' });
  const [voteGrade, setVoteGrade] = useState('10° - 11°');

  const load = async () => {
    const data = await api('/api/elections');
    setElections(data);
    if (data.length) {
      setSelected((prev) => data.find((d) => d.id === prev?.id) || data[0]);
    }
  };
  useEffect(() => { load(); }, []);

  const totalVotes = (el) => el.candidates.reduce((a, c) => a + c.votos, 0);

  return (
    <ModuleLayout title="Proceso Electoral Escolar" subtitle="Tarjetones, votación en vivo y participación normalizada por grado" onBack={onBack}>
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Crear Nueva Elección</h3>
        <form onSubmit={async (e) => { e.preventDefault(); await api('/api/elections', { method: 'POST', body: elForm }); setElForm({ titulo: '', cargo: 'Representante Estudiantil', fecha_inicio: '2026-12-16', fecha_fin: '2026-12-20' }); load(); }} className="form-grid" style={{ alignItems: 'end' }}>
          <div className="field"><label>Título</label><input className="input" value={elForm.titulo} onChange={(e) => setElForm({ ...elForm, titulo: e.target.value })} required /></div>
          <div className="field"><label>Cargo</label><input className="input" value={elForm.cargo} onChange={(e) => setElForm({ ...elForm, cargo: e.target.value })} required /></div>
          <div className="field"><label>Inicio</label><input type="date" className="input" value={elForm.fecha_inicio} onChange={(e) => setElForm({ ...elForm, fecha_inicio: e.target.value })} /></div>
          <div className="field"><label>Fin</label><input type="date" className="input" value={elForm.fecha_fin} onChange={(e) => setElForm({ ...elForm, fecha_fin: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary"><Plus size={16} /> Crear Elección</button>
        </form>
      </div>

      <div className="tabs-bar no-print">
        {elections.map((el) => (
          <button key={el.id} className={`tab-btn ${selected?.id === el.id ? 'active' : ''}`} onClick={() => setSelected(el)}>
            {el.titulo} ({el.estado})
          </button>
        ))}
      </div>

      {selected && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card"><span className="kpi-label">Estado</span><span className="kpi-value" style={{ fontSize: '1.2rem' }}>{selected.estado}</span></div>
            <div className="kpi-card"><span className="kpi-label">Votos Emitidos</span><span className="kpi-value">{totalVotes(selected)}</span></div>
            <div className="kpi-card"><span className="kpi-label">Habilitados</span><span className="kpi-value">{selected.total_habilitados}</span></div>
            <div className="kpi-card">
              <span className="kpi-label">Participación</span>
              <span className="kpi-value" style={{ color: '#16a34a' }}>
                {((totalVotes(selected) / Math.max(1, selected.total_habilitados)) * 100).toFixed(1)}%
              </span>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h3 style={{ margin: 0 }}>Tarjetón Electoral — {selected.titulo}</h3>
              <div className="no-print" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <select className="select" style={{ width: 150 }} value={voteGrade} onChange={(e) => setVoteGrade(e.target.value)}>
                  {selected.grade_stats.map((gs) => <option key={gs.id} value={gs.grado}>{gs.grado}</option>)}
                </select>
                <button className="btn btn-outline btn-sm" onClick={async () => { await api(`/api/elections/${selected.id}/toggle`, { method: 'PUT' }); load(); }}>
                  Cambiar Estado
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, marginBottom: 18 }}>
              {selected.candidates.map((c) => {
                const tv = Math.max(1, totalVotes(selected));
                const pct = ((c.votos / tv) * 100).toFixed(1);
                return (
                  <div key={c.id} style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: 14, background: '#f8fafc' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="badge badge-purple">Tarjetón #{c.tarjeton_num}</span>
                      <strong>{c.votos} votos ({pct}%)</strong>
                    </div>
                    <h4 style={{ margin: '10px 0 4px' }}>{c.nombre}</h4>
                    <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: 8 }}>Grado: {c.grado}</div>
                    <p style={{ fontSize: '0.82rem', minHeight: 36 }}>{c.propuesta}</p>
                    <div style={{ height: 8, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden', marginBottom: 10 }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: '#4361ee' }} />
                    </div>
                    {selected.estado === 'Activa' && (
                      <button className="btn btn-primary btn-sm no-print" style={{ width: '100%' }} onClick={async () => { await api(`/api/elections/${selected.id}/vote`, { method: 'POST', body: { candidate_id: c.id, grado_grupo: voteGrade } }); load(); }}>
                        <Vote size={14} /> Registrar Voto
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <h4>Participación por Grado (Datos Censales Corregidos)</h4>
            <table className="data-table">
              <thead><tr><th>Grupo de Grados</th><th>Habilitados</th><th>Votos Emitidos</th><th>Participación</th></tr></thead>
              <tbody>
                {selected.grade_stats.map((gs) => (
                  <tr key={gs.id}>
                    <td><strong>{gs.grado}</strong></td>
                    <td>{gs.habilitados}</td>
                    <td>{gs.votos_emitidos}</td>
                    <td><span className="badge badge-success">{((gs.votos_emitidos / Math.max(1, gs.habilitados)) * 100).toFixed(1)}%</span></td>
                  </tr>
                ))}
              </tbody>
            </table>

            <form onSubmit={async (e) => { e.preventDefault(); await api(`/api/elections/${selected.id}/candidates`, { method: 'POST', body: candForm }); setCandForm({ nombre: '', grado: '11°', tarjeton_num: '04', propuesta: '' }); load(); }} className="form-grid no-print" style={{ marginTop: 18, alignItems: 'end' }}>
              <div className="field"><label>Nuevo Candidato</label><input className="input" value={candForm.nombre} onChange={(e) => setCandForm({ ...candForm, nombre: e.target.value })} required /></div>
              <div className="field"><label>Grado</label><input className="input" value={candForm.grado} onChange={(e) => setCandForm({ ...candForm, grado: e.target.value })} /></div>
              <div className="field"><label>Tarjetón #</label><input className="input" value={candForm.tarjeton_num} onChange={(e) => setCandForm({ ...candForm, tarjeton_num: e.target.value })} /></div>
              <div className="field"><label>Propuesta</label><input className="input" value={candForm.propuesta} onChange={(e) => setCandForm({ ...candForm, propuesta: e.target.value })} /></div>
              <button type="submit" className="btn btn-outline"><Plus size={16} /> Agregar Candidato</button>
            </form>
          </div>
        </>
      )}
    </ModuleLayout>
  );
}

// 32. Misión Excelencia (ICFES)
export function MisionExcelenciaModule({ onBack }) {
  const [data, setData] = useState({ questions: [], exams: [], results: [] });
  const [tab, setTab] = useState('banco');
  const [qForm, setQForm] = useState({ area: 'Matemáticas', competencia: 'Formulación y Ejecución', grado: '11°', enunciado: '', opcion_a: '', opcion_b: '', opcion_c: '', opcion_d: '', respuesta_correcta: 'A' });
  const [activeExam, setActiveExam] = useState(null);
  const [answers, setAnswers] = useState({});

  const load = async () => setData(await api('/api/icfes'));
  useEffect(() => { load(); }, []);

  const submitExam = async () => {
    const res = await api(`/api/icfes/exams/${activeExam.id}/submit`, { method: 'POST', body: { answers } });
    alert(`Prueba calificada: ${res.puntaje} / ${res.total} aciertos.`);
    setActiveExam(null);
    setAnswers({});
    setTab('resultados');
    load();
  };

  return (
    <ModuleLayout title="Simulacro de Preguntas — Evaluaciones Tipo ICFES" subtitle="Banco de preguntas, simulacros interactivos y resultados" onBack={onBack}>
      <div className="tabs-bar no-print">
        <button className={`tab-btn ${tab === 'banco' ? 'active' : ''}`} onClick={() => setTab('banco')}>Banco de Preguntas ({data.questions.length})</button>
        <button className={`tab-btn ${tab === 'pruebas' ? 'active' : ''}`} onClick={() => setTab('pruebas')}>Pruebas y Simulacros ({data.exams.length})</button>
        <button className={`tab-btn ${tab === 'resultados' ? 'active' : ''}`} onClick={() => setTab('resultados')}>Resultados ({data.results.length})</button>
      </div>

      {tab === 'banco' && (
        <>
          <div className="panel no-print">
            <h3 style={{ marginTop: 0 }}>Crear Pregunta Tipo ICFES</h3>
            <form onSubmit={async (e) => { e.preventDefault(); await api('/api/icfes/questions', { method: 'POST', body: qForm }); setQForm({ ...qForm, enunciado: '', opcion_a: '', opcion_b: '', opcion_c: '', opcion_d: '' }); load(); }} className="form-grid">
              <div className="field"><label>Área</label><input className="input" value={qForm.area} onChange={(e) => setQForm({ ...qForm, area: e.target.value })} required /></div>
              <div className="field"><label>Competencia</label><input className="input" value={qForm.competencia} onChange={(e) => setQForm({ ...qForm, competencia: e.target.value })} required /></div>
              <div className="field"><label>Respuesta Correcta</label><select className="select" value={qForm.respuesta_correcta} onChange={(e) => setQForm({ ...qForm, respuesta_correcta: e.target.value })}><option>A</option><option>B</option><option>C</option><option>D</option></select></div>
              <div className="field" style={{ gridColumn: '1 / -1' }}><label>Enunciado</label><textarea className="textarea" rows={2} value={qForm.enunciado} onChange={(e) => setQForm({ ...qForm, enunciado: e.target.value })} required /></div>
              <div className="field"><label>Opción A</label><input className="input" value={qForm.opcion_a} onChange={(e) => setQForm({ ...qForm, opcion_a: e.target.value })} required /></div>
              <div className="field"><label>Opción B</label><input className="input" value={qForm.opcion_b} onChange={(e) => setQForm({ ...qForm, opcion_b: e.target.value })} required /></div>
              <div className="field"><label>Opción C</label><input className="input" value={qForm.opcion_c} onChange={(e) => setQForm({ ...qForm, opcion_c: e.target.value })} required /></div>
              <div className="field"><label>Opción D</label><input className="input" value={qForm.opcion_d} onChange={(e) => setQForm({ ...qForm, opcion_d: e.target.value })} required /></div>
              <div><button type="submit" className="btn btn-primary"><Plus size={16} /> Guardar Pregunta</button></div>
            </form>
          </div>
          <div className="panel">
            {data.questions.map((q) => (
              <div key={q.id} style={{ padding: '12px 0', borderBottom: '1px solid #e2e8f0' }}>
                <div><span className="badge badge-purple">{q.area}</span> <span className="badge badge-info">{q.competencia}</span></div>
                <p style={{ fontWeight: 600, margin: '8px 0' }}>{q.id}. {q.enunciado}</p>
                <div style={{ fontSize: '0.84rem', color: '#475569' }}>A) {q.opcion_a} · B) {q.opcion_b} · C) {q.opcion_c} · D) {q.opcion_d} · <strong>Clave: {q.respuesta_correcta}</strong></div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'pruebas' && (
        <div className="panel">
          {data.exams.map((ex) => (
            <div key={ex.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, border: '1px solid #e2e8f0', borderRadius: 10, marginBottom: 10 }}>
              <div>
                <strong>{ex.titulo}</strong>
                <div style={{ fontSize: '0.82rem', color: '#64748b' }}>{ex.area} · Grado {ex.grado} · {ex.question_ids.length} preguntas · {ex.duracion_min} min</div>
              </div>
              <button className="btn btn-purple btn-sm" onClick={() => setActiveExam(ex)}><Sparkles size={14} /> Presentar Simulacro</button>
            </div>
          ))}
        </div>
      )}

      {tab === 'resultados' && (
        <div className="panel">
          <table className="data-table">
            <thead><tr><th>Prueba</th><th>Estudiante</th><th>Identificación</th><th>Puntaje</th><th>Fecha</th></tr></thead>
            <tbody>
              {data.results.map((r) => (
                <tr key={r.id}><td>{r.exam_titulo}</td><td><strong>{r.estudiante_nombre}</strong></td><td>{r.identificacion}</td><td><span className="badge badge-success">{r.puntaje} / {r.total_preguntas}</span></td><td>{r.fecha}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeExam && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="panel-header">
              <h3 style={{ margin: 0 }}>{activeExam.titulo}</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setActiveExam(null)}>Cerrar</button>
            </div>
            {data.questions.filter((q) => activeExam.question_ids.includes(q.id)).map((q) => (
              <div key={q.id} style={{ marginBottom: 16 }}>
                <p style={{ fontWeight: 600 }}>{q.enunciado}</p>
                {['A', 'B', 'C', 'D'].map((opt) => (
                  <label key={opt} style={{ display: 'block', padding: '4px 0', cursor: 'pointer' }}>
                    <input type="radio" name={`q_${q.id}`} checked={answers[q.id] === opt} onChange={() => setAnswers({ ...answers, [q.id]: opt })} />{' '}
                    <strong>{opt})</strong> {q[`opcion_${opt.toLowerCase()}`]}
                  </label>
                ))}
              </div>
            ))}
            <button className="btn btn-success" onClick={submitExam}>Finalizar y Calificar</button>
          </div>
        </div>
      )}
    </ModuleLayout>
  );
}

// 33. Solicitudes de Cupo (With MEN/SIMAT Document Validation Modal!)
export function SolicitudesCupoModule({ onBack, refreshSummary }) {
  const [rows, setRows] = useState([]);
  const [filters, setFilters] = useState({ nombre: '', estado: '', grado: '' });
  const [form, setForm] = useState({ estudiante: '', documento: '', grado: '6°', acudiente: '', telefono: '', tiene_boletin: true, observaciones: '' });
  const [reviewTarget, setReviewTarget] = useState(null); // { row, checklist, summary }

  const load = async (f = filters) => {
    const q = new URLSearchParams(f).toString();
    setRows(await api(`/api/enrollment/requests-enriched?${q}`));
    refreshSummary?.();
  };
  useEffect(() => { load(); }, []);

  const openReview = async (row) => {
    const data = await api(`/api/enrollment/documents/${encodeURIComponent(row.documento)}`);
    setReviewTarget({ row, checklist: data.checklist, summary: data.summary });
  };

  const reviewDoc = async (docId, estado) => {
    const observacion = estado === 'Rechazado'
      ? (prompt('Motivo del rechazo (visible para el aspirante/acudiente):', 'Documento ilegible o incompleto.') ?? '')
      : 'Documento verificado correctamente.';
    const res = await api(`/api/enrollment/documents/${docId}/review`, { method: 'PUT', body: { estado, observacion } });
    setReviewTarget((prev) => ({ ...prev, checklist: res.checklist, summary: res.summary }));
    load();
  };

  const limpiarFiltros = () => {
    const empty = { nombre: '', estado: '', grado: '' };
    setFilters(empty);
    load(empty);
  };

  return (
    <ModuleLayout title="Admisiones y Solicitudes de Cupo" subtitle="Validación de documentos oficiales MEN/SIMAT, aprobación y matrícula automática" onBack={onBack}>
      <div className="panel no-print">
        <h3 style={{ marginTop: 0 }}>Nueva Solicitud de Cupo</h3>
        <form onSubmit={async (e) => { e.preventDefault(); await api('/api/cupos', { method: 'POST', body: form }); setForm({ estudiante: '', documento: '', grado: '6°', acudiente: '', telefono: '', tiene_boletin: true, observaciones: '' }); load(); }} className="form-grid">
          <div className="field"><label>Estudiante</label><input className="input" value={form.estudiante} onChange={(e) => setForm({ ...form, estudiante: e.target.value })} required /></div>
          <div className="field"><label>Documento</label><input className="input" value={form.documento} onChange={(e) => setForm({ ...form, documento: e.target.value })} required /></div>
          <div className="field">
            <label>Grado Solicitado</label>
            <select className="select" value={form.grado} onChange={(e) => setForm({ ...form, grado: e.target.value })}>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="field"><label>Acudiente</label><input className="input" value={form.acudiente} onChange={(e) => setForm({ ...form, acudiente: e.target.value })} required /></div>
          <div className="field"><label>Teléfono</label><input className="input" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} required /></div>
          <div className="field"><label>Observaciones</label><input className="input" value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} /></div>
          <div className="field" style={{ justifyContent: 'flex-end' }}><button type="submit" className="btn btn-primary"><Plus size={16} /> Registrar Solicitud</button></div>
        </form>
      </div>

      <div className="panel">
        <div className="panel-header no-print">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input className="input" style={{ width: 200 }} placeholder="Nombre o documento" value={filters.nombre} onChange={(e) => setFilters({ ...filters, nombre: e.target.value })} />
            <select className="select" style={{ width: 140 }} value={filters.estado} onChange={(e) => setFilters({ ...filters, estado: e.target.value })}>
              <option value="">Todos los estados</option>
              <option>Pendiente</option><option>Aprobado</option><option>Rechazado</option>
            </select>
            <select className="select" style={{ width: 140 }} value={filters.grado} onChange={(e) => setFilters({ ...filters, grado: e.target.value })}>
              <option value="">Todos los grados</option>
              {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <button className="btn btn-primary btn-sm" onClick={() => load()}>Filtrar</button>
            <button className="btn btn-outline btn-sm" onClick={limpiarFiltros}><RotateCcw size={14} /> Limpiar</button>
          </div>
        </div>
        <table className="data-table">
          <thead><tr><th>ID</th><th>Estudiante</th><th>Documento</th><th>Grado</th><th>Docs Oblig.</th><th>Estado</th><th className="no-print">Acciones</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const ds = r.docSummary || { uploadedRequired: 0, approvedRequired: 0, totalRequired: 7 };
              return (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  <td><strong>{r.estudiante}</strong><br /><span style={{ fontSize: '0.76rem', color: '#64748b' }}>Acud: {r.acudiente} ({r.telefono})</span></td>
                  <td>{r.documento}</td>
                  <td>{r.grado}</td>
                  <td>
                    <span className={`badge ${ds.allRequiredApproved ? 'badge-success' : ds.uploadedRequired > 0 ? 'badge-warning' : 'badge-info'}`}>
                      {ds.approvedRequired}/{ds.totalRequired} aprob. ({ds.uploadedRequired} sub.)
                    </span>
                  </td>
                  <td><span className={`badge ${r.estado === 'Aprobado' ? 'badge-success' : r.estado === 'Rechazado' ? 'badge-danger' : 'badge-warning'}`}>{r.estado}</span></td>
                  <td className="no-print" style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    <button className="btn btn-purple btn-sm" onClick={() => openReview(r)}>Validar Docs</button>
                    {r.estado !== 'Aprobado' && (
                      <button
                        className="btn btn-success btn-sm"
                        title="Aprobar, Matricular en Estudiantes y Crear Cuenta Portal"
                        onClick={async () => {
                          if (!ds.allRequiredApproved && !confirm(`Solo hay ${ds.approvedRequired}/${ds.totalRequired} documentos obligatorios aprobados. ¿Deseas matricular de todas formas?`)) return;
                          const res = await api(`/api/cupos/${r.id}/enroll`, { method: 'POST', body: { grupo: '01', sede: 'Principal' } });
                          alert(`Cupo aprobado y estudiante matriculado. Cuenta creada con usuario y clave: ${res.username}`);
                          load();
                        }}
                      >
                        <Check size={14} /> Matricular
                      </button>
                    )}
                    <button className="btn btn-warning btn-sm" title="Rechazar" onClick={async () => { await api(`/api/cupos/${r.id}/status`, { method: 'PUT', body: { estado: 'Rechazado' } }); load(); }}><XCircle size={14} /></button>
                    <button className="btn btn-danger btn-sm" title="Eliminar" onClick={async () => { await api(`/api/cupos/${r.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={14} /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {reviewTarget && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 880 }}>
            <div className="panel-header">
              <div>
                <h3 style={{ margin: 0 }}>Validación Documental — {reviewTarget.row.estudiante}</h3>
                <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                  Doc. {reviewTarget.row.documento} · Obligatorios aprobados: {reviewTarget.summary.approvedRequired}/{reviewTarget.summary.totalRequired}
                </div>
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => setReviewTarget(null)}>Cerrar</button>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Documento</th><th>Archivo</th><th>Estado</th><th>Observación</th><th>Validación</th></tr></thead>
                <tbody>
                  {reviewTarget.checklist.map((item) => (
                    <tr key={item.key}>
                      <td><strong>{item.label}</strong> {item.obligatorio && <span style={{ color: '#dc2626' }}>*</span>}</td>
                      <td>
                        {item.uploaded ? (
                          <a href={`/api/enrollment/documents/file/${item.uploaded.id}/download`} target="_blank" rel="noreferrer" style={{ color: '#4361ee', fontWeight: 600 }}>
                            {item.uploaded.original_name}
                          </a>
                        ) : 'Sin subir'}
                      </td>
                      <td><span className={`badge ${item.estado === 'Aprobado' ? 'badge-success' : item.estado === 'Rechazado' ? 'badge-danger' : item.estado === 'Pendiente' ? 'badge-warning' : 'badge-info'}`}>{item.estado}</span></td>
                      <td style={{ fontSize: '0.8rem' }}>{item.uploaded?.observacion || '—'}</td>
                      <td style={{ display: 'flex', gap: 5 }}>
                        {item.uploaded && (
                          <>
                            <button className="btn btn-success btn-sm" onClick={() => reviewDoc(item.uploaded.id, 'Aprobado')}><Check size={13} /></button>
                            <button className="btn btn-danger btn-sm" onClick={() => reviewDoc(item.uploaded.id, 'Rechazado')}><XCircle size={13} /></button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </ModuleLayout>
  );
}
