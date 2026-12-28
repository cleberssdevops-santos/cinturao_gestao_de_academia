#!/usr/bin/env bash
# Restore do PostgreSQL a partir de um dump custom criado por backup-db.sh.
# Uso: ./scripts/restore-db.sh <arquivo.dump>
# Requer pg_restore instalado e DATABASE_URL definido no ambiente ou no arquivo .env da raiz.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FILE="${1:-}"

if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
  echo "Uso: ./scripts/restore-db.sh <arquivo.dump>" >&2
  exit 1
fi

if [ -z "${DATABASE_URL:-}" ] && [ -f "$ROOT_DIR/.env" ]; then
  DATABASE_URL="$(grep -E '^DATABASE_URL=' "$ROOT_DIR/.env" | head -n1 | cut -d= -f2- | tr -d '"' | tr -d "'")"
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "Erro: DATABASE_URL não definido (ambiente ou .env)." >&2
  exit 1
fi

pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" "$FILE"
echo "Restore concluído a partir de: $FILE"
