#!/bin/sh
# Sauvegarde quotidienne de la base, 30 jours conservés.
# cron : 17 3 * * * /opt/plan-voyage/deploy/backup.sh
set -eu
cd "$(dirname "$0")/.."
DIR="${PV_BACKUP_DIR:-/var/backups/plan-voyage}"
mkdir -p "$DIR"
python3 server/app.py backup "$DIR/plan-voyage-$(date +%Y%m%d-%H%M%S).db"
find "$DIR" -name 'plan-voyage-*.db' -mtime +30 -delete
