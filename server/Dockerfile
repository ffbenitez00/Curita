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
# Logos institucionales (`{id}.png`) servidos por /logos. `docker compose`
# monta `logos_data:/data/logos` encima: al crearse el volumen, el dueno se
# hereda de esta carpeta, asi el proceso `node` puede escribir los archivos.
RUN mkdir -p /data/logos && chown node:node /data/logos
USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]
