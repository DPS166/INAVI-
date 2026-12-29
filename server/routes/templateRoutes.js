const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const AdmZip = require('adm-zip');
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  Header,
  Footer,
  ImageRun,
  WidthType,
  AlignmentType,
  BorderStyle,
  ShadingType,
  VerticalAlign,
} = require('docx');
const { db, UPLOAD_DIR } = require('../db');
const { requireAuth, requireRole, logAudit } = require('../auth');

const router = express.Router();

const DEFAULT_TEMPLATE = {
  tpl_header_line1: 'MINISTERIO DE EDUCACIÓN NACIONAL',
  tpl_header_line2: 'SECRETARÍA DE EDUCACIÓN MUNICIPAL DE FLORENCIA',
  tpl_header_line3: 'INSTITUTO ACADÉMICO VICTORIA – INAVI',
  tpl_header_line4: 'Resolución No. 1113 del 15 de Diciembre de 2017 · Expedida por la Secretaría de Educación Municipal de Florencia',
  tpl_header_line5: 'Educación Formal por Ciclos Lectivos Especiales Integrados (Ciclos III, IV, V y VI)',
  tpl_header_line6: 'Florencia, Caquetá',
  tpl_footer_motto: '“Nunca es tarde para transformar tu futuro”',
  tpl_footer_contact: 'Carrera 11A N.° 19-49, barrio La Inmaculada, Florencia, Caquetá · Tel: 318 342 7632 · Email: inavi.edu.co@gmail.com · www.institutoacademicoinavi.edu.co',
  tpl_logo_file: 'inavi_logo.png',
  tpl_docx_file: 'plantilla_oficial.docx',
  tpl_pdf_file: 'plantilla_oficial.pdf',
  tpl_docx_original: 'Plantilla escolar.docx',
  tpl_pdf_original: 'Plantilla escolar.pdf',
  tpl_updated_at: '2026-12-28',
};

function ensureTemplateDefaults() {
  const ins = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING');
  for (const [k, v] of Object.entries(DEFAULT_TEMPLATE)) {
    ins.run(k, v);
  }
}
ensureTemplateDefaults();

function getTemplateConfig() {
  const keys = Object.keys(DEFAULT_TEMPLATE);
  const rows = db.prepare('SELECT key, value FROM settings WHERE key LIKE ? OR key = ?').all('tpl_%', 'institution_logo_url');
  const map = { ...DEFAULT_TEMPLATE };
  for (const r of rows) {
    if (r.value !== undefined && r.value !== null && r.value !== '') {
      map[r.key] = r.value;
    }
  }
  const customLogo = rows.find((r) => r.key === 'institution_logo_url')?.value || '';
  const logoPath = path.join(UPLOAD_DIR, map.tpl_logo_file || 'plantilla_logo.jpeg');
  const logoUrl = customLogo || (fs.existsSync(logoPath) ? `/uploads/${map.tpl_logo_file}` : '');
  const docxExists = Boolean(map.tpl_docx_file && fs.existsSync(path.join(UPLOAD_DIR, map.tpl_docx_file)));
  const pdfExists = Boolean(map.tpl_pdf_file && fs.existsSync(path.join(UPLOAD_DIR, map.tpl_pdf_file)));
  return {
    ...map,
    logoUrl,
    docxExists,
    pdfExists,
    keys,
  };
}

function saveSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(
    key,
    String(value ?? '')
  );
}

const tplStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = (file.originalname.split('.').pop() || '').toLowerCase();
    cb(null, `plantilla_custom_${Date.now()}.${ext}`);
  },
});
const tplUpload = multer({
  storage: tplStorage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = (file.originalname.split('.').pop() || '').toLowerCase();
    if (!['docx', 'pdf'].includes(ext)) {
      return cb(new Error('Solo se permiten archivos .docx (Word) o .pdf'));
    }
    cb(null, true);
  },
});

function extractTextRunsFromXml(xmlStr) {
  if (!xmlStr) return [];
  const paragraphs = xmlStr.split(/<\/w:p>/i);
  const lines = [];
  for (const p of paragraphs) {
    const matches = [...p.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/gi)];
    const text = matches
      .map((m) => m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"'))
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) lines.push(text);
  }
  return lines;
}

// 1. Get current official template config (public so Portal Boletines & print views can use it)
router.get('/templates/current', (_req, res) => {
  res.json(getTemplateConfig());
});

