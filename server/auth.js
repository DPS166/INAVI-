const crypto = require('crypto');
const { db } = require('./db');

const SESSION_SECRET = process.env.SESSION_SECRET || 'migani-local-dev-secret-2026-change-in-prod';
const COOKIE_NAME = 'migani_session';

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      cookies[k] = v;
    }
  }
  return cookies;
}

function requireAuth(req, res, next) {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  const session = verifyToken(token);
  if (!session) {
    return res.status(401).json({ error: 'Sesión no válida o expirada. Inicia sesión nuevamente.' });
  }
  const user = db.prepare(`
    SELECT id, username, role, firstname, lastname, display_name, cargo, sede, email, phone, signature_data, active
    FROM users WHERE id = ?
  `).get(session.userId);
  if (!user || !user.active) {
    return res.status(401).json({ error: 'Usuario inactivo o no encontrado.' });
  }
  req.user = user;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'No tienes permisos para realizar esta acción.' });
    }
    next();
  };
}

function logAudit(username, accion, modulo, detalle = '') {
  try {
    db.prepare(`INSERT INTO audit_logs (username, accion, modulo, detalle) VALUES (?, ?, ?, ?)`).run(
      username || 'sistema',
      accion,
      modulo,
      detalle
    );
  } catch {
    // Non-blocking audit log
  }
}

function isTeacherScoped(user) {
  return Boolean(user && ['DOCENTE', 'DOCENTE_APOYO'].includes(user.role));
}

function teacherHasAssignment(userId, subjectId, grado, grupo) {
  const row = db
    .prepare(
      'SELECT 1 FROM teacher_assignments WHERE user_id = ? AND subject_id = ? AND grado = ? AND grupo = ? LIMIT 1'
    )
    .get(Number(userId), Number(subjectId), String(grado), String(grupo));
  return Boolean(row);
}

module.exports = {
  COOKIE_NAME,
  signToken,
  verifyToken,
  requireAuth,
  requireRole,
  logAudit,
  isTeacherScoped,
  teacherHasAssignment,
};
