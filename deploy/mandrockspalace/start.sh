#!/bin/sh
set -eu
export IG_TARGET_ACCOUNT=mandrockspalace
export TG_CHANNEL_USERNAME=mandrockspalace
export POLL_INTERVAL_MS=300000
export WARP_PROXY=socks5h://127.0.0.1:1080
export IG_MIN_TAKEN_AT=1796734460
export TG_RICH_INSTAGRAM=1
export NODE_ENV=production
export TG_BOT_TOKEN="$(cred telegram-bot TG_BOT_TOKEN)"
test -n "$TG_BOT_TOKEN"
exec node /root/projects/bots/ig_to_tg_reposter/dist/index.js
