import React, { useState, useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import {
  Printer, Save, Upload, CheckSquare, Square, Search, Palette, CreditCard, Eye, X
} from 'lucide-react';
import { api } from '../api';
import { ModuleLayout } from '../components/ModuleLayout';
import { SchoolCrest } from '../components/SchoolCrest';
import { GRADOS_NORMALIZADOS, GRUPOS, SEDES } from '../constants/modules';

// Industry-standard Code 128 barcode (JsBarcode) encoding the exact student identity number.
// No duplicate text underneath since the ID is already shown in the blue "ID:" bar above.
function StudentBarcode({ code = '1098765432', height = 42, printScale = false }) {
  const svgRef = useRef(null);
  const clean = String(code || '0000').replace(/[^0-9A-Za-z-]/g, '') || '0000';

  useEffect(() => {
    if (!svgRef.current) return;
    try {
      JsBarcode(svgRef.current, clean, {
        format: 'CODE128',
        displayValue: false,
        lineColor: '#000000',
        background: '#ffffff',
        width: 2,
        height,
        margin: 8,
      });
    } catch (err) {
      console.error('Barcode error:', err);
    }
  }, [clean, height]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', background: '#fff' }}>
      <svg
        ref={svgRef}
        aria-label={`Código de barras ${clean}`}
        style={{
          display: 'block',
          maxWidth: '100%',
          height: printScale ? '11.5mm' : 46,
          width: 'auto',
          shapeRendering: 'crispEdges',
        }}
      />
    </div>
  );
}

function splitInstitutionName(name = 'Instituto Académico Victoria – INAVI') {
  const words = String(name).trim().split(/\s+/);
  if (words.length <= 2) return [words[0] || '', words.slice(1).join(' ')];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

function getInitials(nombre = '', apellido = '') {
  return `${(nombre[0] || '')}${(apellido[0] || '')}`.toUpperCase() || 'E';
}

export function CarnetCard({ student, cfg, side = 'front', printScale = false }) {
  const isHoriz = cfg.carnet_orientation !== 'vertical';
  // Exact CR80 ISO/IEC 7810 ID-1 physical size (85.6mm x 54mm)
  const styleSize = printScale
    ? isHoriz
      ? { width: '85.6mm', height: '54mm' }
      : { width: '54mm', height: '85.6mm' }
    : isHoriz
      ? { width: 408, height: 258 }
      : { width: 258, height: 408 };

  const blueBar = cfg.carnet_primary || '#0f96c4';
  const greenStripe = cfg.carnet_secondary || '#55b844';
  const idBarColor = cfg.carnet_accent || blueBar;
  const bgStyle =
    cfg.carnet_bg_mode === 'custom' && cfg.carnet_bg_url
      ? { backgroundImage: `url(${cfg.carnet_bg_url})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundColor: '#ffffff' }
      : cfg.carnet_bg_mode === 'gradient'
        ? { background: `linear-gradient(155deg, #ffffff 0%, #f0f9ff 72%, ${blueBar}18 100%)` }
        : { background: '#ffffff' };

  const guardian = (student.acudientes && student.acudientes[0]) || null;
  const [namePart1, namePart2] = splitInstitutionName(cfg.institution_name);
  const scale = isHoriz ? (printScale ? 0.793 : 1) : (printScale ? 0.793 : 1);

  if (side === 'back') {
    return (
      <div
        className="carnet-card"
        style={{
          ...styleSize,
          borderRadius: printScale ? '2.5mm' : 8,
          border: '1px solid #cbd5e1',
          background: '#fff',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
          position: 'relative',
          color: '#1e293b',
          fontFamily: "'Poppins', 'Inter', 'Segoe UI', sans-serif",
        }}
      >
        <div>
          <div style={{ height: printScale ? '3mm' : 11, background: greenStripe }} />
          <div style={{ background: blueBar, color: '#fff', padding: printScale ? '2mm 4mm' : '8px 14px', textAlign: 'center' }}>
            <div style={{ fontSize: printScale ? '7pt' : '0.78rem', fontWeight: 800, letterSpacing: '0.02em' }}>
              {cfg.institution_name}
            </div>
            {cfg.carnet_show_dane === '1' && (
              <div style={{ fontSize: printScale ? '5pt' : '0.58rem', opacity: 0.94 }}>
                {cfg.institution_dane ? `DANE ${cfg.institution_dane}` : ''} {cfg.institution_nit ? `· NIT ${cfg.institution_nit}` : ''}
              </div>
            )}
          </div>
        </div>

        <div style={{ padding: printScale ? '2.5mm 4mm' : '10px 16px', textAlign: 'center', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: printScale ? '1.5mm' : 6 }}>
          <div style={{ fontSize: printScale ? '5.6pt' : '0.62rem', lineHeight: 1.4, color: '#334155' }}>
            {cfg.carnet_back_text}
          </div>
          {cfg.carnet_show_guardian === '1' && guardian && (
            <div style={{ fontSize: printScale ? '5.6pt' : '0.6rem', background: '#f1f5f9', padding: printScale ? '1mm 2mm' : '4px 10px', borderRadius: 4, fontWeight: 700, color: '#0f172a' }}>
              {cfg.carnet_emergency_label}: {guardian.nombre} · {guardian.celular}
            </div>
          )}
          <div style={{ marginTop: printScale ? '1mm' : 4 }}>
            <div style={{ height: printScale ? '7.5mm' : 28, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
              {cfg.rector?.signature_data && (
                <img src={cfg.rector.signature_data} alt="Firma Rector" style={{ maxHeight: printScale ? '7mm' : 26, maxWidth: printScale ? '28mm' : 100, objectFit: 'contain' }} />
              )}
            </div>
            <div style={{ borderTop: '1px solid #334155', width: '58%', margin: '0 auto 2px' }} />
            <div style={{ fontSize: printScale ? '5.6pt' : '0.62rem', fontWeight: 700 }}>{cfg.rector?.display_name || 'RECTOR(A) INSTITUCIONAL'}</div>
            <div style={{ fontSize: printScale ? '4.8pt' : '0.52rem', color: '#64748b' }}>Rectoría · {cfg.institution_city}</div>
          </div>
        </div>

        <div style={{ background: blueBar, color: '#fff', padding: printScale ? '1.2mm 3mm' : '5px 10px', textAlign: 'center', fontSize: printScale ? '4.6pt' : '0.52rem', fontWeight: 600 }}>
          {cfg.contact_line || cfg.institution_city}
        </div>
      </div>
    );
  }

  // Exact horizontal layout faithful to Carnet/Carnet.svg!
  if (isHoriz) {
    return (
      <div
        className="carnet-card"
        style={{
          ...styleSize,
          ...bgStyle,
          borderRadius: printScale ? '2.5mm' : 6,
          border: '1px solid #cbd5e1',
          overflow: 'hidden',
          position: 'relative',
          boxSizing: 'border-box',
          color: '#0f172a',
          fontFamily: "'Poppins', 'Inter', 'Segoe UI', sans-serif",
        }}
      >
        {/* TOP HEADER LEFT: LOGO + Split-color Institution Name + Lema */}
        <div
          style={{
            position: 'absolute',
            top: '5%',
            left: '3%',
            width: '62%',
            height: '33%',
            display: 'flex',
            alignItems: 'center',
            gap: printScale ? '2mm' : 8,
          }}
        >
          {cfg.carnet_show_logo === '1' && (
            <SchoolCrest size={printScale ? 44 : 56} logoUrl={cfg.logoUrl} alt="Logo" />
          )}
          <div style={{ flex: 1, minWidth: 0, textAlign: 'center', lineHeight: 1.15 }}>
            <div style={{ fontSize: printScale ? '8.5pt' : '1.02rem', fontWeight: 700, wordBreak: 'break-word' }}>
              <span style={{ color: blueBar }}>{namePart1}</span>
              {namePart2 && <span style={{ color: greenStripe }}> {namePart2}</span>}
            </div>
            <div style={{ fontSize: printScale ? '5.2pt' : '0.62rem', fontWeight: 600, color: '#1e293b', marginTop: 2 }}>
              {cfg.carnet_title}
            </div>
          </div>
        </div>

        {/* FULL-WIDTH MIDDLE GREEN STRIPE (runs behind student photo) */}
        <div
          style={{
            position: 'absolute',
            top: '40%',
            left: 0,
            right: 0,
            height: '5.5%',
            background: greenStripe,
            zIndex: 1,
          }}
        />

        {/* FULL-WIDTH MIDDLE CYAN-BLUE RIBBON: NOMBRE Y APELLIDOS + RH */}
        <div
          style={{
            position: 'absolute',
            top: '45.5%',
            left: 0,
            right: 0,
            height: '13.5%',
            background: blueBar,
            zIndex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'flex-start',
            textAlign: 'left',
            paddingLeft: '7%',
            paddingRight: '35%',
            color: '#ffffff',
            lineHeight: 1.18,
          }}
        >
          <div
            style={{
              width: '100%',
              textAlign: 'left',
              fontSize: printScale ? '7.8pt' : '0.92rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {student.nombre} {student.apellido}
          </div>
          <div style={{ width: '100%', textAlign: 'left', fontSize: printScale ? '6.2pt' : '0.72rem', fontWeight: 700, display: 'flex', justifyContent: 'flex-start', gap: 10 }}>
            {cfg.carnet_show_rh === '1' && <span>RH: {student.rh || 'O+'}</span>}
            {cfg.carnet_show_grade === '1' && <span>GRADO: {student.grado}-{student.grupo}</span>}
          </div>
        </div>

        {/* STUDENT PHOTO (Tall rectangle on right overlapping BOTH stripes, exactly like Carnet.svg!) */}
        {cfg.carnet_show_photo === '1' && (
          <div
            style={{
              position: 'absolute',
              top: '5%',
              right: '6%',
              width: '27%',
              height: '55.5%',
              background: '#ffffff',
              border: '1.5px solid #94a3b8',
              boxSizing: 'border-box',
              zIndex: 3,
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: printScale ? '14pt' : '1.6rem',
              fontWeight: 800,
              color: blueBar,
            }}
          >
            {student.foto_url ? (
              <img src={student.foto_url} alt={student.nombre} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              getInitials(student.nombre, student.apellido)
            )}
          </div>
        )}

        {/* BOTTOM-LEFT: Blue ID bar + Linear Barcode */}
        <div
          style={{
            position: 'absolute',
            top: '62.5%',
            left: '6%',
            width: '61%',
            height: '33%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          {cfg.carnet_show_doc === '1' && (
            <div
              style={{
                background: idBarColor,
                color: '#ffffff',
                padding: printScale ? '1.3mm 2.5mm' : '5px 10px',
                fontSize: printScale ? '7.5pt' : '0.88rem',
                fontWeight: 800,
                letterSpacing: '0.02em',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>ID: {student.identificacion}</span>
              {cfg.carnet_show_sede === '1' && (
                <span style={{ fontSize: printScale ? '5pt' : '0.56rem', fontWeight: 700, opacity: 0.92 }}>
                  {student.sede}
                </span>
              )}
            </div>
          )}

          {cfg.carnet_show_qr === '1' && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, paddingTop: printScale ? '1.5mm' : 6 }}>
              <StudentBarcode
                code={student.identificacion}
                height={42}
                printScale={printScale}
              />
            </div>
          )}
        </div>

        {/* BOTTOM-RIGHT: VIGENCIA + DATOS DE CONTACTO DEL COLEGIO (under the photo) */}
        <div
          style={{
            position: 'absolute',
            top: '66%',
            right: '3%',
            width: '30%',
            height: '29%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            textAlign: 'center',
            lineHeight: 1.25,
            color: '#111827',
          }}
        >
          <div style={{ fontSize: printScale ? '5.4pt' : '0.62rem', fontWeight: 800, marginBottom: printScale ? '1mm' : 4 }}>
            {cfg.carnet_vigencia}
          </div>
          <div style={{ fontSize: printScale ? '4.8pt' : '0.54rem', fontWeight: 700 }}>
            {cfg.institution_city}
          </div>
          {cfg.contact_line && (
            <div style={{ fontSize: printScale ? '4.2pt' : '0.47rem', color: '#334155', marginTop: 1, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }}>
              {cfg.contact_line}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Vertical CR80 layout (54mm x 85.6mm) preserving the exact same visual language
  return (
    <div
      className="carnet-card"
      style={{
        ...styleSize,
        ...bgStyle,
        borderRadius: printScale ? '2.5mm' : 8,
        border: '1px solid #cbd5e1',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        boxSizing: 'border-box',
        color: '#0f172a',
        fontFamily: "'Poppins', 'Inter', 'Segoe UI', sans-serif",
      }}
    >
      <div style={{ textAlign: 'center', padding: '10px 8px 6px' }}>
        {cfg.carnet_show_logo === '1' && (
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 4 }}>
            <SchoolCrest size={printScale ? 42 : 52} logoUrl={cfg.logoUrl} alt="Logo" />
          </div>
        )}
        <div style={{ fontSize: printScale ? '7pt' : '0.78rem', fontWeight: 700, lineHeight: 1.15 }}>
          <span style={{ color: blueBar }}>{namePart1}</span>
          {namePart2 && <span style={{ color: greenStripe }}> {namePart2}</span>}
        </div>
        <div style={{ fontSize: printScale ? '4.8pt' : '0.52rem', fontWeight: 600 }}>{cfg.carnet_title}</div>
      </div>

      <div>
        <div style={{ height: 6, background: greenStripe }} />
        <div style={{ background: blueBar, padding: '8px 0', display: 'flex', justifyContent: 'center' }}>
          {cfg.carnet_show_photo === '1' && (
            <div style={{ width: printScale ? '24mm' : 92, height: printScale ? '30mm' : 114, background: '#fff', border: '2px solid #fff', borderRadius: 4, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: blueBar, fontSize: '1.2rem' }}>
              {student.foto_url ? (
                <img src={student.foto_url} alt={student.nombre} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                getInitials(student.nombre, student.apellido)
              )}
            </div>
          )}
        </div>
      </div>

      <div style={{ textAlign: 'center', padding: '6px 10px', lineHeight: 1.25 }}>
        <div style={{ fontSize: printScale ? '7pt' : '0.78rem', fontWeight: 800, color: blueBar, textTransform: 'uppercase' }}>
          {student.nombre} {student.apellido}
        </div>
        {cfg.carnet_show_rh === '1' && <div style={{ fontSize: '0.62rem', fontWeight: 700, color: '#b91c1c' }}>RH: {student.rh || 'O+'}</div>}
        {cfg.carnet_show_grade === '1' && <div style={{ fontSize: '0.62rem', fontWeight: 700 }}>GRADO: {student.grado}-{student.grupo}</div>}
        {cfg.carnet_show_doc === '1' && (
          <div style={{ background: idBarColor, color: '#fff', padding: '3px 8px', fontSize: '0.68rem', fontWeight: 800, marginTop: 4 }}>
            ID: {student.identificacion}
          </div>
        )}
        {cfg.carnet_show_qr === '1' && (
          <div style={{ marginTop: 6, display: 'flex', justifyContent: 'center' }}>
            <StudentBarcode code={student.identificacion} height={36} printScale={printScale} />
          </div>
        )}
      </div>

      <div style={{ textAlign: 'center', padding: '4px 6px', borderTop: `2px solid ${greenStripe}`, fontSize: '0.48rem', fontWeight: 700 }}>
        <div>{cfg.carnet_vigencia} · {cfg.institution_city}</div>
      </div>
    </div>
  );
}

export function CarnetModule({ user, onBack }) {
  const canDesign = ['ADMIN', 'DIRECTIVO'].includes(user.role);
  const [tab, setTab] = useState('emision'); // 'emision' | 'diseno'
  const [cfg, setCfg] = useState(null);
  const [students, setStudents] = useState([]);
  const [filters, setFilters] = useState({ grado: '11°', grupo: '', sede: '', search: '' });
  const [selectedIds, setSelectedIds] = useState([]);
  const [printTargets, setPrintTargets] = useState(null); // { students: [], includeBack: bool }
  const [previewStudent, setPreviewStudent] = useState(null);
  const [msg, setMsg] = useState('');
  const [includeBack, setIncludeBack] = useState(true);

  const loadConfig = async () => setCfg(await api('/api/carnet/config'));
  const loadStudents = async () => {
    const q = new URLSearchParams(filters).toString();
    const list = await api(`/api/students?${q}`);
    setStudents(list);
    setSelectedIds([]);
  };

  useEffect(() => { loadConfig(); }, []);
  useEffect(() => { loadStudents(); }, [filters.grado, filters.grupo, filters.sede]);

  const toggleOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (selectedIds.length === students.length) setSelectedIds([]);
    else setSelectedIds(students.map((s) => s.id));
  };

  const triggerPrint = (list) => {
    if (!list.length) return alert('Selecciona al menos un estudiante.');
    setPrintTargets({ students: list, includeBack });
    setTimeout(() => {
      window.print();
    }, 250);
  };

  const uploadPhoto = async (studentId, file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('photo', file);
    const res = await api(`/api/students/${studentId}/photo`, { method: 'POST', body: fd });
    setStudents((prev) => prev.map((s) => (s.id === studentId ? { ...s, foto_url: res.foto_url } : s)));
  };

  const updateRh = async (studentId, rh) => {
    await api(`/api/students/${studentId}/rh`, { method: 'PUT', body: { rh } });
    setStudents((prev) => prev.map((s) => (s.id === studentId ? { ...s, rh } : s)));
  };

  const saveDesign = async (e) => {
    e?.preventDefault();
    const res = await api('/api/carnet/config', { method: 'PUT', body: cfg });
    setCfg(res.config);
    setMsg('Diseño de carnet guardado y aplicado a todas las descargas.');
    setTimeout(() => setMsg(''), 3500);
  };

  const uploadBg = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('background', file);
    const res = await api('/api/carnet/background', { method: 'POST', body: fd });
    setCfg(res.config);
    setMsg('Fondo personalizado subido y aplicado.');
  };

  const sampleStudent = students[0] || {
    id: 0,
    identificacion: '1098765432',
    nombre: 'VALENTINA',
    apellido: 'ROJAS PERDOMO',
    grado: '11°',
    grupo: '01',
    sede: 'SECUNDARIA',
    rh: 'O+',
    acudientes: [{ nombre: 'MARTHA PERDOMO', celular: '3181122334' }],
  };

  if (!cfg) return <ModuleLayout title="Carnets Estudiantiles" onBack={onBack}><div className="panel">Cargando diseño...</div></ModuleLayout>;

  // Chunk students for clean CR80 sheets (8 cards per Letter page: 2 cols x 4 rows)
  const chunk = (arr, size) => {
    const out = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
  };
  const perSheet = cfg.carnet_orientation === 'vertical' ? 6 : 8;

  return (
    <ModuleLayout
      title="Carnets Estudiantiles (Estándar CR80)"
      subtitle="Tamaño real 85.6 × 54 mm · Diseño personalizable, fotos e impresión individual o masiva lista para corte"
      onBack={onBack}
    >
      <div className="tabs-bar no-print">
        <button className={`tab-btn ${tab === 'emision' ? 'active' : ''}`} onClick={() => setTab('emision')}>
          <CreditCard size={14} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
          Emisión Individual / Masiva
        </button>
        {canDesign && (
          <button className={`tab-btn ${tab === 'diseno' ? 'active' : ''}`} onClick={() => setTab('diseno')}>
            <Palette size={14} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
            Diseño del Carnet
          </button>
        )}
      </div>

      {msg && <div className="panel no-print" style={{ background: '#dcfce7', color: '#166534', padding: 12 }}>{msg}</div>}

      {tab === 'emision' && (
        <>
          <div className="panel no-print">
            <div className="form-grid" style={{ alignItems: 'end', marginBottom: 14 }}>
              <div className="field">
                <label>Grado</label>
                <select className="select" value={filters.grado} onChange={(e) => setFilters({ ...filters, grado: e.target.value })}>
                  <option value="">Todos los grados</option>
                  {GRADOS_NORMALIZADOS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Grupo</label>
                <select className="select" value={filters.grupo} onChange={(e) => setFilters({ ...filters, grupo: e.target.value })}>
                  <option value="">Todos</option>
                  {GRUPOS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Sede</label>
                <select className="select" value={filters.sede} onChange={(e) => setFilters({ ...filters, sede: e.target.value })}>
                  <option value="">Todas</option>
                  {SEDES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Buscar Nombre o Documento</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input className="input" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} placeholder="Ej: Valentina" />
                  <button className="btn btn-primary btn-sm" onClick={loadStudents}><Search size={15} /></button>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <button className="btn btn-outline btn-sm" onClick={toggleAll}>
                  {selectedIds.length === students.length && students.length > 0 ? <CheckSquare size={15} /> : <Square size={15} />}
                  {selectedIds.length === students.length && students.length > 0 ? 'Desmarcar todos' : `Seleccionar todos (${students.length})`}
                </button>
                <label style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={includeBack} onChange={(e) => setIncludeBack(e.target.checked)} />
                  Incluir Reverso (firma Rector)
                </label>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={selectedIds.length === 0}
                  onClick={() => triggerPrint(students.filter((s) => selectedIds.includes(s.id)))}
                >
                  <Printer size={15} /> Descargar Seleccionados ({selectedIds.length})
                </button>
                <button
                  className="btn btn-success btn-sm"
                  disabled={students.length === 0}
                  onClick={() => triggerPrint(students)}
                >
                  <Printer size={15} /> Imprimir Grado Completo ({students.length})
                </button>
              </div>
            </div>
          </div>

          <div className="panel no-print">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Sel</th><th>Foto</th><th>Estudiante</th><th>Documento</th><th>Grado/Grupo</th><th>Sede</th><th>RH</th><th>Acciones</th></tr>
                </thead>
                <tbody>
                  {students.map((st) => (
                    <tr key={st.id}>
                      <td>
                        <input type="checkbox" checked={selectedIds.includes(st.id)} onChange={() => toggleOne(st.id)} />
                      </td>
                      <td>
                        <label style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }} title="Subir o cambiar foto del carnet">
                          {st.foto_url ? (
                            <img src={st.foto_url} alt="" style={{ width: 32, height: 38, objectFit: 'cover', borderRadius: 4, border: '1px solid #cbd5e1' }} />
                          ) : (
                            <span style={{ width: 32, height: 38, borderRadius: 4, background: '#e0f2fe', color: '#0369a1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.72rem' }}>
                              {getInitials(st.nombre, st.apellido)}
                            </span>
                          )}
                          <Upload size={12} color="#64748b" />
                          <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => uploadPhoto(st.id, e.target.files?.[0])} />
                        </label>
                      </td>
                      <td><strong>{st.apellido} {st.nombre}</strong></td>
                      <td>{st.identificacion}</td>
                      <td>{st.grado} - {st.grupo}</td>
                      <td>{st.sede}</td>
                      <td>
                        <select className="select" style={{ width: 72, padding: '4px 6px', fontSize: '0.8rem' }} value={st.rh || 'O+'} onChange={(e) => updateRh(st.id, e.target.value)}>
                          {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((r) => <option key={r}>{r}</option>)}
                        </select>
                      </td>
                      <td style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-outline btn-sm" onClick={() => setPreviewStudent(st)}><Eye size={14} /> Ver</button>
                        <button className="btn btn-purple btn-sm" onClick={() => triggerPrint([st])}><Printer size={14} /> PDF</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'diseno' && canDesign && (
        <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1fr) minmax(360px, 420px)', gap: 20, alignItems: 'start' }}>
          <form onSubmit={saveDesign} className="panel">
            <h3 style={{ marginTop: 0 }}>Personalizar Diseño (CR80 Estándar)</h3>
            <div className="form-grid" style={{ marginBottom: 14 }}>
              <div className="field">
                <label>Orientación</label>
                <select className="select" value={cfg.carnet_orientation} onChange={(e) => setCfg({ ...cfg, carnet_orientation: e.target.value })}>
                  <option value="horizontal">Horizontal (85.6 × 54 mm)</option>
                  <option value="vertical">Vertical (54 × 85.6 mm)</option>
                </select>
              </div>
              <div className="field">
                <label>Título del Carnet</label>
                <input className="input" value={cfg.carnet_title} onChange={(e) => setCfg({ ...cfg, carnet_title: e.target.value })} />
              </div>
              <div className="field">
                <label>Vigencia</label>
                <input className="input" value={cfg.carnet_vigencia} onChange={(e) => setCfg({ ...cfg, carnet_vigencia: e.target.value })} />
              </div>
              <div className="field">
                <label>Tipo de Fondo</label>
                <select className="select" value={cfg.carnet_bg_mode} onChange={(e) => setCfg({ ...cfg, carnet_bg_mode: e.target.value })}>
                  <option value="gradient">Degradado suave institucional</option>
                  <option value="solid">Blanco limpio</option>
                  <option value="custom">Imagen / SVG personalizado</option>
                </select>
              </div>
              <div className="field">
                <label>Color Primario (Franja)</label>
                <input type="color" className="input" style={{ height: 38, padding: 2 }} value={cfg.carnet_primary} onChange={(e) => setCfg({ ...cfg, carnet_primary: e.target.value })} />
              </div>
              <div className="field">
                <label>Color Secundario (Base)</label>
                <input type="color" className="input" style={{ height: 38, padding: 2 }} value={cfg.carnet_secondary} onChange={(e) => setCfg({ ...cfg, carnet_secondary: e.target.value })} />
              </div>
              <div className="field">
                <label>Color Acento (Borde)</label>
                <input type="color" className="input" style={{ height: 38, padding: 2 }} value={cfg.carnet_accent} onChange={(e) => setCfg({ ...cfg, carnet_accent: e.target.value })} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> Subir Fondo (SVG / PNG / JPG)
                <input type="file" accept=".svg,.png,.jpg,.jpeg,.webp" style={{ display: 'none' }} onChange={(e) => uploadBg(e.target.files?.[0])} />
              </label>
              {cfg.referenceSvgUrl && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setCfg({ ...cfg, carnet_bg_mode: 'custom', carnet_bg_url: cfg.referenceSvgUrl })}
                >
                  Usar Carnet.svg de referencia
                </button>
              )}
            </div>

            <div style={{ marginBottom: 14 }}>
              <div style={{ fontWeight: 700, fontSize: '0.84rem', marginBottom: 8 }}>Campos visibles en el carnet:</div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: '0.82rem' }}>
                {[
                  ['carnet_show_logo', 'Escudo'],
                  ['carnet_show_photo', 'Foto'],
                  ['carnet_show_doc', 'Documento'],
                  ['carnet_show_grade', 'Grado/Grupo'],
                  ['carnet_show_sede', 'Sede'],
                  ['carnet_show_rh', 'RH'],
                  ['carnet_show_guardian', 'Acudiente'],
                  ['carnet_show_qr', 'Código ID'],
                  ['carnet_show_dane', 'DANE/NIT'],
                ].map(([k, lbl]) => (
                  <label key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', background: '#f8fafc', padding: '4px 8px', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                    <input type="checkbox" checked={cfg[k] === '1'} onChange={(e) => setCfg({ ...cfg, [k]: e.target.checked ? '1' : '0' })} />
                    {lbl}
                  </label>
                ))}
              </div>
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label>Texto legal del reverso</label>
              <textarea className="textarea" rows={3} value={cfg.carnet_back_text} onChange={(e) => setCfg({ ...cfg, carnet_back_text: e.target.value })} />
            </div>

            <button type="submit" className="btn btn-primary"><Save size={16} /> Guardar Diseño</button>
          </form>

          <div className="panel" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            <div style={{ fontWeight: 700, color: '#334155', fontSize: '0.9rem' }}>Vista Previa (Frente y Reverso)</div>
            <CarnetCard student={sampleStudent} cfg={cfg} side="front" />
            <CarnetCard student={sampleStudent} cfg={cfg} side="back" />
            {cfg.referenceSvgUrl && (
              <div style={{ width: '100%', paddingTop: 10, borderTop: '1px solid #e2e8f0', textAlign: 'center' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: 6 }}>Guía original subida (Carnet/Carnet.svg):</div>
                <img src={cfg.referenceSvgUrl} alt="Referencia Carnet.svg" style={{ width: '100%', maxWidth: 320, border: '1px dashed #cbd5e1', borderRadius: 6 }} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewStudent && (
        <div className="modal-backdrop no-print">
          <div className="modal-card" style={{ maxWidth: 460, textAlign: 'center' }}>
            <div className="panel-header">
              <h3 style={{ margin: 0 }}>Carnet — {previewStudent.nombre}</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setPreviewStudent(null)}><X size={16} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              <CarnetCard student={previewStudent} cfg={cfg} side="front" />
              <CarnetCard student={previewStudent} cfg={cfg} side="back" />
              <button className="btn btn-primary" onClick={() => { setPreviewStudent(null); triggerPrint([previewStudent]); }}>
                <Printer size={16} /> Imprimir / Guardar PDF (CR80)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HIDDEN PRINT-ONLY CR80 BULK SHEET (Exact 85.6mm x 54mm with cut marks!) */}
      {printTargets && (
        <div className="printable-carnet-sheet">
          {chunk(printTargets.students, perSheet).map((group, pIdx) => (
            <React.Fragment key={`sheet_${pIdx}`}>
              <div className="carnet-print-page">
                <div className="carnet-print-grid" data-orientation={cfg.carnet_orientation}>
                  {group.map((st) => (
                    <div key={`f_${st.id}`} className="carnet-cut-slot">
                      <CarnetCard student={st} cfg={cfg} side="front" printScale />
                    </div>
                  ))}
                </div>
              </div>
              {printTargets.includeBack && (
                <div className="carnet-print-page">
                  <div className="carnet-print-grid" data-orientation={cfg.carnet_orientation}>
                    {group.map((st) => (
                      <div key={`b_${st.id}`} className="carnet-cut-slot">
                        <CarnetCard student={st} cfg={cfg} side="back" printScale />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      )}
    </ModuleLayout>
  );
}
