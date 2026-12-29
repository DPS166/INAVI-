import React, { useState } from 'react';
import { ArrowLeft, Search, Printer, Award } from 'lucide-react';
import { api } from '../api';
import { SchoolCrest } from '../components/SchoolCrest';

export function PortalBoletinesPage({ config = {}, onBack }) {
  const [documento, setDocumento] = useState('1098765432');
  const [anio, setAnio] = useState('2026');
  const [periodo, setPeriodo] = useState('1');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api(`/api/public/boletines/${encodeURIComponent(documento)}?anio=${anio}&periodo=${periodo}`);
      setData(res);
    } catch (err) {
      setData(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-shell">
      <div className="admin-topbar no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <SchoolCrest size={42} logoUrl={config.institution_logo_url} alt={config.institution_name || 'Logo Institucional'} />
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>Portal de Boletines Escolares</div>
            <div style={{ fontSize: '0.8rem', opacity: 0.9 }}>{config.institution_name || 'Instituto Académico Victoria – INAVI'} · Consulta de Estudiantes y Acudientes</div>
          </div>
        </div>
        <button className="btn btn-outline btn-sm" onClick={onBack}>
          <ArrowLeft size={16} />
          Volver al Inicio de Sesión
        </button>
      </div>

      <div className="container">
        <div className="panel no-print">
          <form onSubmit={handleSearch} className="form-grid" style={{ alignItems: 'end' }}>
            <div className="field">
              <label>Documento del Estudiante</label>
              <input className="input" value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="Ej: 1098765432" required />
            </div>
            <div className="field">
              <label>Año Lectivo</label>
              <select className="select" value={anio} onChange={(e) => setAnio(e.target.value)}>
                <option value="2026">2026</option>
                <option value="2025">2025</option>
              </select>
            </div>
            <div className="field">
              <label>Periodo</label>
              <select className="select" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
                <option value="1">Periodo 1</option>
                <option value="2">Periodo 2</option>
                <option value="3">Periodo 3</option>
                <option value="4">Periodo 4</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                <Search size={16} />
                {loading ? 'Consultando...' : 'Consultar Boletín'}
              </button>
              {data && (
                <button type="button" className="btn btn-outline" onClick={() => window.print()}>
                  <Printer size={16} />
                  Imprimir
                </button>
              )}
            </div>
          </form>
          {error && <div style={{ marginTop: 12, color: '#991b1b', background: '#fee2e2', padding: 10, borderRadius: 8, fontSize: '0.88rem' }}>{error}</div>}
        </div>

        {data && (
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #1e3a8a', paddingBottom: 14, marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <SchoolCrest size={64} logoUrl={config.institution_logo_url} alt={config.institution_name || 'Logo Institucional'} />
                <div>
                  <h2 style={{ margin: 0, color: '#1e3a8a', fontSize: '1.2rem' }}>{String(config.institution_name || 'Instituto Académico Victoria – INAVI').toUpperCase()}</h2>
                  <div style={{ fontSize: '0.85rem', color: '#475569' }}>INFORME ACADÉMICO DE CALIFICACIONES · AÑO {data.anio} · PERIODO {data.periodo}</div>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span className="badge badge-info"><Award size={14} /> Promedio: {data.promedio}</span>
                <div style={{ fontSize: '0.8rem', marginTop: 4, fontWeight: 700, color: '#334155' }}>Desempeño {data.desempeno_general}</div>
              </div>
            </div>

            <div className="form-grid" style={{ marginBottom: 18, background: '#f8fafc', padding: 12, borderRadius: 8 }}>
              <div><strong>Estudiante:</strong> {data.student.nombre} {data.student.apellido}</div>
              <div><strong>Documento:</strong> {data.student.identificacion}</div>
              <div><strong>Grado / Grupo:</strong> {data.student.grado} - {data.student.grupo}</div>
              <div><strong>Sede:</strong> {data.student.sede}</div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Asignatura</th>
                    <th>Área</th>
                    <th>I.H.</th>
                    <th>Nota Parcial</th>
                    <th>Nota Final</th>
                    <th>Desempeño</th>
                    <th>Observaciones</th>
                  </tr>
                </thead>
                <tbody>
                  {data.grades.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', color: '#64748b' }}>Sin calificaciones registradas en este periodo.</td></tr>
                  ) : (
                    data.grades.map((g) => (
                      <tr key={g.id}>
                        <td><strong>{g.asignatura}</strong></td>
                        <td>{g.area}</td>
                        <td>{g.intensidad_horaria}h</td>
                        <td>{g.nota_parcial}</td>
                        <td><strong>{g.nota_final}</strong></td>
                        <td>
                          <span className={`badge ${g.desempeno === 'Superior' || g.desempeno === 'Alto' ? 'badge-success' : g.desempeno === 'Básico' ? 'badge-warning' : 'badge-danger'}`}>
                            {g.desempeno}
                          </span>
                        </td>
                        <td>{g.observaciones}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
