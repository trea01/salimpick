// 인스타 피드용 상품 카드 이미지 (1080×1350 PNG)
import fs from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import jpeg from 'jpeg-js';
import { won } from './caption.js';

const W = 1080, H = 1350;
const FONT = "'Noto Sans CJK KR', 'Noto Sans KR', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";
const C = { bg: '#FFF4E8', fg: '#2B2119', muted: '#7A6B5F', accent: '#F26B1D', white: '#FFFFFF' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 글자 폭 대략 계산 (한글 1em, 영문·숫자 약 0.55em)
function textWidth(s, size) {
  let w = 0;
  for (const ch of s) {
    if (/[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF\u4E00-\u9FFF]/.test(ch)) w += 1;
    else if (ch === ' ') w += 0.3;
    else if (/[A-Z0-9]/.test(ch)) w += 0.62;
    else w += 0.52;
  }
  return w * size;
}

function wrap(text, size, maxWidth, maxLines) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (textWidth(next, size) <= maxWidth) { cur = next; continue; }
    if (cur) lines.push(cur);
    cur = word;
    // 한 단어가 너무 길면 글자 단위로 자름
    while (textWidth(cur, size) > maxWidth) {
      let cut = cur.length;
      while (cut > 1 && textWidth(cur.slice(0, cut), size) > maxWidth) cut--;
      lines.push(cur.slice(0, cut));
      cur = cur.slice(cut);
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > 1 && textWidth(`${last}…`, size) > maxWidth) last = last.slice(0, -1);
    kept[maxLines - 1] = `${last}…`;
    return kept;
  }
  return lines;
}

async function imageDataUri(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`상품 이미지를 받지 못했습니다 (HTTP ${res.status})`);
  const type = res.headers.get('content-type')?.split(';')[0] || 'image/jpeg';
  return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`;
}

export function cardSvg(item, { brandName = '살림픽', image } = {}) {
  const badge = item.source === 'goldbox' ? '오늘의 특가' : item.source === 'event' ? item.category : `${item.category} 인기 ${item.rank}위`;
  const badgeSize = 30;
  const badgeW = textWidth(badge, badgeSize) + 72;
  const nameLines = wrap(item.name, 44, 920, 2);
  const ship = [item.rocket && '로켓배송', item.freeShipping && '무료배송'].filter(Boolean).join(' · ');

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <text x="80" y="104" font-family="${FONT}" font-size="46" font-weight="800" fill="${C.fg}">${esc(brandName)}</text>
  <rect x="${1000 - badgeW}" y="58" width="${badgeW}" height="62" rx="31" fill="${C.accent}"/>
  <text x="${1000 - badgeW / 2}" y="100" text-anchor="middle" font-family="${FONT}" font-size="${badgeSize}" font-weight="700" fill="${C.white}">${esc(badge)}</text>

  <rect x="80" y="150" width="920" height="760" rx="36" fill="${C.white}"/>
  ${image ? `<image x="130" y="185" width="820" height="690" preserveAspectRatio="xMidYMid meet" xlink:href="${image}" href="${image}"/>` : ''}
  <circle cx="148" cy="218" r="44" fill="${C.fg}"/>
  <text x="148" y="236" text-anchor="middle" font-family="${FONT}" font-size="48" font-weight="800" fill="${C.white}">${item.no ?? ''}</text>

  ${nameLines.map((l, i) => `<text x="80" y="${990 + i * 58}" font-family="${FONT}" font-size="44" font-weight="700" fill="${C.fg}">${esc(l)}</text>`).join('\n  ')}
  <text x="80" y="${nameLines.length > 1 ? 1168 : 1120}" font-family="${FONT}" font-size="84" font-weight="800" fill="${C.accent}">${esc(won(item.price))}</text>
  ${ship ? `<text x="1000" y="${nameLines.length > 1 ? 1160 : 1112}" text-anchor="end" font-family="${FONT}" font-size="30" font-weight="600" fill="${C.muted}">${esc(ship)}</text>` : ''}

  <rect x="80" y="1204" width="920" height="80" rx="40" fill="${C.fg}"/>
  <text x="540" y="1256" text-anchor="middle" font-family="${FONT}" font-size="34" font-weight="700" fill="${C.white}">구매 링크: 프로필 링크 → ${item.no ?? ''}번 상품</text>
  <text x="540" y="1324" text-anchor="middle" font-family="${FONT}" font-size="22" fill="${C.muted}">광고 · 쿠팡 파트너스 활동으로 수수료를 받을 수 있어요 · 가격은 게시 시점 기준</text>
</svg>`;
}

// PC마다 엉뚱한 글꼴이 잡히지 않도록 OS별 한글 글꼴 파일을 직접 지정
const FONT_SETS = [
  { family: 'Noto Sans CJK KR', files: ['/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'] }, // Linux (GitHub Actions)
  { family: 'Malgun Gothic', files: ['C:/Windows/Fonts/malgun.ttf', 'C:/Windows/Fonts/malgunbd.ttf'] }, // Windows
  { family: 'Apple SD Gothic Neo', files: ['/System/Library/Fonts/AppleSDGothicNeo.ttc'] }, // macOS
];
function fontOptions() {
  for (const set of FONT_SETS) {
    const files = set.files.filter((f) => fs.existsSync(f));
    if (files.length) return { fontFiles: files, loadSystemFonts: false, defaultFontFamily: set.family };
  }
  console.warn('  한글 글꼴을 찾지 못했습니다. (Linux: sudo apt-get install fonts-noto-cjk)');
  return { loadSystemFonts: true };
}

/** 상품 카드를 PNG 와 JPEG(인스타 API 는 JPEG 만 받음)로 만듦 */
export async function renderCard(item, { brandName } = {}) {
  let image;
  try { image = await imageDataUri(item.image); } catch (e) { console.warn(`  ${item.no}번 이미지 없이 만듭니다: ${e.message}`); }
  const svg = cardSvg(item, { brandName, image });
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: W },
    font: fontOptions(),
  });
  const img = resvg.render();
  return { png: img.asPng(), jpg: jpeg.encode({ data: img.pixels, width: img.width, height: img.height }, 90).data };
}
