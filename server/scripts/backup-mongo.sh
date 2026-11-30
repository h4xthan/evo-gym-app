#!/usr/bin/env bash
# Respaldo semanal de MongoDB con mongodump. Rota las últimas 4 copias.
set -euo pipefail

: "${MONGO_URI:?Define MONGO_URI}"

BACKUP_DIR="${BACKUP_DIR:-./backups/mongo}"
FECHA="$(date +%Y-%m-%d_%H%M)"
DESTINO="${BACKUP_DIR}/${FECHA}"

mkdir -p "${DESTINO}"

if ! command -v mongodump >/dev/null 2>&1; then
  echo "ERROR: instala MongoDB Database Tools (mongodump)." >&2
  exit 1
fi

echo "Respaldando MongoDB en ${DESTINO}…"
mongodump --uri="${MONGO_URI}" --out="${DESTINO}" --gzip

ls -1dt "${BACKUP_DIR}"/*/ 2>/dev/null | tail -n +5 | xargs -r rm -rf
echo "Respaldo completado. Copias conservadas: $(ls -1d "${BACKUP_DIR}"/*/ | wc -l)"
