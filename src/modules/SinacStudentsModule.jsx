import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  ChevronDown,
  ChevronRight,
  Plus,
  Download,
  Printer,
  User,
  KeyRound,
  CreditCard,
  FileText,
  Upload,
  Edit3,
  X,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  ClipboardList,
  Award,
  FileBadge,
  ChevronsDown,
  ChevronsUp,
} from 'lucide-react';
import { api, exportToCsv } from '../api';
import { ModuleLayout } from '../components/ModuleLayout';
import { GRADOS_NORMALIZADOS, GRUPOS, SEDES } from '../constants/modules';
import { useOfficialTemplate, OfficialLetterhead, OfficialFooter } from '../components/OfficialDocument';

const ESTADOS_SINAC = ['MATRICULADO', 'INSCRITO', 'RETIRADO', 'DESERTOR', 'EGRESADO', 'ELIMINADO', 'TODOS'];
const TIPOS_DOC = ['TI', 'RC', 'CC', 'PPT', 'CE', 'NES'];

const ESTADO_BADGE_STYLE = {
  MATRICULADO: { background: '#dcfce7', color: '#166534', border: '1px solid #86efac' },
  INSCRITO: { background: '#dbeafe', color: '#1e40af', border: '1px solid #93c5fd' },
  RETIRADO: { background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' },
  DESERTOR: { background: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' },
  EGRESADO: { background: '#ede9fe', color: '#5b21b6', border: '1px solid #c4b5fd' },
  ELIMINADO: { background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1' },
};

function fmtDate(d) {
  if (!d) return '—';
  const s = String(d).slice(0, 10);
  const parts = s.split('-');
  if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
  return s;
}

export function SinacStudentsModule({ onBack, onNavigate }) {
  const [data, setData] = useState({
    students: [],
    total: 0,
    nuevosCount: 0,
    page: 1,
    limit: 100,
    totalPages: 1,
    summary_by_estado: {},
    years: ['2027', '2026'],
    grados: [],
    sedes: [],
  });
  const [loading, setLoading] = useState(false);

  // Filters matching SINAC screenshot
  const [filters, setFilters] = useState({
    anio: 'TODOS',
    estado: 'MATRICULADO',
    grado: 'TODOS',
    grupo: 'TODOS',
    sede: 'TODOS',
    search: '',
    page: 1,
    limit: '100',
  });
  const [searchInput, setSearchInput] = useState('');

  // Selection & expansion
  const [selectedIds, setSelectedIds] = useState([]);
  const [expandedIds, setExpandedIds] = useState([]);
  const [bulkAction, setBulkAction] = useState('');
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [bulkTarget, setBulkTarget] = useState({ grado: '', grupo: '', sede: '' });

  // Notifications
  const [toast, setToast] = useState(null);
  const showToast = (text, type = 'ok') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Modals
  const [editStudent, setEditStudent] = useState(null); // null | 'new' | student obj
  const [docModal, setDocModal] = useState(null); // { type, expediente }
  const { template } = useOfficialTemplate(['RECTOR', 'SECRETARIA']);

  const load = useCallback(async (override = {}) => {
    setLoading(true);
    try {
      const merged = { ...filters, ...override };
      const qs = new URLSearchParams(
        Object.entries(merged).filter(([, v]) => v !== '' && v !== null && v !== undefined)
      ).toString();
      const res = await api(`/api/sinac/students?${qs}`);
      setData(res);
      setSelectedIds([]);
    } catch (err) {
      showToast(err.message || 'Error al cargar estudiantes', 'err');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [filters.anio, filters.estado, filters.grado, filters.grupo, filters.sede, filters.page, filters.limit]);

  const handleBuscar = (e) => {
    if (e) e.preventDefault();
    const next = { ...filters, search: searchInput, page: 1 };
    setFilters(next);
    load(next);
  };

  const toggleExpand = (id) => {
    setExpandedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const expandAllVisible = () => {
    setExpandedIds(data.students.map((s) => s.id));
  };

  const collapseAll = () => setExpandedIds([]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === data.students.length && data.students.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(data.students.map((s) => s.id));
    }
  };

  // Single student state change
  const changeStudentState = async (student, newEstado, label) => {
    const ok = window.confirm(`¿Confirmas cambiar el estado de ${student.apellido} ${student.nombre} a "${label}"?`);
    if (!ok) return;
    try {
      await api(`/api/sinac/students/${student.id}`, { method: 'PUT', body: { estado: newEstado } });
      showToast(`${student.apellido} ${student.nombre} → ${label}`);
      load();
    } catch (err) {
      showToast(err.message || 'Error al actualizar estado', 'err');
    }
  };

  // Bulk action handler
  const applyBulkAction = async () => {
    if (!bulkAction) return showToast('Selecciona una acción masiva.', 'err');
    if (selectedIds.length === 0) return showToast('Marca al menos un estudiante en la lista.', 'err');
    if (bulkAction === 'CAMBIAR_GRUPO') {
      setGroupModalOpen(true);
      return;
    }
    const ok = window.confirm(`¿Aplicar "${bulkAction}" a los ${selectedIds.length} estudiante(s) seleccionados?`);
    if (!ok) return;
    try {
      const res = await api('/api/sinac/students/bulk-action', {
        method: 'POST',
        body: { ids: selectedIds, action: bulkAction },
      });
      showToast(`Acción "${res.action}" aplicada a ${res.affected} estudiante(s).`);
      setBulkAction('');
      load();
    } catch (err) {
      showToast(err.message || 'Error en acción masiva', 'err');
    }
  };

  const applyBulkGroup = async (e) => {
    e.preventDefault();
    try {
      const res = await api('/api/sinac/students/bulk-action', {
        method: 'POST',
        body: { ids: selectedIds, action: 'CAMBIAR_GRUPO', ...bulkTarget },
      });
      showToast(`Grupo actualizado para ${res.affected} estudiante(s).`);
      setGroupModalOpen(false);
      setBulkAction('');
      load();
    } catch (err) {
      showToast(err.message || 'Error al cambiar grupo', 'err');
    }
  };

  // Reset portal password
  const resetPassword = async (student) => {
    const ok = window.confirm(`¿Restablecer la clave de acceso al portal para ${student.apellido} ${student.nombre} al número de documento (${student.identificacion})?`);
    if (!ok) return;
    try {
      const res = await api(`/api/sinac/students/${student.id}/reset-password`, { method: 'POST' });
      alert(`Acceso actualizado.\n\nUsuario: ${res.username}\nContraseña temporal: ${res.temporary_password}\n\nRecomienda al estudiante cambiarla al ingresar.`);
      load();
    } catch (err) {
      showToast(err.message || 'Error al restablecer contraseña', 'err');
    }
  };

  // Upload student photo directly from row
  const handlePhotoUpload = async (student, file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('photo', file);
    try {
      const res = await fetch(`/api/students/${student.id}/photo`, {
        method: 'POST',
        body: fd,
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error('Error al subir foto');
      showToast(`Foto actualizada para ${student.nombre} ${student.apellido}`);
      load();
    } catch (err) {
      showToast(err.message || 'Error al subir fotografía', 'err');
    }
  };

  // Open official printable dossier modal
  const openDossier = async (student, type) => {
    try {
      const expediente = await api(`/api/sinac/students/${student.id}/expediente`);
      setDocModal({ type, expediente });
    } catch (err) {
      showToast(err.message || 'No se pudo cargar el expediente', 'err');
    }
  };

  // Group reports selector
  const handleGroupReport = (kind) => {
    if (!kind) return;
    if (kind === 'csv') {
      exportToCsv(
        `estudiantes_${filters.estado}_${filters.grado}_${filters.grupo}.csv`,
        ['Código', 'Tipo Doc', 'Documento', 'Apellidos', 'Nombres', 'Grado', 'Grupo', 'Sede', 'Estado', 'Año', 'RH', 'Fecha'],
        data.students.map((s) => [
          s.id,
          s.tipo_documento || 'TI',
          s.identificacion,
          s.apellido,
          s.nombre,
          s.grado,
          s.grupo,
          s.sede,
          s.estado_display,
          s.anio_lectivo,
          s.rh || '',
          s.fecha_registro,
        ])
      );
      showToast('Listado CSV descargado.');
    } else if (kind === 'print') {
      window.print();
    } else if (kind === 'carnets') {
      if (onNavigate) onNavigate('estudiantes-hub', 'carnets');
      else showToast('Abre la carpeta Estudiantes → Carnets Estudiantiles para impresión masiva.');
    }
  };

  // Grade dropdown union (normalized + any existing in DB)
  const allGrados = Array.from(new Set([...GRADOS_NORMALIZADOS, ...(data.grados || [])]));

  // Pagination page numbers window
  const pageNumbers = [];
  for (let i = 1; i <= data.totalPages; i++) {
    if (i <= 10 || i === data.totalPages || Math.abs(i - data.page) <= 2) {
      pageNumbers.push(i);
    }
  }

  return (
    <ModuleLayout
      title="Procesos de Estudiantes (Vista SINAC)"
      subtitle="Filtros por año lectivo, estado, grado y grupo, acciones masivas y expediente integral por estudiante"
      onBack={onBack}
      actions={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className="btn btn-primary btn-sm no-print"
            onClick={() => setEditStudent('new')}
          >
            <Plus size={15} /> Nueva Inscripción / Matrícula
          </button>
          <button
            className="btn btn-outline btn-sm no-print"
            onClick={() => handleGroupReport('csv')}
          >
            <Download size={15} /> Exportar CSV
          </button>
        </div>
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
            boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          {toast.type === 'err' ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
          {toast.text}
        </div>
      )}

      {/* === 1. BARRA DE FILTROS ESTILO SINAC + CONTADOR === */}
      <div className="panel no-print" style={{ padding: '16px 18px' }}>
        <form
          onSubmit={handleBuscar}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'flex-end',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', flex: 1 }}>
            <div style={{ minWidth: 110 }}>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#475569', marginBottom: 4 }}>
                AÑO LECTIVO:
              </label>
              <select
                className="select"
                value={filters.anio}
                onChange={(e) => setFilters({ ...filters, anio: e.target.value, page: 1 })}
              >
                <option value="TODOS">TODOS</option>
                {(data.years || []).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div style={{ minWidth: 165 }}>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#475569', marginBottom: 4 }}>
                ESTADO:
              </label>
              <select
                className="select"
                value={filters.estado}
                onChange={(e) => setFilters({ ...filters, estado: e.target.value, page: 1 })}
              >
                {ESTADOS_SINAC.map((st) => (
                  <option key={st} value={st}>
                    {st} ({data.summary_by_estado?.[st] ?? 0})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ minWidth: 160 }}>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#475569', marginBottom: 4 }}>
                GRADO / CICLO:
              </label>
              <select
                className="select"
                value={filters.grado}
                onChange={(e) => setFilters({ ...filters, grado: e.target.value, page: 1 })}
              >
                <option value="TODOS">TODOS</option>
                {allGrados.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div style={{ minWidth: 100 }}>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#475569', marginBottom: 4 }}>
                GRUPO:
              </label>
              <select
                className="select"
                value={filters.grupo}
                onChange={(e) => setFilters({ ...filters, grupo: e.target.value, page: 1 })}
              >
                <option value="TODOS">TODOS</option>
                {GRUPOS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div style={{ minWidth: 200, flex: '1 1 200px' }}>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#475569', marginBottom: 4 }}>
                BUSCAR (NOMBRE / DOC / CÓDIGO):
              </label>
              <input
                className="input"
                placeholder="Ej: Acosta, 1117..., 63"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ height: 38 }}>
              <Search size={15} /> BUSCAR
            </button>
          </div>

          {/* Summary Box (top-right like SINAC) */}
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderLeft: '4px solid var(--theme-primary, #285a17)',
              borderRadius: 8,
              padding: '8px 14px',
              fontSize: '0.78rem',
              lineHeight: 1.4,
              minWidth: 210,
            }}
          >
            <div>
              Se encontró = <strong style={{ color: '#b91c1c', fontSize: '0.9rem' }}>{data.total}</strong>{' '}
              Estudiante(s) <strong>{filters.estado}</strong>
            </div>
            <div style={{ color: '#475569' }}>
              GRADO = <strong>{filters.grado}</strong> · GRUPO = <strong>{filters.grupo}</strong>
            </div>
            <div style={{ color: '#1d4ed8', fontWeight: 700 }}>
              Estudiantes Nuevos (Inscritos) = {data.summary_by_estado?.INSCRITO ?? 0}
            </div>
          </div>
        </form>
      </div>

      {/* === 2. BARRA DE ACCIONES MASIVAS, PAGINACIÓN Y REPORTES GRUPALES === */}
      <div
        className="panel no-print"
        style={{
          padding: '12px 16px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            className="select"
            style={{ width: 210 }}
            value={bulkAction}
            onChange={(e) => setBulkAction(e.target.value)}
          >
            <option value="">ACCIONES MASIVAS...</option>
            <option value="MATRICULADO">Matricular seleccionados</option>
            <option value="DESMATRICULAR">Des-Matricular (a Inscrito)</option>
            <option value="RETIRADO">Marcar Retirado</option>
            <option value="DESERTOR">Marcar Desertor</option>
            <option value="EGRESADO">Marcar Egresado</option>
            <option value="CAMBIAR_GRUPO">Cambiar Grado / Grupo / Sede</option>
            <option value="ELIMINADO">Marcar Eliminado (lógico)</option>
          </select>
          <button className="btn btn-outline btn-sm" onClick={applyBulkAction}>
            Aplicar {selectedIds.length > 0 ? `(${selectedIds.length})` : ''}
          </button>

          <button
            className="btn btn-outline btn-sm"
            onClick={expandedIds.length === data.students.length && data.students.length > 0 ? collapseAll : expandAllVisible}
            title="Expandir o contraer fichas de estudiantes"
          >
            {expandedIds.length === data.students.length && data.students.length > 0 ? (
              <><ChevronsUp size={14} /> Contraer Fichas</>
            ) : (
              <><ChevronsDown size={14} /> Expandir Fichas</>
            )}
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ fontSize: '0.75rem', color: '#475569', fontWeight: 600 }}>Mostrar:</label>
          <select
            className="select"
            style={{ width: 90 }}
            value={filters.limit}
            onChange={(e) => setFilters({ ...filters, limit: e.target.value, page: 1 })}
          >
            <option value="25">25</option>
            <option value="50">50</option>
            <option value="100">100</option>
            <option value="200">200</option>
            <option value="TODOS">Todos</option>
          </select>

          <select
            className="select"
            style={{ width: 225 }}
            defaultValue=""
            onChange={(e) => {
              handleGroupReport(e.target.value);
              e.target.value = '';
            }}
          >
            <option value="">GENERAR REPORTES GRUPAL...</option>
            <option value="csv">Descargar Listado Excel / CSV</option>
            <option value="print">Imprimir Listado Oficial / PDF</option>
            <option value="carnets">Ir a Carnets Estudiantiles Masivos</option>
          </select>
        </div>
      </div>

      {/* Pagination Links */}
      {data.totalPages > 1 && (
        <div
          className="no-print"
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 6,
            marginBottom: 12,
            flexWrap: 'wrap',
          }}
        >
          <button
            className="btn btn-outline btn-sm"
            disabled={data.page <= 1}
            onClick={() => setFilters({ ...filters, page: data.page - 1 })}
          >
            «
          </button>
          {pageNumbers.map((num, idx) => (
            <React.Fragment key={num}>
              {idx > 0 && num - pageNumbers[idx - 1] > 1 && (
                <span style={{ padding: '4px 6px', color: '#94a3b8' }}>…</span>
              )}
              <button
                className={`btn btn-sm ${num === data.page ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setFilters({ ...filters, page: num })}
              >
                {num}
              </button>
            </React.Fragment>
          ))}
          <button
            className="btn btn-outline btn-sm"
            disabled={data.page >= data.totalPages}
            onClick={() => setFilters({ ...filters, page: data.page + 1 })}
          >
            »
          </button>
        </div>
      )}

      {/* === 3. TABLA ESTILO SINAC CON FICHA EXPANDIBLE === */}
      <div className="panel" style={{ padding: 0 }}>
        <div className="table-wrap">
          <table className="data-table" style={{ fontSize: '0.78rem', width: '100%' }}>
            <thead>
              <tr style={{ background: 'linear-gradient(90deg, var(--theme-topbar-start, #142449), var(--theme-topbar-end, #285a17))', color: '#fff' }}>
                <th className="no-print" style={{ width: 28, textAlign: 'center', padding: '8px 6px' }}>
                  <input
                    type="checkbox"
                    checked={data.students.length > 0 && selectedIds.length === data.students.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="no-print" style={{ width: 24, padding: '8px 4px' }}></th>
                <th style={{ padding: '8px 6px' }}>CÓD.</th>
                <th style={{ padding: '8px 6px' }}>ESTADO</th>
                <th style={{ padding: '8px 8px' }}>APELLIDOS Y NOMBRES</th>
                <th style={{ padding: '8px 6px' }}>DOCUMENTO</th>
                <th style={{ padding: '8px 6px' }}>RH</th>
                <th style={{ padding: '8px 6px' }}>GRADO</th>
                <th style={{ padding: '8px 6px' }}>SEDE</th>
                <th style={{ padding: '8px 6px' }}>FECHA</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                    Cargando listado de estudiantes…
                  </td>
                </tr>
              )}
              {!loading && data.students.length === 0 && (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                    No se encontraron estudiantes con los filtros seleccionados.
                  </td>
                </tr>
              )}
              {!loading &&
                data.students.map((s) => {
                  const isExp = expandedIds.includes(s.id);
                  const isSel = selectedIds.includes(s.id);
                  const badgeStyle = ESTADO_BADGE_STYLE[s.estado_display] || ESTADO_BADGE_STYLE.MATRICULADO;
                  const ac0 = (s.acudientes && s.acudientes[0]) || null;

                  return (
                    <React.Fragment key={s.id}>
                      <tr
                        style={{
                          background: isExp ? '#f0f9ff' : isSel ? '#fefce8' : '#fff',
                          cursor: 'pointer',
                        }}
                        onClick={() => toggleExpand(s.id)}
                      >
                        <td
                          className="no-print"
                          style={{ textAlign: 'center', padding: '7px 6px' }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isSel}
                            onChange={() => toggleSelect(s.id)}
                          />
                        </td>
                        <td className="no-print" style={{ textAlign: 'center', color: '#475569', padding: '7px 4px' }}>
                          {isExp ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </td>
                        <td style={{ padding: '7px 6px' }}><strong>{s.id}</strong></td>
                        <td style={{ padding: '7px 6px' }}>
                          <span
                            style={{
                              ...badgeStyle,
                              padding: '2px 7px',
                              borderRadius: 999,
                              fontSize: '0.65rem',
                              fontWeight: 700,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            ({s.anio_lectivo}) {s.estado_display}
                          </span>
                        </td>
                        <td style={{ padding: '7px 8px' }}>
                          <strong style={{ color: '#0f172a' }}>
                            {s.apellido} {s.nombre}
                          </strong>
                        </td>
                        <td style={{ padding: '7px 6px', whiteSpace: 'nowrap' }}>
                          <span style={{ color: '#64748b', fontSize: '0.69rem', marginRight: 3 }}>
                            {s.tipo_documento || 'TI'}
                          </span>
                          <strong>{s.identificacion}</strong>
                        </td>
                        <td style={{ padding: '7px 6px', whiteSpace: 'nowrap' }}>{s.rh || '—'}</td>
                        <td style={{ padding: '7px 6px', whiteSpace: 'nowrap' }}><strong>{s.grado}-{s.grupo}</strong></td>
                        <td style={{ padding: '7px 6px', fontSize: '0.72rem' }}>{s.sede}</td>
                        <td style={{ padding: '7px 6px', fontSize: '0.71rem', whiteSpace: 'nowrap' }}>{fmtDate(s.fecha_registro)}</td>
                      </tr>

                      {/* === FICHA EXPANDIDA RESPONSIVA (100% visible en pantalla) === */}
                      {isExp && (
                        <tr className="no-print" style={{ background: '#f8fafc' }}>
                          <td colSpan={10} style={{ padding: '12px 14px', borderBottom: '2px solid #cbd5e1' }}>
                            <div
                              style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                                gap: '12px 14px',
                                alignItems: 'start',
                              }}
                            >
                              {/* 1. Foto del estudiante + subir foto */}
                              <div style={{ textAlign: 'center', maxWidth: 110 }}>
                                <div
                                  style={{
                                    width: 78,
                                    height: 92,
                                    borderRadius: 8,
                                    border: '2px solid #cbd5e1',
                                    background: '#dbeafe',
                                    overflow: 'hidden',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    margin: '0 auto 5px',
                                  }}
                                >
                                  {s.foto_url ? (
                                    <img
                                      src={s.foto_url}
                                      alt={s.nombre}
                                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    />
                                  ) : (
                                    <User size={40} color="#2563eb" />
                                  )}
                                </div>
                                <label
                                  style={{
                                    fontSize: '0.68rem',
                                    color: '#1d4ed8',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 3,
                                    fontWeight: 600,
                                  }}
                                >
                                  <Upload size={11} /> Subir Foto
                                  <input
                                    type="file"
                                    accept="image/*"
                                    style={{ display: 'none' }}
                                    onChange={(e) => handlePhotoUpload(s, e.target.files?.[0])}
                                  />
                                </label>
                              </div>

                              {/* 2. Usuario Estudiante */}
                              <div style={{ fontSize: '0.75rem', lineHeight: 1.5 }}>
                                <div style={{ color: '#b91c1c', fontWeight: 700 }}>Usuario Estudiante:</div>
                                <div style={{ color: '#1d4ed8', fontWeight: 700, fontFamily: 'monospace', wordBreak: 'break-all' }}>
                                  {s.identificacion}
                                </div>
                                <div style={{ color: '#475569', fontSize: '0.71rem' }}>
                                  Portal: {s.has_user ? <strong style={{ color: '#166534' }}>Activo</strong> : <strong style={{ color: '#b45309' }}>Sin cuenta</strong>}
                                </div>
                                <button
                                  className="btn btn-outline btn-sm"
                                  style={{ marginTop: 6, fontSize: '0.68rem', padding: '3px 7px' }}
                                  onClick={() => resetPassword(s)}
                                >
                                  <KeyRound size={11} /> Restablecer Clave
                                </button>
                              </div>

                              {/* 3. Columna SINAC: Cambio de Estado */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <ActionLink label="+ Matrícula" onClick={() => changeStudentState(s, 'MATRICULADO', 'MATRICULADO')} color="#15803d" />
                                <ActionLink label="+ Retiro" onClick={() => changeStudentState(s, 'RETIRADO', 'RETIRADO')} color="#b45309" />
                                <ActionLink label="+ Desertor" onClick={() => changeStudentState(s, 'DESERTOR', 'DESERTOR')} color="#b91c1c" />
                                <ActionLink label="+ Des - Matricular" onClick={() => changeStudentState(s, 'INSCRITO', 'INSCRITO')} color="#475569" />
                                <ActionLink label="+ Egresado" onClick={() => changeStudentState(s, 'EGRESADO', 'EGRESADO')} color="#6d28d9" />
                              </div>

                              {/* 4. Columna SINAC: Gestión, Fichas y Archivos */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <ActionLink label="+ Modificar Inscripción" onClick={() => setEditStudent(s)} />
                                <ActionLink label="+ Ficha De Matrícula" onClick={() => openDossier(s, 'ficha_matricula')} />
                                <ActionLink label="+ Archivos de Matrícula" onClick={() => openDossier(s, 'archivos_matricula')} color="#0369a1" />
                                <ActionLink label="+ Ficha De Observador" onClick={() => openDossier(s, 'ficha_observador')} />
                              </div>

                              {/* 5. Columna SINAC: Documentos Oficiales */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <ActionLink
                                  label="+ Carnet Estudiantil"
                                  onClick={() => {
                                    if (onNavigate) onNavigate('estudiantes-hub', 'carnets');
                                    else showToast('Abre la carpeta Estudiantes → Carnets Estudiantiles');
                                  }}
                                />
                                <ActionLink label="+ Historia Académica" onClick={() => openDossier(s, 'historia_academica')} />
                                <ActionLink label="+ Certificado De Notas" onClick={() => openDossier(s, 'certificado_notas')} />
                                <ActionLink label="+ Constancia De Estudio" onClick={() => openDossier(s, 'constancia_estudio')} />
                              </div>

                              {/* 6. Acudiente / Padre de Flia */}
                              <div style={{ fontSize: '0.75rem', lineHeight: 1.45, wordBreak: 'break-word' }}>
                                <div style={{ color: '#b91c1c', fontWeight: 700 }}>Acudiente / Padre:</div>
                                {ac0 ? (
                                  <>
                                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{ac0.nombre || '—'}</div>
                                    <div style={{ color: '#1d4ed8', fontFamily: 'monospace' }}>CC: {ac0.cc || s.identificacion}</div>
                                    <div style={{ color: '#475569' }}>Tel: {ac0.celular || '—'}</div>
                                  </>
                                ) : (
                                  <>
                                    <div style={{ color: '#1d4ed8', fontFamily: 'monospace' }}>{s.identificacion}</div>
                                    <div style={{ color: '#64748b', fontSize: '0.7rem' }}>Sin acudiente</div>
                                  </>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      {/* === MODAL: CAMBIAR GRADO / GRUPO / SEDE MASIVO === */}
      {groupModalOpen && (
        <ModalOverlay onClose={() => setGroupModalOpen(false)} title={`Cambiar Grupo/Grado (${selectedIds.length} seleccionados)`}>
          <form onSubmit={applyBulkGroup} className="form-grid">
            <div className="field">
              <label>Nuevo Grado / Ciclo (opcional)</label>
              <select className="select" value={bulkTarget.grado} onChange={(e) => setBulkTarget({ ...bulkTarget, grado: e.target.value })}>
                <option value="">(Conservar actual)</option>
                {allGrados.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Nuevo Grupo (opcional)</label>
              <select className="select" value={bulkTarget.grupo} onChange={(e) => setBulkTarget({ ...bulkTarget, grupo: e.target.value })}>
                <option value="">(Conservar actual)</option>
                {GRUPOS.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Nueva Sede (opcional)</label>
              <select className="select" value={bulkTarget.sede} onChange={(e) => setBulkTarget({ ...bulkTarget, sede: e.target.value })}>
                <option value="">(Conservar actual)</option>
                {SEDES.map((sd) => <option key={sd} value={sd}>{sd}</option>)}
              </select>
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setGroupModalOpen(false)}>Cancelar</button>
              <button type="submit" className="btn btn-primary">Aplicar Cambio</button>
            </div>
          </form>
        </ModalOverlay>
      )}

      {/* === MODAL: CREAR / MODIFICAR INSCRIPCIÓN === */}
      {editStudent && (
        <StudentEditModal
          student={editStudent === 'new' ? null : editStudent}
          grados={allGrados}
          onClose={() => setEditStudent(null)}
          onSaved={(msg) => {
            setEditStudent(null);
            showToast(msg);
            load();
          }}
        />
      )}

      {/* === MODAL: DOCUMENTOS OFICIALES IMPRIMIBLES (PDF / INAVI) === */}
      {docModal && (
        <OfficialDossierModal
          type={docModal.type}
          expediente={docModal.expediente}
          template={template}
          onClose={() => setDocModal(null)}
        />
      )}
    </ModuleLayout>
  );
}

function ActionLink({ label, onClick, color = '#1d4ed8' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        background: 'none',
        border: 'none',
        padding: '2px 0',
        textAlign: 'left',
        color,
        fontSize: '0.78rem',
        fontWeight: 600,
        cursor: 'pointer',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')}
      onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}
    >
      {label}
    </button>
  );
}

function ModalOverlay({ title, onClose, children, width = 620 }) {
  return (
    <div
      className="no-print"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15,23,42,0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: 16,
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 12,
          width: '100%',
          maxWidth: width,
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 24px 48px rgba(0,0,0,0.28)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 20px',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#0f172a' }}>{title}</h3>
          <button className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div style={{ padding: 20 }}>{children}</div>
      </div>
    </div>
  );
}

function StudentEditModal({ student, grados, onClose, onSaved }) {
  const isNew = !student;
  const [form, setForm] = useState({
    tipo_documento: student?.tipo_documento || 'TI',
    identificacion: student?.identificacion || '',
    nombre: student?.nombre || '',
    apellido: student?.apellido || '',
    anio_lectivo: student?.anio_lectivo || '2026',
    grado: student?.grado || grados[0] || 'Ciclo III',
    grupo: student?.grupo || '01',
    sede: student?.sede || 'Principal',
    rh: student?.rh || '',
    estado: student?.estado_display || 'MATRICULADO',
    notif_whatsapp_autorizado: Boolean(Number(student?.notif_whatsapp_autorizado || 0)),
    notif_whatsapp_telefono: student?.notif_whatsapp_telefono || student?.acudientes?.[0]?.celular || '',
    acudientes:
      student?.acudientes && student.acudientes.length > 0
        ? student.acudientes
        : [{ cc: '', nombre: '', celular: '' }],
  });
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (isNew) {
        await api('/api/students', { method: 'POST', body: form });
        onSaved('Estudiante inscrito/matriculado correctamente.');
      } else {
        await api(`/api/sinac/students/${student.id}`, { method: 'PUT', body: form });
        onSaved('Inscripción actualizada correctamente.');
      }
    } catch (err) {
      alert(err.message || 'Error al guardar estudiante');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalOverlay
      title={isNew ? 'Nueva Inscripción / Matrícula de Estudiante' : `Modificar Inscripción · ${student.apellido} ${student.nombre}`}
      onClose={onClose}
      width={720}
    >
      <form onSubmit={submit} className="form-grid">
        <div className="field">
          <label>Tipo de Documento</label>
          <select className="select" value={form.tipo_documento} onChange={(e) => setForm({ ...form, tipo_documento: e.target.value })}>
            {TIPOS_DOC.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Número de Documento *</label>
          <input className="input" value={form.identificacion} onChange={(e) => setForm({ ...form, identificacion: e.target.value })} required />
        </div>
        <div className="field">
          <label>RH</label>
          <select className="select" value={form.rh} onChange={(e) => setForm({ ...form, rh: e.target.value })}>
            <option value="">Sin especificar</option>
            {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Nombres *</label>
          <input className="input" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
        </div>
        <div className="field">
          <label>Apellidos *</label>
          <input className="input" value={form.apellido} onChange={(e) => setForm({ ...form, apellido: e.target.value })} required />
        </div>
        <div className="field">
          <label>Año Lectivo</label>
          <input className="input" value={form.anio_lectivo} onChange={(e) => setForm({ ...form, anio_lectivo: e.target.value })} />
        </div>
        <div className="field">
          <label>Grado / Ciclo *</label>
          <select className="select" value={form.grado} onChange={(e) => setForm({ ...form, grado: e.target.value })}>
            {grados.map((g) => <option key={g} value={g}>{g}</option>)}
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
            {SEDES.map((sd) => <option key={sd} value={sd}>{sd}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Estado</label>
          <select className="select" value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value })}>
            {ESTADOS_SINAC.filter((x) => x !== 'TODOS').map((st) => <option key={st} value={st}>{st}</option>)}
          </select>
        </div>

        <div className="field" style={{ gridColumn: '1 / -1', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 10, padding: '10px 14px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginBottom: 6 }}>
            <input
              type="checkbox"
              checked={form.notif_whatsapp_autorizado}
              onChange={(e) => setForm({ ...form, notif_whatsapp_autorizado: e.target.checked })}
            />
            <strong>Autoriza notificaciones automáticas de ingreso / asistencia por SMS</strong>
          </label>
          {form.notif_whatsapp_autorizado && (
            <input
              className="input"
              placeholder="Número celular para SMS del acudiente (ej: 3183427632)"
              value={form.notif_whatsapp_telefono}
              onChange={(e) => setForm({ ...form, notif_whatsapp_telefono: e.target.value })}
            />
          )}
        </div>

        <div className="field" style={{ gridColumn: '1 / -1' }}>
          <label>Acudientes / Padre de Familia</label>
          {form.acudientes.map((ac, idx) => (
            <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr 1fr auto', gap: 8, marginBottom: 6 }}>
              <input
                className="input"
                placeholder="Cédula"
                value={ac.cc || ''}
                onChange={(e) => {
                  const n = [...form.acudientes];
                  n[idx] = { ...n[idx], cc: e.target.value };
                  setForm({ ...form, acudientes: n });
                }}
              />
              <input
                className="input"
                placeholder="Nombre completo"
                value={ac.nombre || ''}
                onChange={(e) => {
                  const n = [...form.acudientes];
                  n[idx] = { ...n[idx], nombre: e.target.value };
                  setForm({ ...form, acudientes: n });
                }}
              />
              <input
                className="input"
                placeholder="Celular"
                value={ac.celular || ''}
                onChange={(e) => {
                  const n = [...form.acudientes];
                  n[idx] = { ...n[idx], celular: e.target.value };
                  setForm({ ...form, acudientes: n });
                }}
              />
              {idx === form.acudientes.length - 1 && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setForm({ ...form, acudientes: [...form.acudientes, { cc: '', nombre: '', celular: '' }] })}
                >
                  + Acud.
                </button>
              )}
            </div>
          ))}
        </div>

        <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar Cambios'}
          </button>
        </div>
      </form>
    </ModalOverlay>
  );
}

function OfficialDossierModal({ type, expediente, template, onClose }) {
  const { student, grades = [], promedio = 0, observador = [], seatRequest = null, enrollmentDocuments = [], signatories = {} } = expediente;
  const titles = {
    ficha_matricula: 'FICHA DE MATRÍCULA ESTUDIANTIL',
    archivos_matricula: 'ARCHIVOS Y SOPORTES DE MATRÍCULA',
    ficha_observador: 'FICHA DE OBSERVADOR DEL ESTUDIANTE',
    historia_academica: 'HISTORIA ACADÉMICA DEL ESTUDIANTE',
    certificado_notas: 'CERTIFICADO OFICIAL DE CALIFICACIONES',
    constancia_estudio: 'CONSTANCIA OFICIAL DE ESTUDIO',
  };
  const hoy = new Date().toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' });
  const ac0 = (student.acudientes && student.acudientes[0]) || null;

  return (
    <div className="modal-backdrop" style={{ alignItems: 'flex-start', overflowY: 'auto', zIndex: 1200 }}>
      <div
        className="modal-card printable-modal official-dossier-sheet"
        style={{
          maxWidth: 820,
          maxHeight: 'none',
          padding: '28px 34px',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 14 }}>
          <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
            <Printer size={15} /> Imprimir / Guardar PDF
          </button>
          <button className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={15} /> Cerrar
          </button>
        </div>

        <OfficialLetterhead template={template} />

        <div className="official-dossier-body">
          <h2 style={{ textAlign: 'center', fontSize: '1.08rem', fontWeight: 800, margin: '8px 0 18px', color: '#111827' }}>
            {titles[type] || 'DOCUMENTO OFICIAL'}
          </h2>

        {/* Datos del Estudiante */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px 18px',
            border: '1px solid #cbd5e1',
            borderRadius: 6,
            padding: '10px 14px',
            fontSize: '0.84rem',
            marginBottom: 18,
            color: '#111827',
          }}
        >
          <div><strong>Estudiante:</strong> {student.apellido} {student.nombre}</div>
          <div><strong>Documento:</strong> {student.tipo_documento || 'TI'} {student.identificacion}</div>
          <div><strong>Grado / Ciclo:</strong> {student.grado} - Grupo {student.grupo}</div>
          <div><strong>Sede:</strong> {student.sede}</div>
          <div><strong>Año Lectivo:</strong> {student.anio_lectivo}</div>
          <div><strong>Estado:</strong> {student.estado_display}</div>
          <div><strong>RH:</strong> {student.rh || 'No registrado'}</div>
          <div><strong>Código Matrícula:</strong> {student.id}</div>
        </div>

        {type === 'constancia_estudio' && (
          <div style={{ fontSize: '0.92rem', lineHeight: 1.75, color: '#111827', textAlign: 'justify', margin: '18px 0 32px' }}>
            <p>
              La suscrita Rectoría y Secretaría Académica de{' '}
              <strong>{template?.tpl_header_line3 || 'Instituto Académico Victoria – INAVI'}</strong>{' '}
              <strong>CERTIFICAN</strong> que <strong>{student.apellido} {student.nombre}</strong>, identificado(a) con{' '}
              <strong>{student.tipo_documento || 'TI'} N.° {student.identificacion}</strong>, se encuentra{' '}
              <strong>{student.estado_display}</strong> en esta institución educativa en el año lectivo{' '}
              <strong>{student.anio_lectivo}</strong>, cursando <strong>{student.grado} (Grupo {student.grupo})</strong>, sede{' '}
              <strong>{student.sede}</strong>.
            </p>
            <p>
              Se expide la presente constancia a solicitud del interesado en {template?.tpl_header_line6 || 'Florencia, Caquetá'}, a los{' '}
              {hoy}.
            </p>
          </div>
        )}

        {type === 'ficha_matricula' && (
          <div style={{ fontSize: '0.85rem', color: '#111827', marginBottom: 24 }}>
            <h4 style={{ margin: '0 0 8px', borderBottom: '1px solid #cbd5e1', paddingBottom: 4 }}>
              Información de Acudiente / Padre de Familia
            </h4>
            {ac0 ? (
              <p>
                <strong>Nombre:</strong> {ac0.nombre || '—'} · <strong>Cédula:</strong> {ac0.cc || '—'} ·{' '}
                <strong>Teléfono:</strong> {ac0.celular || '—'}
              </p>
            ) : (
              <p style={{ color: '#64748b' }}>Sin acudiente registrado en el sistema.</p>
            )}
            <p style={{ marginTop: 14, fontSize: '0.8rem', color: '#334155', lineHeight: 1.6 }}>
              El estudiante y su acudiente aceptan cumplir el Manual de Convivencia, el Sistema Institucional de Evaluación (SIEE) y las disposiciones del Ministerio de Educación Nacional para el año lectivo {student.anio_lectivo}.
            </p>
          </div>
        )}

        {(type === 'historia_academica' || type === 'certificado_notas') && (
          <div style={{ marginBottom: 24 }}>
            <p style={{ fontSize: '0.85rem', marginBottom: 10, color: '#111827' }}>
              <strong>Promedio General Acumulado:</strong>{' '}
              <span style={{ fontSize: '0.96rem', fontWeight: 800 }}>{promedio.toFixed(2)}</span>
            </p>
            {grades.length === 0 ? (
              <p style={{ color: '#64748b', fontSize: '0.85rem' }}>No hay calificaciones registradas para este estudiante.</p>
            ) : (
              <table className="data-table" style={{ fontSize: '0.8rem', width: '100%' }}>
                <thead>
                  <tr>
                    <th>Periodo</th>
                    <th>Área</th>
                    <th>Asignatura</th>
                    <th>Nota</th>
                    <th>Desempeño</th>
                  </tr>
                </thead>
                <tbody>
                  {grades.map((g) => (
                    <tr key={g.id}>
                      <td>P{g.periodo}</td>
                      <td>{g.materia_area || '—'}</td>
                      <td>{g.materia_nombre || '—'}</td>
                      <td><strong>{Number(g.nota_final || g.nota_parcial || 0).toFixed(2)}</strong></td>
                      <td>{g.desempeno || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {type === 'archivos_matricula' && (
          <div style={{ fontSize: '0.84rem', color: '#111827', marginBottom: 24 }}>
            <h4 style={{ margin: '0 0 8px', borderBottom: '1px solid #cbd5e1', paddingBottom: 4 }}>
              1. Solicitud de Cupo / Inscripción
            </h4>
            {seatRequest ? (
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px', marginBottom: 18, lineHeight: 1.6 }}>
                <div><strong>Fecha solicitud:</strong> {fmtDate(seatRequest.fecha_solicitud)} · <strong>Estado:</strong> {seatRequest.estado}</div>
                <div><strong>Grado solicitado:</strong> {seatRequest.grado} · <strong>Año lectivo:</strong> {seatRequest.anio_lectivo}</div>
                <div><strong>Acudiente:</strong> {seatRequest.acudiente} · <strong>Teléfono:</strong> {seatRequest.telefono}</div>
                {seatRequest.observaciones && <div><strong>Observaciones:</strong> {seatRequest.observaciones}</div>}
              </div>
            ) : (
              <p style={{ color: '#64748b', marginBottom: 18 }}>
                No se encontró solicitud de cupo en línea previa para este documento (estudiante matriculado directamente).
              </p>
            )}

            <h4 style={{ margin: '0 0 8px', borderBottom: '1px solid #cbd5e1', paddingBottom: 4 }}>
              2. Documentos de Matrícula Subidos ({enrollmentDocuments.length})
            </h4>
            {enrollmentDocuments.length === 0 ? (
              <p style={{ color: '#64748b' }}>
                Este estudiante aún no tiene archivos adjuntos de matrícula en el sistema.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="data-table" style={{ fontSize: '0.78rem', width: '100%' }}>
                  <thead>
                    <tr>
                      <th>Documento</th>
                      <th>Archivo</th>
                      <th>Tipo</th>
                      <th>Estado</th>
                      <th>Observación</th>
                      <th className="no-print">Descargar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enrollmentDocuments.map((d) => (
                      <tr key={d.id}>
                        <td><strong>{d.doc_label}</strong></td>
                        <td style={{ wordBreak: 'break-all' }}>{d.original_name}</td>
                        <td>{d.obligatorio ? 'Obligatorio' : 'Opcional'}</td>
                        <td>
                          <span className={`badge ${d.estado === 'Aprobado' ? 'badge-success' : d.estado === 'Rechazado' ? 'badge-danger' : 'badge-warning'}`}>
                            {d.estado}
                          </span>
                        </td>
                        <td>{d.observacion || '—'}</td>
                        <td className="no-print">
                          <a
                            href={`/api/enrollment/documents/file/${d.id}/download`}
                            className="btn btn-outline btn-sm"
                            style={{ textDecoration: 'none', whiteSpace: 'nowrap' }}
                          >
                            <Download size={13} /> Ver
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {type === 'ficha_observador' && (
          <div style={{ marginBottom: 24 }}>
            {observador.length === 0 ? (
              <p style={{ color: '#64748b', fontSize: '0.85rem' }}>
                No se registran anotaciones en el observador virtual del estudiante.
              </p>
            ) : (
              <table className="data-table" style={{ fontSize: '0.8rem', width: '100%' }}>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Tipo</th>
                    <th>Descripción</th>
                    <th>Compromisos</th>
                    <th>Docente</th>
                  </tr>
                </thead>
                <tbody>
                  {observador.map((o) => (
                    <tr key={o.id}>
                      <td>{fmtDate(o.fecha)}</td>
                      <td>{o.tipo}</td>
                      <td>{o.descripcion}</td>
                      <td>{o.compromisos || '—'}</td>
                      <td>{o.autor || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        </div>

        {/* Firmas Oficiales */}
        <div
          className="official-dossier-signatures"
          style={{ display: 'flex', justifyContent: 'space-around', gap: 28, marginTop: 72, marginBottom: 22 }}
        >
          {[signatories.rector, signatories.secretaria].filter(Boolean).map((sig, i) => (
            <div key={i} style={{ textAlign: 'center', minWidth: 210 }}>
              {sig.signature_data ? (
                <img
                  src={sig.signature_data}
                  alt={sig.display_name}
                  style={{ height: 54, objectFit: 'contain', marginBottom: 6 }}
                />
              ) : (
                <div style={{ height: 54 }} />
              )}
              <div style={{ borderTop: '1px solid #334155', paddingTop: 5, fontSize: '0.8rem', fontWeight: 700, color: '#111827' }}>
                {sig.display_name}
              </div>
              <div style={{ fontSize: '0.73rem', color: '#475569' }}>{sig.cargo}</div>
            </div>
          ))}
        </div>

        <OfficialFooter template={template} />
      </div>
    </div>
  );
}
