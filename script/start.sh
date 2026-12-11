#!/usr/bin/env bash
# 本机启动 MCP Inspector 开发页。仓库要求 Node 22.23.4 以上，这里用 nvm 的 22。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
# shellcheck disable=SC1091
. "$NVM_DIR/nvm.sh"
nvm use 22 >/dev/null

if lsof -nP -iTCP:6274 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "6274 已在听，Inspector 已经开着：http://127.0.0.1:6274/"
  exit 0
fi

if [[ ! -d "$ROOT/node_modules" || ! -d "$ROOT/clients/web/node_modules" ]]; then
  npm install --prefix "$ROOT"
fi

cd "$ROOT/clients/web"
exec npm run dev
