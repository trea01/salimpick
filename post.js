// 사용법: node post.js            오늘 고른 상품 중 아직 안 올린 것 1개를 Threads 에 게시
//         node post.js --dry-run  올릴 내용만 출력 (게시하지 않음)
//         node post.js --slot     이번 시간대(12시·18시·21시)에 이미 올렸으면 건너뜀 (예약 실행용)
//         node post.js --check    토큰이 동작하는지만 확인
import fs from 'node:fs';
import path from 'node:path';
import * as threads from './src/threads.js';
import { postedInSlot } from './src/slot.js';

const ROOT = import.meta.dirname;
const TODAY_FILE = path.join(ROOT, 'data', 'today.json');
const POSTED_FILE = path.join(ROOT, 'data', 'posted.json');
const TOKEN_FILE = path.join(ROOT, 'data', 'threads_token.enc');
const args = new Set(process.argv.slice(2));
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch {}

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };

async function maybeRefresh(token, refreshedAt) {
  const age = refreshedAt ? Date.now() - Date.parse(refreshedAt) : Infinity;
  if (age < 7 * 86400000 || !process.env.THREADS_TOKEN_KEY) return token;
  try {
    const fresh = await threads.refresh(token);
    threads.saveToken(TOKEN_FILE, fresh);
    console.log('· 토큰을 갱신했습니다 (60일 연장).');
    return fresh;
  } catch (e) {
    console.warn(`· 토큰 갱신 건너뜀: ${e.message}`);
    return token;
  }
}

async function main() {
  const config = readJson(path.join(ROOT, 'config.json'), {});
  const opt = { linkInReply: true, withImage: true, ...(config.threads || {}) };

  let { token, refreshedAt } = threads.loadToken(TOKEN_FILE);
  const who = await threads.me(token);
  console.log(`· Threads 계정: @${who.username}`);
  if (args.has('--check')) return;
  if (!args.has('--dry-run')) token = await maybeRefresh(token, refreshedAt);

  if (opt.enabled === false) { console.log('config.json 에서 threads.enabled 가 false 라 게시하지 않습니다.'); return; }

  const today = readJson(TODAY_FILE, null);
  if (!today?.items?.length) throw new Error('data/today.json 이 없습니다. 먼저 pick.js 를 실행하세요.');
  const posted = readJson(POSTED_FILE, { threads: {} });
  if (args.has('--slot') && postedInSlot(posted)) { console.log('이번 시간대에 이미 게시해서 건너뜁니다.'); return; }
  const item = today.items.find((i) => i.source !== 'value' && !posted.threads[i.id]) /* 추천 가전은 다른 계정에서 올림 */;
  if (!item) { console.log('오늘 고른 상품은 모두 게시했습니다.'); return; }

  const text = opt.linkInReply ? item.captions.threadsNoLink : item.captions.threads;
  const imageUrl = opt.withImage ? item.image : undefined;
  console.log(`\n── 게시할 내용 (${item.no}번) ──\n${text}\n${imageUrl ? `[이미지] ${imageUrl}\n` : ''}${opt.linkInReply ? `[댓글] ${item.url}\n` : ''}`);
  if (args.has('--dry-run')) { console.log('(--dry-run: 게시하지 않음)'); return; }

  let postId;
  try {
    postId = await threads.publish(token, { text, imageUrl });
  } catch (e) {
    if (!imageUrl) throw e;
    console.warn(`· 이미지 게시 실패, 글만 게시합니다: ${e.message}`);
    postId = await threads.publish(token, { text });
  }
  if (opt.linkInReply) await threads.publish(token, { text: `${item.url}`, replyTo: postId });

  const link = await threads.permalink(token, postId).catch(() => '');
  posted.threads[item.id] = { at: new Date().toISOString(), postId, link };
  fs.writeFileSync(POSTED_FILE, JSON.stringify(posted, null, 2) + '\n');
  console.log(`\n게시 완료: ${link || postId}`);
}

main().catch((e) => { console.error(`\n오류: ${e.message}`); process.exit(1); });