// 2. Upload new .docx or .pdf official template (ADMIN, DIRECTIVO = Rector / Coordinador)
router.post('/templates/upload', requireAuth, requireRole('ADMIN', 'DIRECTIVO'), tplUpload.single('template'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Debes adjuntar un archivo .docx o .pdf.' });
  }
  const ext = (req.file.originalname.split('.').pop() || '').toLowerCase();
  const parsedInfo = { extractedHeader: false, extractedFooter: false, extractedLogo: false };

  if (ext === 'docx') {
    saveSetting('tpl_docx_file', req.file.filename);
    saveSetting('tpl_docx_original', req.file.originalname);

    // Auto-extract header, footer, and crest logo from the uploaded Word template!
    try {
      const zip = new AdmZip(req.file.path);
      const headerEntry = zip.getEntries().find((e) => /^word\/header\d*\.xml$/i.test(e.entryName));
      const footerEntry = zip.getEntries().find((e) => /^word\/footer\d*\.xml$/i.test(e.entryName));
      const mediaEntry = zip.getEntries().find((e) => /^word\/media\/image\d*\.(png|jpe?g|gif)$/i.test(e.entryName));

      if (headerEntry) {
        const hLines = extractTextRunsFromXml(headerEntry.getData().toString('utf8'));
        if (hLines.length) {
          for (let i = 0; i < 6; i++) {
            saveSetting(`tpl_header_line${i + 1}`, hLines[i] || '');
          }
          parsedInfo.extractedHeader = true;
        }
      }
      if (footerEntry) {
        const fLines = extractTextRunsFromXml(footerEntry.getData().toString('utf8'));
        if (fLines.length >= 1) saveSetting('tpl_footer_motto', fLines[0]);
        if (fLines.length >= 2) saveSetting('tpl_footer_contact', fLines.slice(1).join(' '));
        parsedInfo.extractedFooter = fLines.length > 0;
      }
      if (mediaEntry) {
        const imgExt = (mediaEntry.entryName.split('.').pop() || 'png').toLowerCase();
        const logoFilename = `plantilla_logo_${Date.now()}.${imgExt}`;
        fs.writeFileSync(path.join(UPLOAD_DIR, logoFilename), mediaEntry.getData());
        saveSetting('tpl_logo_file', logoFilename);
        parsedInfo.extractedLogo = true;
      }
    } catch (err) {
      console.warn('[Template DOCX Parse Warning]', err.message);
    }
  } else if (ext === 'pdf') {
    saveSetting('tpl_pdf_file', req.file.filename);
    saveSetting('tpl_pdf_original', req.file.originalname);
  }

  saveSetting('tpl_updated_at', new Date().toISOString().slice(0, 10));
  logAudit(req.user.username, 'UPLOAD_TEMPLATE', 'Plantilla Escolar', `${req.file.originalname} (${ext.toUpperCase()})`);
  res.json({ ok: true, parsedInfo, template: getTemplateConfig() });
});

// 3. Edit template header/footer text manually (ADMIN / DIRECTIVO)
router.put('/templates/config', requireAuth, requireRole('ADMIN', 'DIRECTIVO'), (req, res) => {
  const allowed = [
    'tpl_header_line1', 'tpl_header_line2', 'tpl_header_line3',
    'tpl_header_line4', 'tpl_header_line5', 'tpl_header_line6',
    'tpl_footer_motto', 'tpl_footer_contact',
  ];
  for (const key of allowed) {
    if (req.body?.[key] !== undefined) saveSetting(key, req.body[key]);
  }
  saveSetting('tpl_updated_at', new Date().toISOString().slice(0, 10));
  logAudit(req.user.username, 'UPDATE_TEMPLATE_CONFIG', 'Plantilla Escolar', 'Actualización de encabezado y pie oficial');
  res.json({ ok: true, template: getTemplateConfig() });
});

// 4. Download active original template file (.docx or .pdf)
router.get('/templates/file/:type', (req, res) => {
  const type = req.params.type === 'pdf' ? 'pdf' : 'docx';
  const cfg = getTemplateConfig();
  const filename = type === 'pdf' ? cfg.tpl_pdf_file : cfg.tpl_docx_file;
  const original = type === 'pdf' ? cfg.tpl_pdf_original : cfg.tpl_docx_original;
  const filePath = path.join(UPLOAD_DIR, filename || '');
  if (!filename || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: `No hay archivo ${type.toUpperCase()} de plantilla cargado.` });
  }
  res.download(filePath, original || `Plantilla_Escolar.${type}`);
});

