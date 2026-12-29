FROM node:24-alpine

WORKDIR /app

# Instalar dependencias (incluye vite para compilar el frontend)
COPY package*.json ./
RUN npm ci

# Copiar código fuente, base de datos demo y archivos de identidad
COPY . .

# Compilar frontend React + Vite en dist/
RUN npm run build

# Opcional: limpiar dependencias solo de desarrollo después de compilar
RUN npm prune --omit=dev

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["npm", "start"]
