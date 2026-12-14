#!/bin/bash
# Copies the live Vercel/Neon data to this server. Safe to repeat: the live database is only ever read,
# and the result is built in a new database that replaces "founderscdi" only after every check passes.
#   migrate-from-vercel.sh          build and check only (founderscdi_new)
#   migrate-from-vercel.sh --media  only fetch the files (fails while Vercel still blocks them)
#   migrate-from-vercel.sh --swap   also put it in use (the previous one is kept as founderscdi_old_<time>)
set -euo pipefail; umask 077
W=/var/lib/founderscdi-migrate; U=/var/lib/founderscdi/uploads; N=founderscdi_new; mkdir -p "$W"; cd "$W"
( . /etc/founderscdi/neon.env; for k in PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE PGSSLMODE; do echo "$k=${!k}"; done ) > "$W/docker.env"; trap 'rm -f "$W/docker.env"' EXIT
live() { docker run -i --rm --env-file "$W/docker.env" -e PGOPTIONS="-c default_transaction_read_only=on" postgres:18-alpine "$@"; }
pg() { (cd /tmp; runuser -u postgres -- "$@"); }
COUNTS="select table_schema||'.'||table_name||'='||(xpath('/row/c/text()',query_to_xml(format('select count(*) c from %I.%I',table_schema,table_name),false,true,'')))[1]::text from information_schema.tables where table_schema in ('public','drizzle') and table_type='BASE TABLE' order by 1"
live psql -XAtqc "$COUNTS" > live.counts
live pg_dump --no-owner --no-acl > live.sql

# media: keep the file type, give every file a safe unique name
grep -oE "https://[a-z0-9-]+\.public\.blob\.vercel-storage\.com/[^\"[:space:]\\\\)<>']+" live.sql | sort -u > blob.txt || true
grep -oE "https?://api\.founderscdi\.uz/uploads/[^\"[:space:]\\\\)<>']+" live.sql | sort -u > old.txt || true
: > map.tsv; : > missing.txt
while read -r u; do p=${u%%\?*}; ext=$(tr 'A-Z' 'a-z' <<<"${p##*.}"); [[ $ext =~ ^[a-z0-9]{2,5}$ ]] || ext=bin
  f="m_$(sha1sum <<<"$u" | cut -c1-20).$ext"
  if [ ! -s "$U/$f" ]; then
    # complete downloads only: curl fails when fewer bytes arrive than the source announced
    curl -fsS --retry 3 -m 600 -o "$U/.part" "$u" 2>/dev/null && [ -s "$U/.part" ] && mv "$U/.part" "$U/$f" || { rm -f "$U/.part"; echo "$u" >> missing.txt; continue; }
  fi
  printf '%s\t/uploads/%s\n' "$u" "$f" >> map.tsv
done < <(cat blob.txt old.txt)
chown founderscdi:founderscdi "$U"/*; chmod 644 "$U"/*
if [ "${1:-}" = --media ]; then echo "media: $(wc -l < map.tsv) copied, $(grep -c blob.vercel missing.txt || true) still blocked at Vercel"; ! grep -q blob.vercel missing.txt; exit; fi

pg dropdb --if-exists $N; pg createdb -O founderscdi $N; pg psql -qc "revoke all on database $N from public"
grep -vE '^(SET transaction_timeout|\\(un)?restrict)' live.sql > load.sql
runuser -u founderscdi -- env PGHOST=/var/run/postgresql psql -XqAt -v ON_ERROR_STOP=1 --single-transaction -d $N < load.sql > /dev/null
pg psql -XAtqd $N -c "$COUNTS" > new.counts
diff live.counts new.counts && echo "row counts match: $(wc -l < new.counts) tables, $(awk -F= '{s+=$2} END{print s}' new.counts) rows" || { echo "ROW COUNTS DIFFER (someone may be using the site): run again"; exit 1; }

# the same data, with links to the copied files
python3 - <<'P' > load2.sql
import re
m=dict(l.rstrip('\n').split('\t') for l in open('map.tsv')); t=open('load.sql',encoding='utf-8').read()
if m: t=re.sub('|'.join(re.escape(k) for k in sorted(m,key=len,reverse=True)),lambda x:m[x.group(0)],t)
print(t,end='')
P
pg dropdb $N; pg createdb -O founderscdi $N; pg psql -qc "revoke all on database $N from public"
runuser -u founderscdi -- env PGHOST=/var/run/postgresql psql -XqAt -v ON_ERROR_STOP=1 --single-transaction -d $N < load2.sql > /dev/null
pg psql -XAtqd $N -c "$COUNTS" | diff new.counts - && echo "row counts still match after rewriting links"
echo "files: $(wc -l < map.tsv) copied, $(wc -l < missing.txt) not available at the source, $(du -sh "$U" | cut -f1)"; cat missing.txt
echo "links to Vercel storage left: $(grep -c 'blob.vercel-storage.com' load2.sql || true)"
if [ "${1:-}" = --swap ]; then
  systemctl stop founderscdi
  pg psql -qc "alter database founderscdi rename to founderscdi_old_$(date +%Y%m%d%H%M%S)" -c "alter database $N rename to founderscdi"
  systemctl start founderscdi; sleep 5; curl -fsS http://127.0.0.1:3200/api/health; echo
fi
