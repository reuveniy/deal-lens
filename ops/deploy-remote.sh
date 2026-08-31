#!/usr/bin/env bash
# Droplet-side deploy: sync to origin/main, rebuild, restart, verify.
# This is the forced command for the CI deploy key (authorized_keys), so that
# key can deploy and nothing else. Also runnable directly over a normal SSH
# session for a manual deploy.
#
# Everything lives inside main(): the git reset below rewrites THIS file while
# it is running, and bash reads scripts incrementally — the function body is
# fully parsed before execution, and the trailing `main; exit` line ensures
# nothing is read from the (replaced) file afterwards.
set -euo pipefail

main() {
  local repo=/opt/deal-lens
  local compose="docker compose -f $repo/ops/docker-compose.yml --env-file $repo/ops/.env"

  cd "$repo"
  git fetch -q origin main
  git reset -q --hard origin/main
  echo "deploying $(git log --oneline -1)"

  $compose up -d --build 2>&1 | tail -5

  # Prometheus mounts its config read-only from the repo; a SIGHUP makes it
  # reload rule/scrape changes that arrived with this deploy.
  docker kill -s HUP deallens-prometheus-1 >/dev/null 2>&1 || true

  # Wait for the app to come back healthy before declaring success.
  for _ in $(seq 1 30); do
    if docker exec deallens-app-1 wget -qO- http://127.0.0.1:3000/api/health 2>/dev/null; then
      echo
      echo "deploy OK"
      return 0
    fi
    sleep 5
  done

  echo "deploy FAILED: app not healthy after 150s" >&2
  docker logs deallens-app-1 2>&1 | tail -20 >&2
  return 1
}

main "$@"; exit
