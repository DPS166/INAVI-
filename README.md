# Sistema de Información y Control Escolar

Réplica funcional en modo local (y lista para despliegue web) basada en el análisis de `https://iemigani.gestionvirtualdocs.com/login.php`, con **los 33 módulos del panel**, **Portal Boletines**, **SCHOLAR v2.0**, base de datos persistente **SQLite** (integrada en Node.js sin servidores externos) y corrección de errores detectados en la plataforma original.

## Credenciales Locales de Acceso
- **Administrador:** Usuario `1117517658` / Contraseña `1117517658` (`DRIGOBERTO PARRA`)
- **Directivo (Coordinación):** Usuario `1117000111` / Contraseña `123456` (`HELENA CASTAÑEDA VARGAS`)
- **Auxiliar Administrativo:** Usuario `1117222333` / Contraseña `123456` (`LUISA FERNANDA ROJAS OSPINA`)
- **Docente:** Usuario `1004567890` / Contraseña `123456` (`CARLOS ANDRÉS MENDOZA RUIZ`)
- **Docente de Apoyo:** Usuario `1007654321` / Contraseña `123456` (`LAURA PATRICIA RAMÍREZ ORTIZ`)
- **Estudiante / Portal Boletines:** Documento `1098765432` / Contraseña `1098765432` (`VALENTINA ROJAS PERDOMO`)

## Ejecución en Modo Local
1. Instalar dependencias (si no están instaladas):
   ```bash
   npm install
   ```
2. **Modo desarrollo** (Backend Express + Vite con recarga rápida):
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:3000`
3. **Modo producción unificado** (1 solo servidor en el puerto `3000`, igual que en la web):
   ```bash
   npm run build
   npm start
   ```
   Abrir `http://localhost:3000`.

## Despliegue en la Web
El proyecto incluye `Dockerfile`, `.env.example` y compilación estática (`dist/`) servida directamente desde Express:
- **Variables de entorno recomendadas:**
  - `PORT=3000`
  - `NODE_ENV=production`
  - `SESSION_SECRET=<clave-larga-aleatoria>`
  - `COOKIE_SECURE=true` (si usas HTTPS)
  - `DB_PATH=/ruta/persistente/migani.db`
  - `UPLOAD_DIR=/ruta/persistente/uploads`
- Compatible con **Render**, **Railway**, **Fly.io**, **Google Cloud Run** o cualquier **VPS** con Node.js 22+.