// 5. Signatures Catalog (Rector, Coordinador, Secretaria, current user, and docentes with/without registered signature)
router.get('/signatures/catalog', requireAuth, (req, res) => {
  const rows = db
    .prepare(`
      SELECT id, username, role, display_name, cargo, sede, signature_data
      FROM users
      WHERE role IN ('ADMIN', 'DIRECTIVO', 'AUXILIAR', 'DOCENTE', 'DOCENTE_APOYO') AND active = 1
      ORDER BY CASE role
        WHEN 'DIRECTIVO' THEN 1
        WHEN 'AUXILIAR' THEN 2
        WHEN 'ADMIN' THEN 3
        ELSE 4
      END, display_name ASC
    `)
    .all();

  const formatted = rows.map((u) => ({
    id: u.id,
    username: u.username,
    role: u.role,
    display_name: u.display_name,
    cargo: u.cargo,
    sede: u.sede,
    has_signature: Boolean(u.signature_data && u.signature_data.length > 30),
    signature_data: u.signature_data || '',
  }));

  res.json({
    currentUserId: req.user.id,
    signatories: formatted,
  });
});

// Helper: parse base64 image data URL into Buffer
function dataUrlToBuffer(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return null;
  const idx = dataUrl.indexOf(',');
  if (idx === -1) return null;
  try {
    return Buffer.from(dataUrl.slice(idx + 1), 'base64');
  } catch {
    return null;
  }
}

// Helper: load local crest image bytes for DOCX header
function getLogoImageBuffer(cfg) {
  const localCandidates = [
    cfg.institution_logo_url?.startsWith('/uploads/') ? path.join(UPLOAD_DIR, path.basename(cfg.institution_logo_url)) : null,
    cfg.tpl_logo_file ? path.join(UPLOAD_DIR, cfg.tpl_logo_file) : null,
    path.join(UPLOAD_DIR, 'plantilla_logo.jpeg'),
  ].filter(Boolean);

  for (const p of localCandidates) {
    if (fs.existsSync(p)) {
      const ext = path.extname(p).toLowerCase().replace('.', '');
      return {
        data: fs.readFileSync(p),
        type: ext === 'png' ? 'png' : ext === 'gif' ? 'gif' : 'jpg',
      };
    }
  }
  return null;
}

