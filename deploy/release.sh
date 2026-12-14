#!/bin/bash
# release.sh <source.tar.gz>: build a new release beside the running one, switch, check, and go back if it is unhealthy.
set -euo pipefail
B=/opt/founderscdi; R="$B/releases/$(date +%Y%m%d-%H%M%S)"; OLD=$(readlink -f "$B/current" 2>/dev/null || true)
install -d -o founderscdi -g founderscdi "$R"
runuser -u founderscdi -- tar -xzf - -C "$R" < "$1"
# the build is limited so the speaking services on this server stay fast
systemd-run --quiet --wait --pipe --collect -p User=founderscdi -p WorkingDirectory="$R" -p EnvironmentFile=/etc/founderscdi/app.env \
  -p CPUQuota=300% -p MemoryMax=6G -p Nice=10 -E HOME=/var/lib/founderscdi -E NEXT_TELEMETRY_DISABLED=1 -E PATH="$B/node/bin:/usr/bin:/bin" \
  /bin/bash -ec 'npm ci --include=dev --no-audit --no-fund; npx tsx scripts/migrate.ts; NODE_ENV=production npx next build'
ln -sfn "$R" "$B/current.new"; mv -T "$B/current.new" "$B/current"
systemctl restart founderscdi
for i in $(seq 30); do curl -fsS -m 3 http://127.0.0.1:3200/api/health && { echo; echo "live: $R"; exit 0; }; sleep 1; done
echo "unhealthy, going back"; [ -n "$OLD" ] && { ln -sfn "$OLD" "$B/current.new"; mv -T "$B/current.new" "$B/current"; systemctl restart founderscdi; }; exit 1
