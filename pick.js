// 사용법: node pick.js
// 쿠팡 골드박스 + 카테고리 베스트에서 게시 후보를 골라 output/<날짜>/ 에 저장합니다.
import fs from 'node:fs';
import path from 'node:path';
import { CoupangClient, CATEGORIES } from './src/coupang.js';
import { threadsCaption, threadsCaptionNoLink, instagramCaption } from './src/caption.js';
import { reviewHtml } from './src/review.js';
import { linkPageHtml } from './src/linkpage.js';
import { renderCard } from './src/card.js';
import { valueItems } from './src/value.js';

const ROOT = import.meta.dirname;
const HISTORY_FILE = path.join(ROOT, 'data', 'history.json');
const SITE_SUB_ID = 'site'; // 링크 페이지에서 나온 클릭·판매를 쿠팡 실적에서 따로 보기 위한 구분값
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadEnv() {
  try { process.loadEnvFile(path.join(ROOT, '.env')); } catch { /* 환경변수로 직접 줄 수도 있음 */ }
}

function normalize(p, source, fallbackCategory) {
  return {
    id: String(p.productId),
    name: p.productName,
    price: Number(p.productPrice),
    image: p.productImage,
    url: p.productUrl, // 파트너스 추적이 포함된 링크
    // 베스트는 요청한 분야명으로 표시 (쿠팡이 '출산/유아' 같은 세부 분류를 줄 때가 있음)
    category: fallbackCategory || p.categoryName || '',
    rank: p.rank ?? null,
    rocket: Boolean(p.isRocket),
    freeShipping: Boolean(p.isFreeShipping),
    source,
  };
}

function score(item) {
  let s = 0;
  if (item.source === 'goldbox') s += 40;          // 할인 상품 우선
  if (item.rank) s += Math.max(0, 30 - item.rank); // 순위가 높을수록
  if (item.rocket) s += 5;
  if (item.freeShipping) s += 3;
  return s;
}

// API가 준 긴 추적 링크 → 상품 원래 주소 → 딥링크 API로 짧은 파트너스 링크 (link.coupang.com/a/...)
function productPageUrl(item) {
  let q;
  try { q = new URL(item.url).searchParams; } catch { return null; }
  const params = new URLSearchParams();
  if (q.get('itemId')) params.set('itemId', q.get('itemId'));
  if (q.get('vendorItemId')) params.set('vendorItemId', q.get('vendorItemId'));
  const qs = params.toString();
  return `https://www.coupang.com/vp/products/${item.id}${qs ? `?${qs}` : ''}`;
}

// field 가 'siteUrl' 이면 링크 페이지용 링크를 따로 넣고, 'url' 이면 게시용 링크(item.url)를 바꿈
async function shortenLinks(client, items, field, subId) {
  if (!items.length) return;
  const targets = items.map((i) => ({ item: i, page: productPageUrl(i) })).filter((t) => t.page);
  let ok = 0;
  for (let n = 0; n < targets.length; n += 10) {
    const batch = targets.slice(n, n + 10);
    try {
      const data = await client.deeplink(batch.map((t) => t.page), subId);
      const byUrl = new Map((data ?? []).map((d) => [d.originalUrl, d.shortenUrl]));
      for (const t of batch) {
        const short = byUrl.get(t.page);
        if (short && field === 'siteUrl') { t.item.siteUrl = short; ok++; }
        else if (short) { t.item.longUrl = t.item.url; t.item.url = short; ok++; }
      }
    } catch (e) {
      console.warn(`  짧은 링크 변환 실패, 긴 링크를 그대로 씁니다: ${e.message}`);
    }
    await sleep(1000);
  }
  if (ok < items.length) console.warn(`  ${items.length - ok}개는 긴 링크를 그대로 씁니다.`);
}

// 상품명 한글 2글자 묶음의 겹침 정도 (0~1). 0.2 이상이면 같은 종류로 봄 (예: 쓰레기봉투끼리)
const SIMILAR = 0.2;
function bigrams(s) {
  const t = s.replace(/[^\p{Script=Hangul}]/gu, '');
  const g = new Set();
  for (let i = 0; i < t.length - 1; i++) g.add(t.slice(i, i + 2));
  return g;
}
function similarity(a, b) {
  const A = bigrams(a), B = bigrams(b);
  let n = 0;
  for (const x of A) if (B.has(x)) n++;
  return (2 * n) / (A.size + B.size || 1);
}

