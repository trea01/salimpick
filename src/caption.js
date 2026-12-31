// SNS 게시 문구 생성 (광고 표시 문구는 항상 맨 앞)
export const DISCLOSURE = '[광고] 이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';

const THREADS_LIMIT = 500;

const HOOKS = {
  goldbox: [
    '오늘 골드박스 특가로 풀린 것 중에 괜찮은 거 발견',
    '오늘 하루만 특가라 공유해요',
    '이건 특가일 때 사두는 게 이득',
    '골드박스 떴길래 바로 저장',
  ],
  event: [
    '크리스마스 선물 아직 못 고르셨다면',
    '산타 할아버지 선물 후보로 골라봤어요 🎅',
    '아이 크리스마스 선물로 어때요? 🎄',
    '크리스마스에 아이랑 같이 놀기 좋은 장난감 🎁',
  ],
  value: [
    '전자제품 가성비로 찾는다면 이거 어때요',
    '비슷한 제품끼리 가격 비교할 때 후보로 넣어보세요',
    '부담 덜한 가격대의 전자제품 골라봤어요',
  ],
  best: [
    '요즘 {category}에서 많이 팔리는 순위 {rank}위',
    '{category} 인기 순위 상위권, 다들 이거 쓰더라고요',
    '리뷰 많고 꾸준히 팔리는 {category} 아이템',
    '{category} 살 때 고민되면 이것부터 보세요',
  ],
};

// 같은 상품은 다시 돌려도 같은 문구가 나오도록 id 기반으로 고름
function pick(arr, seed) {
  let h = 0;
  for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return arr[h % arr.length];
}

/** 상품에 붙는 짧은 표시. 검색으로 고른 상품(value)은 판매 순위가 없으므로 분야 이름만 표시 */
export function badgeLabel(item) {
  if (item.source === 'goldbox') return '오늘의 특가';
  if (item.source === 'event' || item.source === 'value') return item.category;
  return `${item.category} 인기 ${item.rank}위`;
}

export const won = (n) => `${Number(n).toLocaleString('ko-KR')}원`;

function shorten(name, max) {
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

function badges(item) {
  const b = [];
  if (item.rocket) b.push('🚀 로켓배송');
  if (item.freeShipping) b.push('무료배송');
  return b.join(' · ');
}

function hook(item) {
  return pick(HOOKS[item.source], item.id)
    .replace('{category}', item.category || '이 분야')
    .replace('{rank}', item.rank ?? '');
}

function hashtags(item) {
  const tags = ['쿠팡추천', '쿠팡템', { goldbox: '오늘의특가', event: '크리스마스선물', value: '가전추천' }[item.source] ?? '인기템'];
  if (item.category && item.source !== 'value') tags.push(item.category.replace(/[^\p{L}\p{N}]/gu, ''));
  return tags.map((t) => `#${t}`).join(' ');
}

export function threadsCaption(item) {
  const build = (nameMax) => [
    DISCLOSURE,
    '',
    hook(item),
    `📦 ${shorten(item.name, nameMax)}`,
    `💰 ${won(item.price)} (게시 시점 기준, 변동될 수 있어요)`,
    badges(item),
    '',
    `👉 ${item.url}`,
  ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');

  let text = build(80);
  for (let max = 70; text.length > THREADS_LIMIT && max >= 20; max -= 10) text = build(max);
  return text;
}

/** 링크를 본문 대신 첫 댓글에 다는 버전 (노출 감소를 피하고 싶을 때) */
export function threadsCaptionNoLink(item) {
  return threadsCaption(item).replace(/\n\n👉 .*$/s, '\n\n링크는 댓글에 👇');
}

export function instagramCaption(item) {
  return [
    DISCLOSURE,
    '',
    hook(item),
    `📦 ${item.name}`,
    `💰 ${won(item.price)} (게시 시점 기준, 변동될 수 있어요)`,
    badges(item),
    '',
    item.no ? `🔗 구매 링크: 프로필 링크 → ${item.no}번 상품` : '🔗 구매 링크는 프로필 링크에 있어요',
    '',
    hashtags(item),
  ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
}

/** 인스타 넘겨보기 게시물 문구 (여러 상품을 한 번에) */
export function instagramCarouselCaption(items) {
  const event = items.every((i) => i.source === 'event');
  const tags = ['쿠팡추천', '쿠팡템', ...(event ? ['크리스마스선물', '어린이선물', '장난감추천'] : ['살림템', '생활용품', '인기템'])];
  return [
    DISCLOSURE,
    '',
    event ? '아이 크리스마스 선물, 이 중에 골라보세요 🎄' : '오늘의 추천 상품 모아봤어요 🧺',
    ...items.map((i) => `${i.no}번 ${shorten(i.name, 40)} ${won(i.price)}`),
    '(게시 시점 기준, 변동될 수 있어요)',
    '',
    '🔗 구매 링크: 프로필 링크 → 카드 속 번호',
    '',
    tags.map((t) => `#${t}`).join(' '),
  ].join('\n');
}
