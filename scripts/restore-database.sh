#!/usr/bin/env bash
# Loads a backup into a NEW project that has the migrations and nothing else.
#   DATABASE_URL=... BACKUP_PASSPHRASE=... scripts/restore-database.sh backup.sql.gz.gpg
# Run `supabase db push` against the new project first. It refuses to touch a database that has users.
set -euo pipefail
backup=${1:?Usage: restore-database.sh <backup file>}
: "${DATABASE_URL:?Set DATABASE_URL to the new project}" "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

users=$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -qtAc 'select count(*) from auth.users')
if [[ "$users" != 0 ]]; then
  echo "This database already has $users users. Restore into a new project only." >&2
  exit 1
fi
gpg --batch --quiet --decrypt --passphrase-fd 3 --pinentry-mode loopback "$backup" 3<<<"$BACKUP_PASSPHRASE" \
  | gunzip > "$work/data.sql"

# The migrations put reference data in place. The backup holds the current version of it.
cat > "$work/clear.sql" <<'SQL'
do $$
declare t record;
begin
  for t in select schemaname, tablename from pg_tables where schemaname in ('public', 'private') loop
    execute format('truncate table %I.%I cascade', t.schemaname, t.tablename);
  end loop;
end $$;
SQL
# Triggers and foreign keys are off while loading, so nothing is notified, audited or renumbered.
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q --single-transaction \
  -c 'set client_min_messages = warning' -c 'set session_replication_role = replica' \
  -f "$work/clear.sql" -c 'delete from storage.buckets' -f "$work/data.sql" > /dev/null
echo 'Restored. Copy the files back next: node scripts/files.mjs upload <folder>'