// 6. Export Official Report / List / Acta / Certificate to REAL Word (.docx) with official letterhead & signatures!
router.post('/reports/export-docx', requireAuth, async (req, res) => {
  try {
    const {
      filename = 'Reporte_Institucional.docx',
      title = 'REPORTE OFICIAL',
      subtitle = '',
      meta = [], // [{ label, value }]
      paragraphs = [], // string[] or [{ heading, text }]
      columns = [], // string[]
      rows = [], // string[][]
      signatureIds = [], // number[] from users table
      customSignatures = [], // [{ name, cargo, signature_data, cedula }]
      orientation = 'portrait', // 'portrait' | 'landscape'
    } = req.body || {};

    const cfg = getTemplateConfig();
    const logoImg = getLogoImageBuffer(cfg);

    // Build Header table matching the official Plantilla escolar.docx layout
    const headerTextRuns = [
      { text: cfg.tpl_header_line1, size: 17, bold: true },
      { text: cfg.tpl_header_line2, size: 17, bold: true },
      { text: cfg.tpl_header_line3, size: 22, bold: true },
      { text: cfg.tpl_header_line4, size: 14, bold: false },
      { text: cfg.tpl_header_line5, size: 14, bold: true },
      { text: cfg.tpl_header_line6, size: 15, bold: true },
    ].filter((l) => l.text && l.text.trim());

    const headerCells = [];
    if (logoImg) {
      headerCells.push(
        new TableCell({
          width: { size: 16, type: WidthType.PERCENTAGE },
          verticalAlign: VerticalAlign.CENTER,
          borders: {
            top: { style: BorderStyle.NONE },
            bottom: { style: BorderStyle.NONE },
            left: { style: BorderStyle.NONE },
            right: { style: BorderStyle.NONE },
          },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new ImageRun({
                  data: logoImg.data,
                  type: logoImg.type,
                  transformation: { width: 72, height: 72 },
                }),
              ],
            }),
          ],
        })
      );
    }

    headerCells.push(
      new TableCell({
        width: { size: logoImg ? 84 : 100, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.CENTER,
        borders: {
          top: { style: BorderStyle.NONE },
          bottom: { style: BorderStyle.NONE },
          left: { style: BorderStyle.NONE },
          right: { style: BorderStyle.NONE },
        },
        children: headerTextRuns.map(
          (l) =>
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 0, after: 20 },
              children: [
                new TextRun({
                  text: l.text,
                  bold: l.bold,
                  size: l.size,
                  font: 'Calibri',
                  color: '111827',
                }),
              ],
            })
        ),
      })
    );

    const headerObj = new Header({
      children: [
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: { style: BorderStyle.NONE },
            bottom: { style: BorderStyle.SINGLE, size: 6, color: '1E3A8A' },
            left: { style: BorderStyle.NONE },
            right: { style: BorderStyle.NONE },
            insideHorizontal: { style: BorderStyle.NONE },
            insideVertical: { style: BorderStyle.NONE },
          },
          rows: [new TableRow({ children: headerCells })],
        }),
        new Paragraph({ spacing: { before: 0, after: 120 }, children: [] }),
      ],
    });

    const footerObj = new Footer({
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          border: { top: { style: BorderStyle.SINGLE, size: 6, color: '334155', space: 4 } },
          spacing: { before: 80, after: 20 },
          children: [
            new TextRun({
              text: cfg.tpl_footer_motto || '',
              italics: true,
              bold: true,
              size: 18,
              font: 'Calibri',
              color: '111827',
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 0 },
          children: [
            new TextRun({
              text: cfg.tpl_footer_contact || '',
              size: 15,
              font: 'Calibri',
              color: '334155',
            }),
          ],
        }),
      ],
    });

    // Body content
    const bodyChildren = [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 80, after: 60 },
        children: [
          new TextRun({
            text: String(title).toUpperCase(),
            bold: true,
            size: 24,
            font: 'Calibri',
            color: '1E3A8A',
          }),
        ],
      }),
    ];

    if (subtitle) {
      bodyChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 140 },
          children: [
            new TextRun({ text: String(subtitle), size: 18, italics: true, color: '475569', font: 'Calibri' }),
          ],
        })
      );
    }

    if (Array.isArray(meta) && meta.length > 0) {
      const metaRows = [];
      for (let i = 0; i < meta.length; i += 2) {
        const pair = meta.slice(i, i + 2);
        const cells = pair.map(
          (m) =>
            new TableCell({
              width: { size: pair.length === 1 ? 100 : 50, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' },
              margins: { top: 60, bottom: 60, left: 100, right: 100 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: `${m.label}: `, bold: true, size: 17, font: 'Calibri' }),
                    new TextRun({ text: String(m.value ?? '—'), size: 17, font: 'Calibri' }),
                  ],
                }),
              ],
            })
        );
        metaRows.push(new TableRow({ children: cells }));
      }
      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: metaRows,
        })
      );
      bodyChildren.push(new Paragraph({ spacing: { before: 120, after: 40 }, children: [] }));
    }

    if (Array.isArray(paragraphs) && paragraphs.length > 0) {
      for (const p of paragraphs) {
        if (typeof p === 'string') {
          bodyChildren.push(
            new Paragraph({
              spacing: { before: 40, after: 100 },
              children: [new TextRun({ text: p, size: 19, font: 'Calibri' })],
            })
          );
        } else if (p && typeof p === 'object') {
          if (p.heading) {
            bodyChildren.push(
              new Paragraph({
                spacing: { before: 120, after: 40 },
                children: [new TextRun({ text: String(p.heading), bold: true, size: 20, color: '1E293B', font: 'Calibri' })],
              })
            );
          }
          if (p.text) {
            bodyChildren.push(
              new Paragraph({
                spacing: { before: 0, after: 100 },
                children: [new TextRun({ text: String(p.text), size: 19, font: 'Calibri' })],
              })
            );
          }
        }
      }
    }

    if (Array.isArray(columns) && columns.length > 0) {
      const tableHeader = new TableRow({
        tableHeader: true,
        children: columns.map(
          (col) =>
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: '1E3A8A' },
              margins: { top: 70, bottom: 70, left: 70, right: 70 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: String(col), bold: true, size: 16, color: 'FFFFFF', font: 'Calibri' })],
                }),
              ],
            })
        ),
      });

      const tableRows = (Array.isArray(rows) ? rows : []).map(
        (r, rIdx) =>
          new TableRow({
            children: columns.map(
              (_, cIdx) =>
                new TableCell({
                  shading: rIdx % 2 === 1 ? { type: ShadingType.CLEAR, fill: 'F8FAFC' } : undefined,
                  margins: { top: 55, bottom: 55, left: 70, right: 70 },
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: String(r?.[cIdx] ?? ''), size: 15, font: 'Calibri' })],
                    }),
                  ],
                })
            ),
          })
      );

      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [tableHeader, ...tableRows],
        })
      );
    }

    // Collect signatures from DB IDs + any custom signatures
    const sigList = [];
    if (Array.isArray(signatureIds) && signatureIds.length > 0) {
      const placeholders = signatureIds.map(() => '?').join(',');
      const dbSigs = db
        .prepare(`SELECT id, username, display_name, cargo, signature_data FROM users WHERE id IN (${placeholders})`)
        .all(...signatureIds.map(Number));
      for (const s of dbSigs) {
        sigList.push({
          name: s.display_name,
          cargo: s.cargo,
          cedula: s.username,
          signature_data: s.signature_data || '',
        });
      }
    }
    if (Array.isArray(customSignatures)) {
      for (const cs of customSignatures) {
        if (cs && cs.name) sigList.push(cs);
      }
    }

    if (sigList.length > 0) {
      bodyChildren.push(new Paragraph({ spacing: { before: 360, after: 80 }, children: [] }));
      const sigRows = [];
      const perRow = Math.min(3, sigList.length);
      for (let i = 0; i < sigList.length; i += perRow) {
        const slice = sigList.slice(i, i + perRow);
        sigRows.push(
          new TableRow({
            children: slice.map((sig) => {
              const sigBuf = dataUrlToBuffer(sig.signature_data);
              const cellChildren = [];
              if (sigBuf) {
                cellChildren.push(
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 40, after: 20 },
                    children: [
                      new ImageRun({
                        data: sigBuf,
                        type: 'png',
                        transformation: { width: 130, height: 48 },
                      }),
                    ],
                  })
                );
              } else {
                cellChildren.push(new Paragraph({ spacing: { before: 280, after: 20 }, children: [] }));
              }
              cellChildren.push(
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: '____________________________', size: 16, color: '334155', font: 'Calibri' })],
                })
              );
              cellChildren.push(
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: String(sig.name), bold: true, size: 16, font: 'Calibri' })],
                })
              );
              cellChildren.push(
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: String(sig.cargo || ''), size: 14, color: '475569', font: 'Calibri' })],
                })
              );
              if (sig.cedula) {
                cellChildren.push(
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new TextRun({ text: `C.C. ${sig.cedula}`, size: 13, color: '64748B', font: 'Calibri' })],
                  })
                );
              }
              return new TableCell({
                width: { size: Math.floor(100 / slice.length), type: WidthType.PERCENTAGE },
                borders: {
                  top: { style: BorderStyle.NONE },
                  bottom: { style: BorderStyle.NONE },
                  left: { style: BorderStyle.NONE },
                  right: { style: BorderStyle.NONE },
                },
                children: cellChildren,
              });
            }),
          })
        );
      }

      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: { style: BorderStyle.NONE },
            bottom: { style: BorderStyle.NONE },
            left: { style: BorderStyle.NONE },
            right: { style: BorderStyle.NONE },
            insideHorizontal: { style: BorderStyle.NONE },
            insideVertical: { style: BorderStyle.NONE },
          },
          rows: sigRows,
        })
      );
    }

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              size: orientation === 'landscape' ? { width: 15840, height: 12240 } : { width: 12240, height: 15840 },
              margin: { top: 1400, right: 900, bottom: 1100, left: 900, header: 400, footer: 400 },
            },
          },
          headers: { default: headerObj },
          footers: { default: footerObj },
          children: bodyChildren,
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    const safeName = String(filename).replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.docx$/i, '') + '.docx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.send(buffer);
  } catch (err) {
    console.error('[Export DOCX Error]', err);
    res.status(500).json({ error: `No se pudo generar el archivo Word: ${err.message}` });
  }
});

module.exports = router;
