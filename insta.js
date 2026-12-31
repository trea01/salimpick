// 사용법: node insta.js --check    토큰과 계정만 확인
//         node insta.js --dry-run  올릴 내용만 출력 (게시하지 않음)
//         node insta.js            오늘 상품을 묶어 인스타에 1개 게시 (하루 1번만)
import fs from 'node:fs';
import path from 'node:path';
import * as ig from './src/instagram.js';
import { instagramCarouselCaption } from './src/caption.js';

const ROOT = import.meta.dirname;
const POSTED_FILE = path.join(ROOT, 'data', 'posted.json');
const args = new Set(process.argv.slice(2));
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const kstDate = (t) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

async function main() {
  const opt = readJson(path.join(ROOT, 'config.json'), {}).instagram;
  const token = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
  if (!token) throw new Error('INSTAGRAM_ACCESS_TOKEN 이 없습니다.');
  const who = await ig.account(token, opt.accountId);
  console.log(`· 인스타 계정: @${who.username}`);
  if (args.has('--check')) {
    const q = await ig.publishingLimit(token, opt.accountId);
    console.log(`· 게시 권한 확인됨 (최근 24시간 API 게시 ${q.data?.[0]?.quota_usage ?? '?'}건)`);
    return;
  }

  const today = readJson(path.join(ROOT, 'data', 'today.json'), null);
  const now = kstDate(Date.now());
  if (today?.date !== now) throw new Error(`오늘(${now}) 상품이 아닙니다: ${today?.date}. 번호가 어긋날 수 있어 게시하지 않습니다.`);
  const posted = readJson(POSTED_FILE, { threads: {} });
  posted.instagram ??= {};
  if (Object.values(posted.instagram).some((p) => kstDate(p.at) === now) && !args.has('--dry-run')) {
    console.log('오늘은 이미 게시해서 건너뜁니다.');
    return;
  }
  const done = new Set(Object.values(posted.instagram).flatMap((p) => p.items));
  const items = today.items.filter((i) => i.source !== 'value' && i.jpg && !done.has(i.id)).slice(0, Number(process.env.COUNT) || opt.itemsPerPost);
  if (items.length < 2) { console.log('카드(JPEG)가 있는 새 상품이 2개보다 적어 게시하지 않습니다.'); return; }

  const v = Date.now(); // 어제 같은 번호로 올라간 이미지가 캐시에서 나오지 않도록
  const imageUrls = items.map((i) => `${opt.cardBaseUrl}/${i.jpg}?v=${v}`);
  const caption = instagramCarouselCaption(items);
  console.log(`\n── 게시할 내용 ──\n${caption}\n\n${imageUrls.join('\n')}`);
  for (const u of imageUrls) {
    const r = await fetch(u);
    if (!r.ok || !r.headers.get('content-type')?.startsWith('image/jpeg')) throw new Error(`카드 이미지를 열 수 없습니다 (HTTP ${r.status}): ${u}`);
  }
  if (args.has('--dry-run')) { console.log('\n(--dry-run: 게시하지 않음)'); return; }

  const id = await ig.publishCarousel(token, opt.accountId, { imageUrls, caption });
  const link = await ig.permalink(token, id).catch(() => '');
  posted.instagram[id] = { at: new Date().toISOString(), items: items.map((i) => i.id), link };
  fs.writeFileSync(POSTED_FILE, JSON.stringify(posted, null, 2) + '\n');
  console.log(`\n게시 완료: ${link || id}`);
}

main().catch((e) => { console.error(`\n오류: ${e.message}`); process.exit(1); });
