#!/usr/bin/env bash
# Dumps every row of a database into one encrypted file.
#   DATABASE_URL=... BACKUP_PASSPHRASE=... scripts/backup-database.sh out.sql.gz.gpg
# DATABASE_URL is the Session pooler address of the project. Leave it unset to dump the local database.
# Only data is dumped: the schema, policies, jobs and buckets are all rebuilt from supabase/migrations.
set -euo pipefail
out=${1:?Usage: backup-database.sh <output file>}
: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

target=(--local)
if [[ -n "${DATABASE_URL:-}" ]]; then target=(--remote="$DATABASE_URL"); fi
pnpm exec supabase db dump "${target[@]}" --data-only --use-copy \
  -x storage.buckets_vectors -x storage.vector_indexes -f "$work/data.sql"

# A dump that lost its tables must fail loudly rather than be stored as a good backup.
for table in '"public"."shipments"' '"public"."profiles"' '"auth"."users"' '"storage"."objects"'; do
  grep -qF "COPY $table" "$work/data.sql" || { echo "The dump does not contain $table" >&2; exit 1; }
done
gzip -c "$work/data.sql" | gpg --batch --yes --symmetric --cipher-algo AES256 \
  --passphrase-fd 3 --pinentry-mode loopback -o "$out" 3<<<"$BACKUP_PASSPHRASE"
echo "Wrote $out ($(stat -c %s "$out") bytes)"
