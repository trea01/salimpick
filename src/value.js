// '추천 가전' 분야 (config.value): 노트북·대형가전 등을 검색으로 골라 목록 맨 뒤에 추가합니다.
// 검색 순위는 판매 순위가 아니므로 rank 를 비워 두고 "인기 N위"로 표시하지 않습니다.
const DAY = 86400000;
const brandOf = (name) => name.replace(/^(\s*\[[^\]]*\])+\s*/, '').split(/\s+/)[0].toLowerCase();

/** 상품명 맨 앞 단어가 허용한 브랜드인지 (예: '삼성' → 삼성, 삼성전자). 상품명 중간의 '삼성패널' 같은 말은 인정하지 않음 */
export function knownBrand(name, brands) {
  if (!brands?.length) return true;
  const first = brandOf(name).replace(/(전자|전기|건강생활|컴퓨터)$/, '');
  return brands.some((b) => b.toLowerCase() === first);
}

/** 검색 결과 중 조건에 맞는 상품만 좋은 순서대로 (최근에 안 고른 것 → 베스트에 있는 것 → 검색 순서) */
export function candidates(items, rule, { year, history = {}, cutoff = 0, bestRank = new Map(), usedIds = new Set(), brands }) {
  const exclude = rule.exclude ? new RegExp(rule.exclude, 'i') : null;
  const recentAt = (i) => { const t = Date.parse(history[i.id]); return t > cutoff ? t : 0; };
  return items
    .filter((i) => i.rocket && i.price >= rule.min && i.price <= rule.max)
    .filter((i) => knownBrand(i.name, brands))
    .filter((i) => !usedIds.has(i.id) && !exclude?.test(i.name))
    // 노트북: 상품명에 올해나 작년 연도가 있는 것만 (중고·구형 제외)
    .filter((i) => !rule.recentYear || i.name.includes(String(year)) || i.name.includes(String(year - 1)))
    .map((i, n) => ({ i, n, at: recentAt(i), best: bestRank.get(i.id) ?? Infinity }))
    .sort((a, b) => a.at - b.at || (a.best === b.best ? 0 : a.best - b.best) || a.n - b.n)
    .map((x) => x.i);
}

/** search(keyword) → 상품 배열. date 는 한국 날짜 'YYYY-MM-DD' */
export async function valueItems({ config, date, search, history, cutoff, bestRank, usedIds, wait = async () => {} }) {
  if (!config) return [];
  const used = new Set(usedIds);
  const year = Number(date.slice(0, 4));
  const day = Math.floor(Date.parse(date) / DAY);
  const out = [];
  for (const group of config.groups) {
    // 매일 시작 위치를 옮겨 종류가 돌아가며 나오게 함
    const start = (day * group.count) % group.rules.length;
    const rules = group.rules.map((_, n) => group.rules[(start + n) % group.rules.length]);
    const brands = new Set();
    const spare = []; // 개수가 모자랄 때 쓸 나머지 후보
    let left = group.count;
    for (const rule of rules) {
      if (left <= 0) break;
      const found = [];
      for (const keyword of [rule.search].flat()) {
        try { found.push(...await search(keyword)); } catch (e) {
          console.warn(`  '${keyword}' 검색 실패: ${e.message}`);
        }
        await wait();
      }
      let perRule = rule.count ?? 1;
      for (const item of candidates(found, rule, { year, history, cutoff, bestRank, usedIds: used, brands: config.brands })) {
        if (left <= 0) break;
        if (perRule <= 0 || brands.has(brandOf(item.name))) { spare.push(item); continue; }
        brands.add(brandOf(item.name));
        used.add(item.id);
        out.push(item);
        left--; perRule--;
      }
    }
    // 브랜드가 겹쳐도 다른 상품이면 채움 (최근에 안 고른 것부터)
    const recent = (i) => Date.parse(history[i.id]) > cutoff;
    for (const item of spare.sort((a, b) => recent(a) - recent(b))) {
      if (left <= 0) break;
      if (used.has(item.id) || out.some((o) => o.name === item.name)) continue;
      used.add(item.id);
      out.push(item);
      left--;
    }
    if (left > 0) console.warn(`  ${group.name}: 조건에 맞는 상품이 ${left}개 부족합니다.`);
  }
  return out;
}
