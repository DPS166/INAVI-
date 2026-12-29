import React, { useState, useEffect, useRef } from 'react';
import { LogOut, ScanBarcode, CheckCircle2, AlertTriangle, XCircle, Clock, Users, UserCheck, ArrowLeft, Keyboard } from 'lucide-react';
import { api } from '../api';
import { SchoolCrest } from '../components/SchoolCrest';

function playTone(kind) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (kind === 'ok') {
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.09);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.start();
      osc.stop(ctx.currentTime + 0.26);
    } else if (kind === 'warn') {
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      osc.start();
      osc.stop(ctx.currentTime + 0.22);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
      osc.start();
      osc.stop(ctx.currentTime + 0.34);
    }
  } catch {
    // Audio unavailable
  }
}

export function KioskIngresoPage({ config = {}, user, onLogout, onExitKiosk }) {
  const [now, setNow] = useState(new Date());
  const [code, setCode] = useState('');
  const [manualMode, setManualMode] = useState(false);
  const [result, setResult] = useState(null); // { status, message, person, hora, fecha, evento }
  const [counts, setCounts] = useState({ total: 0, estudiantes: 0, docentes: 0, administrativos: 0, tardes: 0, notif_enviadas: 0 });
  const [recent, setRecent] = useState([]);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const clearTimer = useRef(null);

  const loadToday = async () => {
    try {
      const data = await api('/api/ingreso/today');
      setCounts(data.counts || counts);
      setRecent(data.recent || []);
    } catch {}
  };

  useEffect(() => {
    loadToday();
    const clk = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(clk);
  }, []);

  // Keep scanner input always focused unless user is in manual typing mode
  useEffect(() => {
    if (manualMode) return;
    const focusInput = () => {
      if (inputRef.current && document.activeElement !== inputRef.current) {
        inputRef.current.focus();
      }
    };
    focusInput();
    const id = setInterval(focusInput, 1500);
    return () => clearInterval(id);
  }, [manualMode]);

  const handleScan = async (e) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setCode('');
    if (clearTimer.current) clearTimeout(clearTimer.current);

    try {
      const res = await fetch('/api/ingreso/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ code: trimmed, metodo: manualMode ? 'MANUAL' : 'ESCANER' }),
      });
      const data = await res.json();
      setResult(data);
      if (data.counts) setCounts(data.counts);
      if (data.status === 'INGRESO' || data.status === 'SALIDA') playTone('ok');
      else if (data.status === 'DUPLICATE') playTone('warn');
      else playTone('err');
      loadToday();
    } catch {
      setResult({ status: 'ERROR', message: 'Error de conexión con el servidor.' });
      playTone('err');
    } finally {
      setBusy(false);
      clearTimer.current = setTimeout(() => setResult(null), 5500);
      if (inputRef.current) inputRef.current.focus();
    }
  };

  const timeStr = now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateStr = now.toLocaleDateString('es-CO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const statusPalette = !result
    ? { bg: 'rgba(255,255,255,0.08)', border: 'rgba(255,255,255,0.18)', accent: '#38bdf8' }
    : result.status === 'INGRESO'
      ? { bg: 'rgba(22,163,74,0.22)', border: '#4ade80', accent: '#4ade80' }
      : result.status === 'SALIDA'
        ? { bg: 'rgba(37,99,235,0.24)', border: '#60a5fa', accent: '#60a5fa' }
        : result.status === 'DUPLICATE'
          ? { bg: 'rgba(217,119,6,0.24)', border: '#fbbf24', accent: '#fbbf24' }
          : { bg: 'rgba(220,38,38,0.26)', border: '#f87171', accent: '#f87171' };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, var(--admin-purple, #142449) 0%, #0f172a 55%, var(--admin-purple-dark, #285a17) 100%)',
        color: '#f8fafc',
        display: 'flex',
        flexDirection: 'column',
        padding: '20px 28px',
        boxSizing: 'border-box',
      }}
      onClick={() => !manualMode && inputRef.current?.focus()}
    >
      {/* Top minimal bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <SchoolCrest size={54} logoUrl={config.institution_logo_url} alt={config.institution_name || 'Logo'} />
          <div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '0.02em' }}>
              {config.institution_name || 'Instituto Académico Victoria – INAVI'}
            </div>
            <div style={{ fontSize: '0.82rem', opacity: 0.85 }}>
              Control de Ingreso Diario · Modo Quiosco
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums', lineHeight: 1.05 }}>{timeStr}</div>
            <div style={{ fontSize: '0.78rem', opacity: 0.85, textTransform: 'capitalize' }}>{dateStr}</div>
          </div>
          {onExitKiosk && (
            <button className="btn btn-outline btn-sm" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }} onClick={onExitKiosk}>
              <ArrowLeft size={15} /> Volver al Panel
            </button>
          )}
          <button className="btn btn-danger btn-sm" onClick={onLogout}>
            <LogOut size={15} /> Salir
          </button>
        </div>
      </div>

      {/* Center Welcome / Scan Stage */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 22, padding: '20px 0' }}>
        <div
          style={{
            width: '100%',
            maxWidth: 760,
            minHeight: 300,
            borderRadius: 26,
            background: statusPalette.bg,
            border: `2px solid ${statusPalette.border}`,
            backdropFilter: 'blur(12px)',
            boxShadow: '0 24px 60px rgba(0,0,0,0.35)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '32px 36px',
            textAlign: 'center',
            transition: 'all 0.25s ease',
          }}
        >
          {!result ? (
            <>
              <div
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: 24,
                  background: 'rgba(255,255,255,0.14)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 16,
                }}
              >
                <ScanBarcode size={52} color="#7dd3fc" />
              </div>
              <h1 style={{ margin: 0, fontSize: '2.1rem', fontWeight: 800 }}>Acerca tu carnet al lector</h1>
              <p style={{ margin: '10px 0 0', fontSize: '1.05rem', opacity: 0.85 }}>
                Listo para registrar ingreso de estudiantes, docentes y personal administrativo
              </p>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap', justifyContent: 'center' }}>
                {result.person?.foto_url ? (
                  <img
                    src={result.person.foto_url}
                    alt={result.person.nombre_corto}
                    style={{
                      width: 120,
                      height: 140,
                      objectFit: 'cover',
                      borderRadius: 16,
                      border: `3px solid ${statusPalette.accent}`,
                      boxShadow: '0 10px 24px rgba(0,0,0,0.35)',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 100,
                      height: 100,
                      borderRadius: 24,
                      background: 'rgba(255,255,255,0.14)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {result.status === 'INGRESO' || result.status === 'SALIDA' ? (
                      <CheckCircle2 size={56} color={statusPalette.accent} />
                    ) : result.status === 'DUPLICATE' ? (
                      <AlertTriangle size={56} color={statusPalette.accent} />
                    ) : (
                      <XCircle size={56} color={statusPalette.accent} />
                    )}
                  </div>
                )}

                <div style={{ textAlign: 'left', maxWidth: 500 }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: statusPalette.accent }}>
                    {result.status === 'INGRESO'
                      ? `INGRESO REGISTRADO · ${result.record?.estado === 'TARDE' ? 'LLEGADA TARDE' : 'PUNTUAL'}`
                      : result.status === 'SALIDA'
                        ? 'SALIDA REGISTRADA'
                        : result.status === 'DUPLICATE'
                          ? 'ESCANEO DUPLICADO'
                          : 'ACCESO NO REGISTRADO'}
                  </div>
                  <h1 style={{ margin: '6px 0 8px', fontSize: '2.15rem', fontWeight: 800, lineHeight: 1.15 }}>
                    {result.message}
                  </h1>
                  {result.person && (
                    <div style={{ fontSize: '1.05rem', opacity: 0.92, lineHeight: 1.5 }}>
                      <div><strong>{result.person.tipo_persona}</strong> · {result.person.cargo_sede}</div>
                      <div style={{ fontSize: '0.92rem', opacity: 0.85 }}>
                        Doc: {result.person.identificacion} · Hora: <strong>{result.hora}</strong>
                      </div>
                      {result.record?.notif_estado === 'PENDIENTE' || result.record?.notif_estado === 'ENVIADO' ? (
                        <div style={{ marginTop: 6, display: 'inline-block', padding: '3px 10px', borderRadius: 999, background: 'rgba(34,197,94,0.25)', border: '1px solid #4ade80', fontSize: '0.78rem', fontWeight: 700 }}>
                          SMS al acudiente en cola automática
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Scanner input bar */}
        <form onSubmit={handleScan} style={{ width: '100%', maxWidth: 560, display: 'flex', gap: 10, alignItems: 'center' }}>
          <input
            ref={inputRef}
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={manualMode ? 'Escribe el número de documento y presiona Enter...' : 'Escanea el código de barras aquí...'}
            style={{
              flex: 1,
              height: 50,
              borderRadius: 12,
              border: '2px solid rgba(255,255,255,0.35)',
              background: 'rgba(15,23,42,0.55)',
              color: '#fff',
              padding: '0 18px',
              fontSize: '1.08rem',
              outline: 'none',
            }}
          />
          <button type="submit" className="btn btn-primary" style={{ height: 50, padding: '0 20px' }} disabled={busy}>
            Registrar
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ height: 50, background: manualMode ? '#fbbf24' : 'rgba(255,255,255,0.12)', color: manualMode ? '#0f172a' : '#fff', borderColor: 'rgba(255,255,255,0.3)' }}
            onClick={() => {
              setManualMode((m) => !m);
              setTimeout(() => inputRef.current?.focus(), 50);
            }}
            title="Alternar modo teclado manual"
          >
            <Keyboard size={18} />
          </button>
        </form>
      </div>

      {/* Bottom Live Counters + Recent Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, maxWidth: 1100, width: '100%', margin: '0 auto' }}>
        <CounterCard icon={<Users size={18} />} label="Total Hoy" value={counts.total} />
        <CounterCard icon={<UserCheck size={18} />} label="Estudiantes" value={counts.estudiantes} />
        <CounterCard icon={<UserCheck size={18} />} label="Docentes" value={counts.docentes} />
        <CounterCard icon={<UserCheck size={18} />} label="Administrativos" value={counts.administrativos} />
        <CounterCard icon={<Clock size={18} />} label="Llegadas Tarde" value={counts.tardes} accent="#fbbf24" />
      </div>
      {recent.length > 0 && (
        <div style={{ maxWidth: 1100, width: '100%', margin: '12px auto 0', fontSize: '0.78rem', opacity: 0.85, display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
          <strong style={{ whiteSpace: 'nowrap' }}>Últimos:</strong>
          {recent.slice(0, 6).map((r) => (
            <span key={r.id} style={{ background: 'rgba(255,255,255,0.1)', padding: '3px 10px', borderRadius: 999, whiteSpace: 'nowrap' }}>
              {r.hora_salida ? `↩ ${r.hora_salida}` : `→ ${r.hora_ingreso}`} · {r.nombre_completo}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function CounterCard({ icon, label, value, accent = '#7dd3fc' }) {
  return (
    <div
      style={{
        background: 'rgba(255,255,255,0.1)',
        border: '1px solid rgba(255,255,255,0.18)',
        borderRadius: 14,
        padding: '10px 14px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', opacity: 0.9 }}>
        <span style={{ color: accent }}>{icon}</span>
        {label}
      </div>
      <div style={{ fontSize: '1.35rem', fontWeight: 800, color: accent }}>{value}</div>
    </div>
  );
}
