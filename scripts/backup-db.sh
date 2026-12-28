#!/usr/bin/env bash
# Backup do PostgreSQL em formato custom (pg_dump).
# Uso: ./scripts/backup-db.sh [diretorio_destino]
# Requer pg_dump instalado e DATABASE_URL definido no ambiente ou no arquivo .env da raiz.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEST_DIR="${1:-$ROOT_DIR/backups}"

if [ -z "${DATABASE_URL:-}" ] && [ -f "$ROOT_DIR/.env" ]; then
  DATABASE_URL="$(grep -E '^DATABASE_URL=' "$ROOT_DIR/.env" | head -n1 | cut -d= -f2- | tr -d '"' | tr -d "'")"
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "Erro: DATABASE_URL não definido (ambiente ou .env)." >&2
  exit 1
fi

mkdir -p "$DEST_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$DEST_DIR/keybjj-backup-$STAMP.dump"

pg_dump --dbname="$DATABASE_URL" --format=custom --no-owner --file="$OUT"
echo "Backup criado: $OUT"
