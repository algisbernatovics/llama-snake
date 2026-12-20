#!/usr/bin/env bash
# Deploy the hub (and its statically exported games) to the existing
# `llama-snake` Vercel project. Everything is served from one deployment:
#   https://llama-snake.vercel.app/            -> hub
#   https://llama-snake.vercel.app/play/qwen4/ -> Qwen4 game, etc.
set -euo pipefail

cd "$(dirname "$0")/.."
VERCEL_CLI="${VERCEL_CLI:-vercel}"
exec "$VERCEL_CLI" deploy --prod --yes --project llama-snake "$@"
