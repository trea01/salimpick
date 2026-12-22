// 검토용 HTML 페이지 (브라우저로 열어서 문구 복사)
import { won } from './caption.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function card(item, i, cardBase) {
  const cardUrl = cardBase && item.card ? `${cardBase}${item.card}` : '';
  const blocks = [
    ['Threads (본문에 링크)', item.captions.threads],
    ['Threads (링크는 댓글로)', item.captions.threadsNoLink],
    ['댓글용 링크', item.url],
    ['Instagram', item.captions.instagram],
  ];
  return `
  <article class="card">
    <div class="media">
      <img src="${esc(cardUrl || item.image)}" alt="" loading="lazy">
      ${cardUrl ? `<a class="dl" href="${esc(cardUrl)}" download="salimpick-${item.no}.png">인스타 카드 저장</a>` : ''}
    </div>
    <div class="body">
      <div class="meta">
        <span class="tag ${item.source}">${item.source === 'goldbox' ? '골드박스 특가' : item.source === 'event' ? esc(item.category) : `${esc(item.category)} ${item.rank ?? ''}위`}</span>
        ${item.rocket ? '<span class="tag">로켓배송</span>' : ''}
        ${item.freeShipping ? '<span class="tag">무료배송</span>' : ''}
      </div>
      <h2>${i + 1}. ${esc(item.name)}</h2>
      <p class="price">${won(item.price)}</p>
      <p><a href="${esc(item.url)}" target="_blank" rel="noopener">상품 페이지 열기 ↗</a></p>
      ${blocks.map(([label, text]) => `
      <div class="cap">
        <div class="cap-head"><span>${label}</span><button type="button">복사</button></div>
        <pre>${esc(text)}</pre>
      </div>`).join('')}
    </div>
  </article>`;
}

export function reviewHtml(items, { date, cardBase } = {}) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>오늘의 게시 후보 · ${esc(date)}</title>
<style>
  :root { color-scheme: light dark; --bg:#f6f6f4; --fg:#1d1d1b; --muted:#6b6b66; --card:#fff; --line:#e3e3de; --accent:#c2410c; }
  @media (prefers-color-scheme: dark) { :root { --bg:#161615; --fg:#ececea; --muted:#9a9a94; --card:#1f1f1d; --line:#33332f; --accent:#fb923c; } }
  * { box-sizing: border-box; }
  body { margin:0; font:15px/1.55 system-ui, "Malgun Gothic", sans-serif; background:var(--bg); color:var(--fg); }
  header { max-width:980px; margin:0 auto; padding:32px 20px 8px; }
  h1 { font-size:22px; margin:0 0 4px; }
  header p { margin:0; color:var(--muted); }
  main { max-width:980px; margin:0 auto; padding:16px 20px 64px; display:grid; gap:16px; }
  .card { display:grid; grid-template-columns:200px 1fr; gap:20px; background:var(--card); border:1px solid var(--line); border-radius:12px; padding:16px; }
  .card img { width:200px; height:auto; max-height:250px; object-fit:contain; background:#fff; border-radius:8px; display:block; }
  .dl { display:block; margin-top:8px; text-align:center; font-size:13px; font-weight:600; padding:6px 0; border-radius:8px; background:var(--accent); color:#fff; text-decoration:none; }
  @media (max-width:640px) { .card { grid-template-columns:1fr; } .card img { width:100%; height:auto; } }
  h2 { font-size:16px; margin:6px 0 2px; }
  .price { font-size:18px; font-weight:700; margin:0 0 4px; }
  a { color:var(--accent); }
  .meta { display:flex; gap:6px; flex-wrap:wrap; }
  .tag { font-size:12px; padding:2px 8px; border-radius:99px; border:1px solid var(--line); color:var(--muted); }
  .tag.goldbox { border-color:var(--accent); color:var(--accent); }
  .cap { margin-top:10px; border:1px solid var(--line); border-radius:8px; overflow:hidden; }
  .cap-head { display:flex; justify-content:space-between; align-items:center; padding:6px 10px; font-size:13px; color:var(--muted); border-bottom:1px solid var(--line); }
  .cap button { font:inherit; padding:2px 10px; border-radius:6px; border:1px solid var(--line); background:transparent; color:var(--fg); cursor:pointer; }
  .cap pre { margin:0; padding:10px; white-space:pre-wrap; word-break:break-all; font:13px/1.5 inherit; font-family:inherit; }
</style>
</head>
<body>
<header>
  <h1>오늘의 게시 후보 · ${esc(date)}</h1>
  <p>${items.length}개 상품 · 가격은 수집 시점 기준이니 올리기 직전에 상품 페이지에서 한 번 확인하세요.</p>
</header>
<main>
${items.map((item, i) => card(item, i, cardBase)).join('\n')}
</main>
<script>
  document.querySelectorAll('.cap button').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await navigator.clipboard.writeText(btn.closest('.cap').querySelector('pre').textContent);
      btn.textContent = '복사됨';
      setTimeout(() => (btn.textContent = '복사'), 1500);
    });
  });
</script>
</body>
</html>
`;
}
