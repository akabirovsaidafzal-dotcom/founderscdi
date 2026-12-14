#!/bin/sh
# cron.sh daily|reminders  (CRON_SECRET comes from the unit's EnvironmentFile and never appears in the process list)
set -eu
printf 'header = "Authorization: Bearer %s"\n' "${CRON_SECRET:-}" | curl -fsS -m 290 -K - "http://127.0.0.1:3200/api/cron/$1"
