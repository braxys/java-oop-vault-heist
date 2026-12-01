# syntax=docker/dockerfile:1

# Vault Heist butuh Node (backend) + JDK (kompilasi & eksekusi Java peserta).
# Debian slim dipilih karena paket `default-jdk-headless` = OpenJDK 17,
# dan engine Java proyek ini sudah diverifikasi compile dengan --release 17.
FROM node:22-bookworm-slim

ENV NODE_ENV=production
ENV DEBIAN_FRONTEND=noninteractive

# JDK headless: cukup javac + java, tanpa GUI. fontconfig/gnupg ikut ditarik
# sebagai dependensi; dibersihkan di layer yang sama agar image tidak membengkak.
RUN apt-get update \
    && apt-get install -y --no-install-recommends default-jdk-headless \
    && rm -rf /var/lib/apt/lists/*

# Verifikasi javac tersedia saat build. Kalau image tanpa JDK, build gagal di
# sini — jauh lebih baik daripada server hidup tapi semua submission error.
RUN javac -version && java -version

WORKDIR /app

# Dependency dulu (layer cache): package.json berubah jarang dibanding src/.
COPY package.json package-lock.json ./
RUN npm ci

# Sumber + build frontend. `vite build` menghasilkan dist/ yang disajikan
# express.static saat runtime.
COPY . .
RUN npm run build

# engine/*.class dan dist/ tidak ikut dari host (lihat .dockerignore).
# Server mengompilasi engine saat start (ensureEngineCompiled), jadi tidak ada
# langkah build Java terpisah di sini.

EXPOSE 3001

# Railway meng-inject PORT. Server membaca process.env.PORT ?? 3001.
CMD ["npm", "start"]
