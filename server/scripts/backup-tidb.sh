#!/usr/bin/env bash
# Respaldo semanal de TiDB con Dumpling. Rota las últimas 4 copias.
# Credenciales SOLO por variables de entorno (nunca en el repositorio).
set -euo pipefail

: "${TIDB_HOST:?Define TIDB_HOST}"
: "${TIDB_USER:?Define TIDB_USER}"
: "${TIDB_PASSWORD:?Define TIDB_PASSWORD}"
TIDB_PORT="${TIDB_PORT:-4000}"
TIDB_DB="${TIDB_DB:-evo}"
BACKUP_DIR="${BACKUP_DIR:-./backups/tidb}"
FECHA="$(date +%Y-%m-%d_%H%M)"
DESTINO="${BACKUP_DIR}/${FECHA}"

mkdir -p "${DESTINO}"

echo "Respaldando TiDB (${TIDB_DB}) en ${DESTINO}…"

if command -v dumpling >/dev/null 2>&1; then
  SSL_ARGS=""
  if [ "${TIDB_SSL:-true}" = "true" ]; then
    SSL_ARGS="--ssl-ca /etc/ssl/certs/ca-certificates.crt"
  fi
  dumpling \
    --host "${TIDB_HOST}" \
    --port "${TIDB_PORT}" \
    --user "${TIDB_USER}" \
    --password "${TIDB_PASSWORD}" \
    --database "${TIDB_DB}" \
    --file "${DESTINO}" \
    --threads 4 \
    --rows 200000 \
    ${SSL_ARGS}
elif command -v mysqldump >/dev/null 2>&1; then
  echo "Dumpling no encontrado; usando mysqldump (modo local)."
  mysqldump -h "${TIDB_HOST}" -P "${TIDB_PORT}" -u "${TIDB_USER}" \
    -p"${TIDB_PASSWORD}" --single-transaction --no-tablespaces --routines "${TIDB_DB}" \
    > "${DESTINO}/${TIDB_DB}.sql"
else
  echo "ERROR: instala Dumpling (https://docs.pingcap.com/tidb/stable/dumpling-overview)." >&2
  exit 1
fi

# Retención: últimas 4 copias
ls -1dt "${BACKUP_DIR}"/*/ 2>/dev/null | tail -n +5 | xargs -r rm -rf
echo "Respaldo completado. Copias conservadas: $(ls -1d "${BACKUP_DIR}"/*/ | wc -l)"
