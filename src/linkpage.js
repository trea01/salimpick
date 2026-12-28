// 인스타 프로필 링크용 상품 모음 페이지 (site/index.html)
import { DISCLOSURE, won } from './caption.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function label(item) {
  return item.source === 'goldbox' ? '오늘의 특가' : item.source === 'event' ? item.category : `${item.category} 인기 ${item.rank}위`;
}

export function linkPageHtml(items, { date, brand }) {
  const name = brand?.name || '살림픽';
  const tagline = brand?.tagline || '쿠팡 인기 순위·특가를 매일 추려요';
  const insta = brand?.instagram ? `<a class="insta" href="https://www.instagram.com/${esc(brand.instagram)}/" rel="noopener">@${esc(brand.instagram)}</a>` : '';
  const [y, m, d] = date.split('-');
  const cats = [...new Set(items.map((i) => i.category).filter(Boolean))]; // 분야 탭 (나온 순서대로)
  // 분야 탭 안 번호: 인기 순위대로, 특가·기획 상품은 그 뒤에
  const catNo = new Map();
  for (const c of cats) {
    items.filter((i) => i.category === c)
      .sort((a, b) => (a.source !== 'best') - (b.source !== 'best') || (a.source === 'best' ? a.rank - b.rank : a.no - b.no))
      .forEach((i, n) => catNo.set(i, n + 1));
  }

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(name)} · 오늘의 추천</title>
<meta property="og:title" content="${esc(name)} · ${Number(m)}월 ${Number(d)}일 추천">
<meta property="og:description" content="${esc(tagline)}">
${items[0]?.image ? `<meta property="og:image" content="${esc(items[0].image)}">` : ''}
<style>
  :root { --bg:#FFF8F1; --fg:#2B2119; --muted:#7A6B5F; --card:#fff; --line:#F0E2D3; --accent:#F26B1D; }
  * { box-sizing:border-box; }
  body { margin:0; font:15px/1.5 system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif; background:var(--bg); color:var(--fg); }
  .wrap { max-width:520px; margin:0 auto; padding:28px 16px 48px; }
  header { text-align:center; margin-bottom:14px; }
  h1 { font-size:24px; margin:0; letter-spacing:-0.02em; }
  .tagline { margin:2px 0 0; color:var(--muted); }
  .insta { display:inline-block; margin-top:6px; color:var(--accent); text-decoration:none; font-weight:600; }
  .date { display:inline-block; margin-top:12px; padding:4px 12px; border-radius:99px; background:var(--accent); color:#fff; font-size:13px; font-weight:700; }
  .notice { font-size:12px; color:var(--muted); background:#fff; border:1px solid var(--line); border-radius:10px; padding:10px 12px; margin:16px 0; }
  .tabs { display:flex; gap:6px; overflow-x:auto; margin:0 0 12px; padding-bottom:2px; }
  .tabs button { flex:none; border:1px solid var(--line); background:#fff; color:var(--fg); border-radius:99px; padding:6px 12px; font:inherit; font-size:13px; font-weight:700; cursor:pointer; }
  .tabs button.on { background:var(--fg); border-color:var(--fg); color:#fff; }
  ol { list-style:none; margin:0; padding:0; display:grid; gap:12px; }
  li a { display:grid; grid-template-columns:28px 88px 1fr; gap:12px; align-items:center; background:var(--card); border:1px solid var(--line); border-radius:14px; padding:10px 12px 10px 10px; color:inherit; text-decoration:none; }
  li a:active { transform:scale(0.99); }
  .no { font-size:20px; font-weight:800; color:var(--accent); text-align:center; }
  img { width:88px; height:88px; object-fit:contain; background:#fff; border-radius:10px; }
  .tag { font-size:11px; font-weight:700; color:var(--accent); }
  .name { font-size:14px; line-height:1.35; margin:2px 0 4px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  .row { display:flex; justify-content:space-between; align-items:center; gap:8px; }
  .price { font-weight:800; font-size:16px; }
  .ship { font-size:11px; color:var(--muted); }
  .go { font-size:12px; font-weight:700; color:#fff; background:var(--fg); padding:5px 10px; border-radius:8px; white-space:nowrap; }
  footer { margin-top:24px; text-align:center; font-size:12px; color:var(--muted); }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>${esc(name)}</h1>
    <p class="tagline">${esc(tagline)}</p>
    ${insta}
    <div><span class="date">${y}.${m}.${d} 오늘의 추천</span></div>
  </header>
  <p class="notice">${esc(DISCLOSURE)}<br>가격은 ${Number(m)}월 ${Number(d)}일 기준이며 쿠팡에서 바뀔 수 있어요.</p>
${cats.length > 1 ? `  <nav class="tabs"><button class="on" data-cat="">전체</button>${cats.map((c) => `<button data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</nav>\n` : ''}  <ol>
${items.map((i) => `    <li id="${i.no}" data-cat="${esc(i.category)}" data-cat-no="${catNo.get(i) ?? 99}"><a href="${esc(i.siteUrl || i.url)}" target="_blank" rel="sponsored nofollow noopener">
      <span class="no">${i.no}</span>
      <img src="${esc(i.image)}" alt="" loading="lazy">
      <span>
        <span class="tag">${esc(label(i))}</span>
        <span class="name">${esc(i.name)}</span>
        <span class="row">
          <span><span class="price">${won(i.price)}</span> <span class="ship">${[i.rocket && '로켓배송', i.freeShipping && '무료배송'].filter(Boolean).join(' · ')}</span></span>
          <span class="go">쿠팡에서 보기</span>
        </span>
      </span>
    </a></li>`).join('\n')}
  </ol>
  <footer>${esc(name)} · 매일 업데이트</footer>
</div>
<script>
  const tabs = document.querySelectorAll('.tabs button');
  const list = document.querySelector('ol');
  const lis = [...list.children];
  tabs.forEach((b) => b.addEventListener('click', () => {
    const cat = b.dataset.cat;
    const key = (li) => Number(cat ? li.dataset.catNo : li.id); // 분야 탭은 1번부터 다시, 전체는 원래 번호
    tabs.forEach((t) => t.classList.toggle('on', t === b));
    lis.forEach((li) => { li.hidden = Boolean(cat) && li.dataset.cat !== cat; });
    lis.slice().sort((x, y) => key(x) - key(y)).forEach((li) => {
      list.appendChild(li);
      li.querySelector('.no').textContent = key(li);
    });
  }));
</script>
</body>
</html>
`;
}
