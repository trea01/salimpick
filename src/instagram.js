// Instagram API (통합 로그인): 여러 장 넘겨보기 게시. 게시와 계정 확인만 함
const API = 'https://graph.facebook.com/v27.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, path, token, params = {}) {
  const u = new URL(`${API}/${path}`);
  const opt = { method, headers: { Authorization: `Bearer ${token}` } };
  if (method === 'GET') for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  else opt.body = new URLSearchParams(params);
  const res = await fetch(u, opt);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    const e = json.error || {};
    throw new Error(`Instagram API 오류 (HTTP ${res.status}, ${e.code ?? '-'}) ${e.message || ''} ${e.error_user_msg || ''}`.trim());
  }
  return json;
}

export const account = (token, id) => call('GET', id, token, { fields: 'id,username' });
export const publishingLimit = (token, id) => call('GET', `${id}/content_publishing_limit`, token, { fields: 'quota_usage' });

async function waitReady(token, containerId) {
  for (let i = 0; i < 30; i++) {
    const s = await call('GET', containerId, token, { fields: 'status_code' });
    if (s.status_code === 'FINISHED') return;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`게시물 준비 실패: ${s.status_code}`);
    await sleep(5000);
  }
  throw new Error('게시물 준비 시간이 초과됐습니다.');
}

/** 이미지 2~10장을 넘겨보기 게시물로 올리고 게시물 ID 를 돌려줌 */
export async function publishCarousel(token, id, { imageUrls, caption }) {
  const children = [];
  for (const image_url of imageUrls) {
    const c = await call('POST', `${id}/media`, token, { image_url, is_carousel_item: 'true' });
    children.push(c.id);
  }
  for (const c of children) await waitReady(token, c);
  const parent = await call('POST', `${id}/media`, token, { media_type: 'CAROUSEL', children: children.join(','), caption });
  await waitReady(token, parent.id);
  return (await call('POST', `${id}/media_publish`, token, { creation_id: parent.id })).id;
}

export const permalink = async (token, mediaId) => (await call('GET', mediaId, token, { fields: 'permalink' })).permalink;
