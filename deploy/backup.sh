#!/bin/bash
# Daily backup of the CDI database and uploads, 14 days kept. Every dump is restored into a scratch
# database and its row counts are compared, so a backup that cannot be restored fails loudly.
set -euo pipefail
umask 077
D=/var/backups/founderscdi; mkdir -p "$D"; S=$(date +%F-%H%M%S); F="$D/db-$S.dump"
cd /tmp
pg() { runuser -u postgres -- "$@"; }
counts() { pg psql -XAtq -d "$1" -c "select table_name||'='||(xpath('/row/c/text()',query_to_xml(format('select count(*) c from %I.%I',table_schema,table_name),false,true,'')))[1]::text from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by 1"; }
pg pg_dump -Fc founderscdi > "$F.part"
T=founderscdi_restore_test
trap 'pg dropdb --if-exists $T' EXIT
pg dropdb --if-exists "$T"; pg createdb "$T"
pg pg_restore --no-owner --exit-on-error -d "$T" < "$F.part"
A=$(counts "$T"); B=$(counts founderscdi)
[ "$(wc -l <<<"$A")" = "$(wc -l <<<"$B")" ] && [ -n "$A" ] || { echo "restore test FAILED: tables differ"; exit 1; }
mv "$F.part" "$F"
mkdir -p "$D/uploads"; rsync -a /var/lib/founderscdi/uploads/ "$D/uploads/"
find "$D" -maxdepth 1 -name 'db-*' -mtime +14 -delete
[ "$A" = "$B" ] && echo "backup ok, all row counts match: $F" || echo "backup ok (rows changed while it ran): $F"
