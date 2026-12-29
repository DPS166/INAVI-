require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const { initSchema, UPLOAD_DIR } = require('./db');
const { seedIfEmpty, seedSinacExtensions } = require('./seed');
const coreRoutes = require('./routes/coreRoutes');
const moduleRoutes = require('./routes/moduleRoutes');
const sinacRoutes = require('./routes/sinacRoutes');
const enrollmentRoutes = require('./routes/enrollmentRoutes');
const templateRoutes = require('./routes/templateRoutes');
const carnetRoutes = require('./routes/carnetRoutes');
const sinacStudentsRoutes = require('./routes/sinacStudentsRoutes');
const ingresoRoutes = require('./routes/ingresoRoutes');

initSchema();
seedIfEmpty();
seedSinacExtensions();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOAD_DIR));

app.use('/api', coreRoutes);
app.use('/api', moduleRoutes);
app.use('/api', sinacRoutes);
app.use('/api', enrollmentRoutes);
app.use('/api', templateRoutes);
app.use('/api', carnetRoutes);
app.use('/api', sinacStudentsRoutes);
app.use('/api', ingresoRoutes);

app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Error interno del servidor' });
});

const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Sistema Institucional IE Juan Bautista Migani corriendo en http://localhost:${PORT}`);
});
