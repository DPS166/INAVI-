const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { db, UPLOAD_DIR } = require('../db');
const { requireAuth, requireRole, logAudit } = require('../auth');

const router = express.Router();

const DEFAULT_CARNET = {
  carnet_orientation: 'horizontal', // 'horizontal' (85.6x54mm) | 'vertical' (54x85.6mm)
  carnet_title: '“Nunca es tarde para transformar tu futuro”',
  carnet_primary: '#142449', // Azul marino institucional INAVI
  carnet_secondary: '#548b24', // Verde brillante institucional INAVI
  carnet_accent: '#285a17', // Verde oscuro institucional INAVI
  carnet_bg_mode: 'solid', // White clean background matching Carnet.svg
  carnet_bg_url: '',
  carnet_vigencia: 'VIGENCIA: 2027',
  carnet_show_logo: '1',
  carnet_show_photo: '1',
  carnet_show_doc: '1',
  carnet_show_grade: '1',
  carnet_show_sede: '1',
  carnet_show_rh: '1',
  carnet_show_guardian: '1',
  carnet_show_dane: '1',
  carnet_show_qr: '1',
  carnet_show_back: '1',
  carnet_back_text:
    'Este carnet es personal e intransferible y acredita al portador como estudiante activo de la institución. En caso de extravío favor devolverlo a la secretaría del colegio.',
  carnet_emergency_label: 'Contacto Emergencia',
};

function ensureCarnetDefaults() {
  const ins = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING');
  for (const [k, v] of Object.entries(DEFAULT_CARNET)) ins.run(k, v);
}
ensureCarnetDefaults();

function getCarnetConfig() {
  const rows = db.prepare("SELECT key, value FROM settings WHERE key LIKE 'carnet_%' OR key IN ('institution_name','institution_city','institution_nit','institution_dane','institution_logo_url','tpl_logo_file','tpl_footer_contact')").all();
  const cfg = { ...DEFAULT_CARNET };
  const meta = {};
  for (const r of rows) {
    if (r.key.startsWith('carnet_')) cfg[r.key] = r.value;
    else meta[r.key] = r.value;
  }
  const logoUrl =
    meta.institution_logo_url ||
    (meta.tpl_logo_file && fs.existsSync(path.join(UPLOAD_DIR, meta.tpl_logo_file)) ? `/uploads/${meta.tpl_logo_file}` : '');

  const rector = db
    .prepare("SELECT display_name, cargo, username, signature_data FROM users WHERE role = 'DIRECTIVO' AND cargo LIKE '%Rector%' AND active = 1 LIMIT 1")
    .get();

  const refSvgExists = fs.existsSync(path.join(UPLOAD_DIR, 'carnet_reference.svg'));

  return {
    ...cfg,
    institution_name: meta.institution_name || 'Instituto Académico Victoria – INAVI',
    institution_city: meta.institution_city || 'Florencia, Caquetá',
    institution_nit: meta.institution_nit || '',
    institution_dane: meta.institution_dane || '',
    contact_line: meta.tpl_footer_contact || '',
    logoUrl,
    rector: rector || null,
    referenceSvgUrl: refSvgExists ? '/uploads/carnet_reference.svg' : '',
  };
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = (file.originalname.split('.').pop() || 'png').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    cb(null, `carnet_${Date.now()}.${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 8 * 1024 * 1024 } });

router.get('/carnet/config', requireAuth, (_req, res) => {
  res.json(getCarnetConfig());
});

router.put('/carnet/config', requireAuth, requireRole('ADMIN', 'DIRECTIVO'), (req, res) => {
  const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const key of Object.keys(DEFAULT_CARNET)) {
    if (req.body?.[key] !== undefined) {
      upsert.run(key, String(req.body[key]));
    }
  }
  logAudit(req.user.username, 'UPDATE_CARNET_DESIGN', 'Carnets Estudiantiles', 'Diseño de carnet actualizado');
  res.json({ ok: true, config: getCarnetConfig() });
});

router.post('/carnet/background', requireAuth, requireRole('ADMIN', 'DIRECTIVO'), upload.single('background'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Selecciona una imagen o SVG válido.' });
  const bgUrl = `/uploads/${req.file.filename}`;
  const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  upsert.run('carnet_bg_url', bgUrl);
  upsert.run('carnet_bg_mode', 'custom');
  logAudit(req.user.username, 'UPLOAD_CARNET_BG', 'Carnets Estudiantiles', bgUrl);
  res.json({ ok: true, carnet_bg_url: bgUrl, config: getCarnetConfig() });
});

router.post('/students/:id/photo', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'AUXILIAR'), upload.single('photo'), (req, res) => {
  const id = Number(req.params.id);
  const st = db.prepare('SELECT id, identificacion FROM students WHERE id = ?').get(id);
  if (!st) return res.status(404).json({ error: 'Estudiante no encontrado.' });
  if (!req.file) return res.status(400).json({ error: 'Selecciona una foto válida.' });
  const fotoUrl = `/uploads/${req.file.filename}`;
  db.prepare('UPDATE students SET foto_url = ? WHERE id = ?').run(fotoUrl, id);
  logAudit(req.user.username, 'UPLOAD_STUDENT_PHOTO', 'Carnets Estudiantiles', st.identificacion);
  res.json({ ok: true, foto_url: fotoUrl });
});

router.put('/students/:id/rh', requireAuth, requireRole('ADMIN', 'DIRECTIVO', 'AUXILIAR'), (req, res) => {
  const id = Number(req.params.id);
  const rh = String(req.body?.rh || 'O+').trim().slice(0, 8);
  db.prepare('UPDATE students SET rh = ? WHERE id = ?').run(rh, id);
  res.json({ ok: true, rh });
});

module.exports = router;
