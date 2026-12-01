# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Vault Heist butuh Node (backend) + JDK (kompilasi & eksekusi Java peserta).
#
# Riwayat bug yang membuat file ini berbentuk begini:
#   1. `ENV NODE_ENV=production` sebelum `npm ci` -> npm melewati
#      devDependencies -> `vite` tidak ada -> "sh: 1: vite: not found".
#   2. `npm prune --omit=dev` di image yang sama -> shim bin tidak dibuat
#      ulang -> `cross-env`/`tsx` tidak bisa dipanggil.
#
# Solusi: multi-stage. Tahap build memakai SEMUA dependensi (butuh vite),
# tahap runtime melakukan `npm ci --omit=dev` dari nol sehingga shim bin
# dibuat normal oleh npm, bukan sisa prune.
# ---------------------------------------------------------------------------

# ===========================================================================
# Stage 1 - build frontend
# ===========================================================================
FROM node:22-bookworm-slim AS build

WORKDIR /app

# Jangan set NODE_ENV=production di sini: npm akan melewati devDependencies
# dan `vite` tidak terpasang.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Vite memakai mode production sendiri lewat `npm run build`.
RUN npm run build

# ===========================================================================
# Stage 2 - runtime (Node + JDK, hanya dependensi produksi)
# ===========================================================================
FROM node:22-bookworm-slim AS runtime

ENV DEBIAN_FRONTEND=noninteractive
ENV NODE_ENV=production

# JDK headless: cukup javac + java, tanpa GUI. Di bookworm paket ini =
# OpenJDK 17, dan engine proyek sudah diverifikasi compile dengan --release 17.
RUN apt-get update \
    && apt-get install -y --no-install-recommends default-jdk-headless \
    && rm -rf /var/lib/apt/lists/*

# Gagal di sini jauh lebih baik daripada container hidup tapi semua submission
# error. Server juga menolak start bila javac tidak ada (lihat bootstrap).
RUN javac -version && java -version

WORKDIR /app

# Dependensi produksi saja, diinstal bersih oleh npm sehingga
# node_modules/.bin/tsx benar-benar ada.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund \
    && npm cache clean --force

# Hasil build frontend dari stage sebelumnya.
COPY --from=build /app/dist ./dist

# Sumber yang dibaca saat runtime:
#   engine/ -> model .java + validator (dikompilasi saat server start)
#   src/    -> dijalankan langsung oleh tsx (tanpa langkah transpile terpisah)
COPY --chown=node:node engine ./engine
COPY --chown=node:node src ./src

# Server menulis sandbox/<playerId>/ dan engine/*.class saat runtime,
# jadi direktori ini harus bisa ditulis user non-root.
RUN mkdir -p sandbox \
    && chown -R node:node sandbox engine

USER node

# Railway meng-inject PORT. Server membaca process.env.PORT ?? 3001.
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["npm", "start"]