function readHistory() {
  try { return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8')); } catch { return {}; }
}

// 기간 한정 기획 (config.event): until 날짜까지 productIds 순서대로 목록 맨 앞에 넣음.
// 가격과 배송 정보는 매번 API 에서 새로 받고, 이번에 조회되지 않거나 로켓배송이 아닌 상품은 뺌
async function eventItems(client, config, date) {
  const ev = config.event;
  if (!ev || date > ev.until) return [];
  console.log(`· ${ev.label} 불러오는 중 (${ev.until}까지)`);
  const calls = [
    () => client.bestCategory(CATEGORIES[ev.category], { limit: 100, imageSize: config.imageSize }),
    ...ev.searches.map((k) => () => client.search(k, { imageSize: config.imageSize })),
  ];
  const found = new Map();
  for (const call of calls) {
    try {
      for (const p of (await call()) ?? []) {
        // 같은 상품을 여러 판매자가 팔면 로켓배송을 우선
        const old = found.get(String(p.productId));
        if (!old || (!old.isRocket && p.isRocket)) found.set(String(p.productId), p);
      }
    } catch (e) {
      console.warn(`  기획 상품 일부를 불러오지 못했습니다: ${e.message}`);
    }
    await sleep(1000);
  }
  return ev.productIds
    .filter((id) => found.has(id))
    .map((id) => ({ ...normalize(found.get(id), 'event', ev.label), rank: null }))
    .filter((i) => i.rocket && i.price >= config.minPrice && i.price <= config.maxPrice);
}

async function main() {
  loadEnv();
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
  const client = new CoupangClient({
    accessKey: process.env.COUPANG_ACCESS_KEY,
    secretKey: process.env.COUPANG_SECRET_KEY,
    subId: process.env.COUPANG_SUB_ID,
  });

  const unknown = config.categories.filter((c) => !CATEGORIES[c]);
  if (unknown.length) throw new Error(`config.json 의 알 수 없는 카테고리: ${unknown.join(', ')}\n사용 가능: ${Object.keys(CATEGORIES).join(', ')}`);

  const date = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const event = await eventItems(client, config, date);
  const eventIds = new Set(event.map((i) => i.id));

  const all = [];
  if (config.includeGoldbox) {
    console.log('· 골드박스 특가 불러오는 중');
    const data = await client.goldbox({ imageSize: config.imageSize });
    const items = (data ?? []).map((p) => normalize(p, 'goldbox'));
    // 고른 분야만 남김 (분야 정보가 없는 특가 상품은 유지)
    all.push(...items.filter((i) => !i.category || config.categories.some((c) => i.category.includes(c.split('/')[0]))));
    await sleep(1000);
  }
  for (const name of config.categories) {
    console.log(`· ${name} 베스트 불러오는 중`);
    const data = await client.bestCategory(CATEGORIES[name], { limit: config.perCategory, imageSize: config.imageSize });
    all.push(...(data ?? []).map((p) => normalize(p, 'best', name)));
    await sleep(1000);
  }

  const history = readHistory();
  // 오늘 이미 고른 기록은 지우고 다시 고름 (하루에 여러 번 돌려도 후보가 줄지 않도록)
  for (const [id, at] of Object.entries(history)) {
    if (new Date(at).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }) === date) delete history[id];
  }
  const cutoff = Date.now() - config.skipRecentDays * 86400000;
  const seen = new Set();
  const brands = new Set(); // 상품명 첫 단어(대개 브랜드)가 같은 상품은 하나만
  const chosen = []; // 이름이 비슷한 상품(같은 종류)은 하나만
  const perCat = {};
  const isTop = (i) => i.source === 'best' && i.rank === 1; // 분야별 1위는 최근에 골랐어도 항상 맨 앞에
  const regular = all
    .filter((i) => !eventIds.has(i.id))
    .filter((i) => i.price >= config.minPrice && i.price <= config.maxPrice)
    .filter((i) => isTop(i) || !(history[i.id] && Date.parse(history[i.id]) > cutoff))
    .sort((a, b) => isTop(b) - isTop(a) || score(b) - score(a))
    .filter((i) => {
      if (seen.has(i.id)) return false;
      seen.add(i.id);
      const brand = i.name.split(/\s+/)[0].toLowerCase();
      if (brands.has(brand)) return false;
      if (chosen.some((c) => similarity(c.name, i.name) >= SIMILAR)) return false;
      const key = i.category || i.source;
      perCat[key] = (perCat[key] ?? 0) + 1;
      if (perCat[key] > config.maxPerCategory) return false;
      brands.add(brand);
      chosen.push(i);
      return true;
    })
    .slice(0, config.maxItems);
  // 추천 가전: 기존 번호가 바뀌지 않도록 맨 뒤에 추가
  if (config.value) console.log(`· ${config.value.label} 검색하는 중`);
  const value = await valueItems({
    config: config.value,
    date,
    history,
    cutoff,
    bestRank: new Map(all.filter((i) => i.source === 'best').map((i) => [i.id, i.rank])),
    usedIds: [...event, ...regular].map((i) => i.id),
    search: async (k) => (await client.search(k, { imageSize: config.imageSize }))
      .map((p) => ({ ...normalize(p, 'value', config.value.label), rank: null })),
    wait: () => sleep(1500),
  });
  const picked = [...event, ...regular, ...value];

  if (!picked.length) {
    console.log(`\n조건에 맞는 상품이 없습니다 (전체 ${all.length}개 수집). config.json 의 가격 범위나 skipRecentDays 를 조정해 보세요.`);
    return;
  }

  console.log('· 짧은 링크로 바꾸는 중');
  await shortenLinks(client, picked, 'siteUrl', SITE_SUB_ID); // 긴 링크가 남아 있을 때 먼저 만듦
  await shortenLinks(client, [...event, ...regular], 'url');
  await shortenLinks(client, value, 'url', config.value?.subId); // 추천 가전은 다른 Threads 계정에 올리므로 실적을 따로 봄
  for (const [n, i] of picked.entries()) {
    i.no = n + 1; // 링크 페이지 번호 (인스타 문구에서 "N번"으로 안내)
    i.captions = { threads: threadsCaption(i), threadsNoLink: threadsCaptionNoLink(i), instagram: instagramCaption(i) };
  }

  const outDir = path.join(ROOT, 'output', date);
  fs.mkdirSync(outDir, { recursive: true });

  // 인스타 피드용 카드 이미지 (output/<날짜>/cards, site/cards)
  console.log('· 인스타 카드 이미지 만드는 중');
  const cardDirs = [path.join(outDir, 'cards'), path.join(ROOT, 'site', 'cards')];
  for (const d of cardDirs) fs.mkdirSync(d, { recursive: true });
  for (const i of picked) {
    try {
      const { png, jpg } = await renderCard(i, { brandName: config.brand?.name });
      i.card = `${i.no}.png`;
      i.jpg = `${i.no}.jpg`;
      for (const d of cardDirs) {
        fs.writeFileSync(path.join(d, i.card), png);
        fs.writeFileSync(path.join(d, i.jpg), jpg);
      }
    } catch (e) {
      console.warn(`  ${i.no}번 카드 실패: ${e.message}`);
    }
  }

  fs.writeFileSync(path.join(outDir, 'items.json'), JSON.stringify(picked, null, 2));
  fs.writeFileSync(path.join(outDir, 'review.html'), reviewHtml(picked, { date, cardBase: 'cards/' }));
  fs.mkdirSync(path.join(ROOT, 'site'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'site', 'index.html'), linkPageHtml(picked, { date, brand: config.brand }));
  // 자동 게시(post.js)가 읽는 오늘의 상품 목록
  fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'data', 'today.json'), JSON.stringify({ date, items: picked }, null, 2) + '\n');
  // GitHub Pages 에 게시 문구 페이지를 숨은 주소(/<REVIEW_SLUG>/)로 함께 올림
  const slug = process.env.REVIEW_SLUG;
  if (slug) {
    fs.mkdirSync(path.join(ROOT, 'site', slug), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'site', slug, 'index.html'), reviewHtml(picked, { date, cardBase: '../cards/' }));
  }

  const now = new Date().toISOString();
  for (const i of picked) history[i.id] = now;
  fs.mkdirSync(path.dirname(HISTORY_FILE), { recursive: true });
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2));

  console.log(`\n${picked.length}개를 골랐습니다 (기획 ${event.length}개, 일반 ${regular.length}개, ${config.value?.label ?? '추가'} ${value.length}개).`);
  picked.forEach((i, n) => console.log(`${String(n + 1).padStart(2)}. [${i.source === 'goldbox' ? '특가' : i.source === 'event' ? i.category : i.source === 'value' ? i.category : `${i.category} ${i.rank}위`}] ${i.name.slice(0, 40)} · ${i.price.toLocaleString('ko-KR')}원`));
  console.log(`\n검토 페이지: ${path.join(outDir, 'review.html')}`);
  console.log(`링크 페이지: ${path.join(ROOT, 'site', 'index.html')}`);
}

main().catch((e) => { console.error(`\n오류: ${e.message}`); process.exit(1); });
