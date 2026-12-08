import 'dotenv/config';
import { Db } from './db.js';
import { InstagramClient } from './instagram.js';
import { TelegramPublisher } from './telegram.js';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`missing required env var: ${name}`);
  return value;
}

const IG_TARGET_ACCOUNT = requireEnv('IG_TARGET_ACCOUNT');
const TG_BOT_TOKEN = requireEnv('TG_BOT_TOKEN');
const TG_CHANNEL_USERNAME = requireEnv('TG_CHANNEL_USERNAME');
const POLL_INTERVAL_MS = Number(process.env.POLL_INTERVAL_MS ?? 300000);
const MIN_TAKEN_AT = Number(process.env.IG_MIN_TAKEN_AT ?? 0);
if (!Number.isSafeInteger(MIN_TAKEN_AT) || MIN_TAKEN_AT < 0) {
  throw new Error('IG_MIN_TAKEN_AT must be a nonnegative Unix timestamp in seconds');
}

const db = new Db();
const ig = new InstagramClient();
const tg = new TelegramPublisher(TG_BOT_TOKEN, TG_CHANNEL_USERNAME);

let stopping = false;
let timer: NodeJS.Timeout | undefined;
let loopPromise: Promise<void> | undefined;

async function pollOnce(): Promise<void> {
  console.log('[index] discovering instagram posts...');
  const refs = await ig.fetchUserPostRefs(IG_TARGET_ACCOUNT, 20);
  console.log(`[index] discovered ${refs.length} visible instagram posts`);

  for (const ref of [...refs].reverse()) {
    if (stopping) return;
    if (db.exists(ref.ig_id)) continue;

    try {
      if (MIN_TAKEN_AT > 0) {
        const metadata = await ig.fetchPost(ref, false);
        if (metadata.ig_id !== ref.ig_id || metadata.taken_at <= 0) {
          throw new Error('cannot establish post identity or timestamp');
        }
        if (metadata.taken_at < MIN_TAKEN_AT) {
          db.insert(metadata);
          console.log(`[index] archived pre-cutoff post ${ref.ig_id} without publishing`);
          continue;
        }
      }
      const post = await ig.fetchPost(ref, true);
      if (post.ig_id !== ref.ig_id || !post.media.length ||
          (MIN_TAKEN_AT > 0 && post.taken_at < MIN_TAKEN_AT)) {
        throw new Error('resolved post failed identity, media or cutoff validation');
      }
      const messageIds = await tg.publishPost(post.text, post.media, post.permalink);
      db.insert(post);
      db.setTelegramMessageIds(post.ig_id, messageIds);
      db.markReposted(post.ig_id);
      console.log(`[index] reposted ${post.ig_id}`);
    } catch (err) {
      console.error(`[index] failed to repost ${ref.ig_id}: ${(err as Error).message}`);
    }
  }
}

async function loop(): Promise<void> {
  try {
    await pollOnce();
  } catch (err) {
    console.error(`[index] poll cycle failed: ${(err as Error).message}`);
    try {
      await ig.login();
      console.log('[index] restarted browser after failure; retrying once now');
      await pollOnce();
      console.log('[index] retry poll succeeded');
    } catch (restartErr) {
      console.error(`[index] immediate retry failed: ${(restartErr as Error).message}`);
    }
  }
  if (!stopping) {
    timer = setTimeout(() => {
      loopPromise = loop();
    }, POLL_INTERVAL_MS);
  }
}

async function main(): Promise<void> {
  await ig.login();
  console.log('[index] browser started, starting poll loop');
  loopPromise = loop();
  await loopPromise;
}

async function shutdown(signal: string): Promise<void> {
  console.log(`[index] received ${signal}, shutting down`);
  stopping = true;
  if (timer) clearTimeout(timer);
  if (loopPromise) await loopPromise;
  await ig.close();
  db.close();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

main().catch(async (err) => {
  console.error('[index] fatal error:', err);
  await ig.close();
  db.close();
  process.exit(1);
});
