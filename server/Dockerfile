FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
# `tsc` no copia archivos no-TS: la base de conocimiento del asistente viaja
# aparte. Es contenido curado del repo, no datos de pacientes.
COPY --from=build /app/src/modules/ia/conocimiento ./dist/modules/ia/conocimiento
# Logos institucionales (`<token>/hospital-logo.png`) servidos por /logos y
# adjuntos privados de estudios en /data/estudios. `docker compose` monta un
# volumen nombrado encima de cada carpeta: al crearse el volumen, el dueno se
# hereda de estas carpetas, asi el proceso `node` puede escribir en ambas.
RUN mkdir -p /data/logos /data/estudios/tmp && chown -R node:node /data/logos /data/estudios
USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]
