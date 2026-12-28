// 쿠팡파트너스 Open API 클라이언트 (HMAC 서명, 외부 패키지 없음)
import crypto from 'node:crypto';

const HOST = 'https://api-gateway.coupang.com';
const BASE = '/v2/providers/affiliate_open_api/apis/openapi/v1';

export const CATEGORIES = {
  '여성패션': 1001, '남성패션': 1002, '뷰티': 1010, '출산/유아동': 1011, '식품': 1012,
  '주방용품': 1013, '생활용품': 1014, '홈인테리어': 1015, '가전디지털': 1016,
  '스포츠/레저': 1017, '자동차용품': 1018, '도서/음반/DVD': 1019, '완구/취미': 1020,
  '문구/오피스': 1021, '헬스/건강식품': 1024, '국내여행': 1025, '해외여행': 1026,
  '반려동물용품': 1029, '유아동패션': 1030,
};

// 서명 시각: yymmddTHHMMSSZ (UTC)
function signedDate(now = new Date()) {
  const s = now.toISOString();
  return `${s.slice(2, 4)}${s.slice(5, 7)}${s.slice(8, 10)}T${s.slice(11, 13)}${s.slice(14, 16)}${s.slice(17, 19)}Z`;
}

export function authorization(method, path, query, accessKey, secretKey, now) {
  const datetime = signedDate(now);
  const message = datetime + method + path + query;
  const signature = crypto.createHmac('sha256', secretKey).update(message).digest('hex');
  return `CEA algorithm=HmacSHA256, access-key=${accessKey}, signed-date=${datetime}, signature=${signature}`;
}

function toQuery(params) {
  return Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
}

export class CoupangClient {
  constructor({ accessKey, secretKey, subId }) {
    if (!accessKey || !secretKey) {
      throw new Error('.env 파일에 COUPANG_ACCESS_KEY 와 COUPANG_SECRET_KEY 를 입력해 주세요.');
    }
    this.accessKey = accessKey;
    this.secretKey = secretKey;
    this.subId = subId || undefined;
  }

  async request(method, path, params = {}, body) {
    const query = toQuery(params);
    const url = HOST + path + (query ? `?${query}` : '');
    const res = await fetch(url, {
      method,
      headers: {
        Authorization: authorization(method, path, query, this.accessKey, this.secretKey),
        'Content-Type': 'application/json;charset=UTF-8',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch {
      throw new Error(`쿠팡 API 응답을 읽을 수 없습니다 (HTTP ${res.status}): ${text.slice(0, 200)}`);
    }
    if (!res.ok || (json.rCode !== undefined && String(json.rCode) !== '0')) {
      const msg = json.rMessage || json.message || text.slice(0, 200);
      throw new Error(`쿠팡 API 오류 (HTTP ${res.status}, ${json.rCode ?? '-'}): ${msg}`);
    }
    return json.data;
  }

  /** 카테고리별 베스트 상품 (limit 최대 100) */
  bestCategory(categoryId, { limit = 20, imageSize } = {}) {
    return this.request('GET', `${BASE}/products/bestcategories/${categoryId}`, { limit, subId: this.subId, imageSize });
  }

  /** 골드박스 (매일 오전 7:30 갱신되는 특가) */
  goldbox({ imageSize } = {}) {
    return this.request('GET', `${BASE}/products/goldbox`, { subId: this.subId, imageSize });
  }

  /** 키워드 검색 (limit 최대 10, 시간당 호출 제한이 작음) */
  async search(keyword, { limit = 10, imageSize } = {}) {
    const data = await this.request('GET', `${BASE}/products/search`, { keyword, limit, subId: this.subId, imageSize });
    return data?.productData ?? [];
  }

  /** 쿠팡 상품 URL → 내 파트너스 단축 링크 */
  deeplink(urls, subId = this.subId) {
    return this.request('POST', `${BASE}/deeplink`, {}, { coupangUrls: urls, subId });
  }
}
