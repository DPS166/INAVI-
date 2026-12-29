import React, { useState } from 'react';
import {
  Eye, EyeOff, LogIn, ShieldCheck, GraduationCap, User, Lock, KeyRound, X,
  UserPlus, FileBarChart, CreditCard, MessageCircle
} from 'lucide-react';
import { api } from '../api';
import { SchoolCrest } from '../components/SchoolCrest';

export function LoginPage({ config, onLoginSuccess, onOpenBoletines, onOpenInscripcion }) {
  const [username, setUsername] = useState('1117517658');
  const [password, setPassword] = useState('1117517658');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [forgotOpen, setForgotOpen] = useState(false);
  const [recoverInput, setRecoverInput] = useState('');
  const [recoverMsg, setRecoverMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: { username, password },
      });
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRecover = async (e) => {
    e.preventDefault();
    setRecoverMsg('');
    try {
      const res = await api('/api/auth/forgot-password', {
        method: 'POST',
        body: { identifier: recoverInput },
      });
      setRecoverMsg(res.message);
    } catch (err) {
      setRecoverMsg(err.message);
    }
  };

  const supportWa = (config.support_whatsapp || '573236389662').replace(/\D/g, '');
  const fullWa = supportWa.startsWith('57') ? supportWa : `57${supportWa}`;

  return (
    <div className="login-page">
      <div className="login-wrapper">
        {/* LEFT: Clean modern login form */}
        <div className="login-form-container">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.74rem',
                fontWeight: 700,
                padding: '4px 10px',
                borderRadius: 999,
                background: '#eef2ff',
                color: 'var(--login-primary)',
                letterSpacing: '0.03em',
                textTransform: 'uppercase',
              }}
            >
              <ShieldCheck size={13} /> Acceso Institucional
            </span>
          </div>

          <h2 style={{ textAlign: 'left', margin: '0 0 4px', fontSize: '1.65rem' }}>Bienvenido</h2>
          <p className="login-subtitle" style={{ textAlign: 'left', marginBottom: 22 }}>
            Ingresa con tu usuario o documento para acceder al <strong>Sistema de Información y Control Escolar</strong>.
          </p>

          {error && (
            <div style={{ background: '#fee2e2', color: '#991b1b', padding: '10px 12px', borderRadius: 8, marginBottom: 16, fontSize: '0.86rem' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label htmlFor="username">Usuario o Documento</label>
              <div style={{ position: 'relative' }}>
                <User size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  id="username"
                  className="input"
                  style={{ paddingLeft: 36, paddingTop: 10, paddingBottom: 10 }}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ingresa tu usuario o documento"
                  required
                />
              </div>
            </div>

            <div className="field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label htmlFor="password">Contraseña</label>
                <button
                  type="button"
                  onClick={() => setForgotOpen(true)}
                  style={{ background: 'none', border: 'none', color: 'var(--login-primary)', fontSize: '0.78rem', cursor: 'pointer', padding: 0, fontWeight: 600 }}
                >
                  ¿Olvidaste tu clave?
                </button>
              </div>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  id="password"
                  type={showPwd ? 'text' : 'password'}
                  className="input"
                  style={{ paddingLeft: 36, paddingRight: 40, paddingTop: 10, paddingBottom: 10 }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  title={showPwd ? 'Ocultar contraseña' : 'Ver contraseña'}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748b',
                    padding: 4,
                  }}
                >
                  {showPwd ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ padding: '12px', fontSize: '0.96rem', marginTop: 4, borderRadius: 10 }}>
              <LogIn size={18} />
              {loading ? 'Ingresando...' : 'Iniciar Sesión'}
            </button>
          </form>

          {/* Distinct quick-action buttons for public services */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 18 }}>
            <button
              type="button"
              onClick={onOpenBoletines}
              className="btn btn-outline btn-sm"
              style={{ padding: '9px 10px', justifyContent: 'center' }}
            >
              <GraduationCap size={15} color="var(--login-primary)" />
              Portal Boletines
            </button>
            <button
              type="button"
              onClick={onOpenInscripcion}
              className="btn btn-outline btn-sm"
              style={{ padding: '9px 10px', justifyContent: 'center' }}
            >
              <UserPlus size={15} color="#16a34a" />
              Inscripción en Línea
            </button>
          </div>

          <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, fontSize: '0.8rem', color: '#64748b' }}>
            <span>¿Necesitas soporte?</span>
            <a
              href={`https://wa.me/${fullWa}?text=Hola,%20necesito%20ayuda%20con%20el%20Sistema%20de%20Informaci%C3%B3n%20y%20Control%20Escolar`}
              target="_blank"
              rel="noreferrer"
              style={{ color: '#16a34a', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <MessageCircle size={15} />
              WhatsApp: 3236389662
            </a>
          </div>

          <div style={{ marginTop: 12, background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: '0.74rem', color: '#475569', lineHeight: 1.6 }}>
            <strong>Accesos demo:</strong>{' '}
            <button type="button" onClick={() => { setUsername('1117517658'); setPassword('1117517658'); }} style={{ background: 'none', border: 'none', color: 'var(--login-primary)', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontSize: '0.74rem' }}>Admin</button>
            {' · '}
            <button type="button" onClick={() => { setUsername('1117000100'); setPassword('123456'); }} style={{ background: 'none', border: 'none', color: 'var(--login-primary)', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontSize: '0.74rem' }}>Rector</button>
            {' · '}
            <button type="button" onClick={() => { setUsername('1117000111'); setPassword('123456'); }} style={{ background: 'none', border: 'none', color: 'var(--login-primary)', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontSize: '0.74rem' }}>Coordinador</button>
            {' · '}
            <button type="button" onClick={() => { setUsername('1117222333'); setPassword('123456'); }} style={{ background: 'none', border: 'none', color: 'var(--login-primary)', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontSize: '0.74rem' }}>Secretaria</button>
            {' · '}
            <button type="button" onClick={() => { setUsername('1004567890'); setPassword('123456'); }} style={{ background: 'none', border: 'none', color: 'var(--login-primary)', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontSize: '0.74rem' }}>Docente</button>
            {' · '}
            <button type="button" onClick={() => { setUsername('1007654321'); setPassword('123456'); }} style={{ background: 'none', border: 'none', color: 'var(--login-primary)', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontSize: '0.74rem' }}>Apoyo</button>
            {' · '}
            <button type="button" onClick={() => { setUsername('1098765432'); setPassword('1098765432'); }} style={{ background: 'none', border: 'none', color: 'var(--login-primary)', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontSize: '0.74rem' }}>Estudiante</button>
            {' · '}
            <button type="button" onClick={() => { setUsername('porteria'); setPassword('porteria123'); }} style={{ background: 'none', border: 'none', color: 'var(--login-primary)', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontSize: '0.74rem' }}>Portería</button>
          </div>
        </div>

        {/* RIGHT: Modern branded showcase panel */}
        <div className="login-illustration">
          <SchoolCrest size={108} logoUrl={config.institution_logo_url} alt={config.institution_name || 'Logo Institucional'} />
          <h1 style={{ fontSize: '1.62rem', margin: '18px 0 10px' }}>
            Sistema de Información y Control Escolar
          </h1>
          <p style={{ fontSize: '0.9rem', opacity: 0.92, marginBottom: 20 }}>
            {config.institution_name || 'Institución Educativa'} · {config.institution_city || 'Colombia'}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 9, width: '100%', maxWidth: 300, textAlign: 'left' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.14)', padding: '8px 12px', borderRadius: 10, fontSize: '0.82rem' }}>
              <FileBarChart size={16} />
              <span>Planillas, notas, actas y boletines</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.14)', padding: '8px 12px', borderRadius: 10, fontSize: '0.82rem' }}>
              <CreditCard size={16} />
              <span>Carnets CR80 con código de barras</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.14)', padding: '8px 12px', borderRadius: 10, fontSize: '0.82rem' }}>
              <UserPlus size={16} />
              <span>Admisión digital y documentos SIMAT</span>
            </div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 18, fontSize: '0.8rem', color: '#475569', textAlign: 'center' }}>
        © 2027 Sistema de Información y Control Escolar. Todos los derechos reservados.
      </div>

      {forgotOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 440 }}>
            <div className="panel-header">
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <KeyRound size={18} color="var(--login-primary)" />
                Recuperar Contraseña
              </h3>
              <button className="btn btn-outline btn-sm" onClick={() => setForgotOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleRecover} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field">
                <label>Usuario o Correo Electrónico</label>
                <input
                  className="input"
                  value={recoverInput}
                  onChange={(e) => setRecoverInput(e.target.value)}
                  placeholder="Ej: 1117517658 o correo@colegio.edu.co"
                  required
                />
              </div>
              {recoverMsg && (
                <div style={{ background: '#dbeafe', color: '#1e40af', padding: '10px 12px', borderRadius: 8, fontSize: '0.85rem' }}>
                  {recoverMsg}
                </div>
              )}
              <button type="submit" className="btn btn-primary">Enviar Instrucciones</button>
              <button type="button" className="btn btn-outline" onClick={() => setForgotOpen(false)}>
                Volver al inicio de sesión
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
