# ig_to_tg_reposter

Node.js/TypeScript engine для Instagram → Telegram reposting. Один codebase, окремий runtime-dir/.env/posts.db на кожен instance.

## Instagram flow

- Публічний profile discovery: logged-out Playwright через SOCKS5 Cloudflare WARP.
- З DOM беруться stable post/reel permalinks; логін, cookies та Instagram credentials не потрібні. Якщо grid недоступний, fallback читає публічний profile embed (зазвичай до 6 останніх постів), перевіряє власника, сортує за датою та ігнорує дочірні елементи carousel. Це обмежене вікно, не повний архів.
- Кожен permalink резолвиться через `@postfetch/core@0.12.x` за схемою Ultimate Media Manager: public page/mobile/embed/GraphQL fallbacks.
- Media завантажується самим ботом через той самий WARP path і upload-иться в Telegram як bytes, тому Instagram CDN headers/short-lived URLs не перекладаються на Telegram.
- Підтримуються single photo, reels/video та mixed photo/video carousels до Telegram media-group limit 10.
- Текст до 1024 UTF-16 символів іде в caption медіа. Довший текст публікується цілим окремим повідомленням після медіа; якщо він перевищує 4096 символів, ділиться за абзацами або реченнями. За помилки під час серії відомі вже надіслані повідомлення видаляються перед наступною спробою.

WARP endpoint задається `WARP_PROXY`; production instance очікує SOCKS5 proxy, напр. `socks5h://127.0.0.1:1080`.

## Commands

```sh
npm run build
npm run start
npm run backfill -- 20
npm run seed -- 8
npm run post-old
```

`backfill` архівує видимі пости без publish. `seed` публікує latest archived N у chronological order усередині вибраної пачки.

## Runtime model

`dist/` і `node_modules/` можуть бути shared із generic repo. Instance тримає власні `.env`, `posts.db`, PM2 config та, за потреби, WARP sidecar.

## Telegram menu policy

The `alyonapsy` instance is an Instagram-to-Telegram publisher. It is a media transport, not a conversational control interface. No persistent reply keyboard is used. The publisher should attach contextual URLs only when a verified permalink exists; delivery status must reflect actual Telegram acknowledgement.

## /help

The `alyonapsy` instance receives `/help`/`/start` through the private `tg-help-listener` service. Publisher logic does not poll Telegram or handle commands; replies are owner-only and do not change repost behaviour.

## Mandrock’s Palace instance

Runtime: `/data/tg_bots/mandrockspalace`, PM2 process `mandrockspalace-reposter`. The launcher in `deploy/mandrockspalace/` reads the existing bot credential at process start; no separate token copy is stored. `IG_MIN_TAKEN_AT` (Unix seconds, inclusive) archives earlier discovered posts without automatically publishing them. The initial cutoff is the verified Reel from 2026-12-08.

Palace uses Telegram Bot API Rich Messages (\`sendRichMessage\`): explicit Instagram source header, ordered inline media, original caption and native link button. Alyona retains the existing media-group format.
