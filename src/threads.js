// Threads API: 게시, 댓글, 토큰 갱신 (외부 패키지 없음)
import crypto from 'node:crypto';
import fs from 'node:fs';

const API = 'https://graph.threads.net/v1.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, url, params) {
  const u = new URL(url);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) u.searchParams.set(k, v);
  const res = await fetch(u, { method });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    const e = json.error || {};
    throw new Error(`Threads API 오류 (HTTP ${res.status}) ${e.message || ''} ${e.error_user_msg || ''}`.trim());
  }
  return json;
}

export async function me(token) {
  return call('GET', `${API}/me`, { fields: 'id,username', access_token: token });
}

async function waitReady(token, containerId) {
  // 컨테이너 처리 대기 (이미지는 수 초~30초)
  for (let i = 0; i < 12; i++) {
    const s = await call('GET', `${API}/${containerId}`, { fields: 'status,error_message', access_token: token });
    if (s.status === 'FINISHED') return;
    if (s.status === 'ERROR' || s.status === 'EXPIRED') throw new Error(`게시물 준비 실패: ${s.error_message || s.status}`);
    await sleep(5000);
  }
  throw new Error('게시물 준비 시간이 초과됐습니다.');
}

/** 글 게시. imageUrl 이 있으면 이미지 게시물, replyTo 가 있으면 그 글의 댓글로 게시 */
export async function publish(token, { text, imageUrl, replyTo }) {
  const container = await call('POST', `${API}/me/threads`, {
    media_type: imageUrl ? 'IMAGE' : 'TEXT',
    image_url: imageUrl,
    text,
    reply_to_id: replyTo,
    access_token: token,
  });
  await waitReady(token, container.id);
  const post = await call('POST', `${API}/me/threads_publish`, { creation_id: container.id, access_token: token });
  return post.id;
}

export async function permalink(token, postId) {
  const r = await call('GET', `${API}/${postId}`, { fields: 'permalink', access_token: token });
  return r.permalink;
}

/** 장기 토큰 갱신 (발급 24시간 이후부터 가능, 60일 연장) */
export async function refresh(token) {
  const r = await call('GET', 'https://graph.threads.net/refresh_access_token', { grant_type: 'th_refresh_token', access_token: token });
  return r.access_token;
}

// ── 토큰 보관: 갱신된 토큰은 THREADS_TOKEN_KEY 로 암호화해 저장소(data/)에 둠 ──
function key() {
  const k = process.env.THREADS_TOKEN_KEY;
  if (!k) throw new Error('THREADS_TOKEN_KEY 가 없습니다.');
  return Buffer.from(k, 'base64');
}

export function loadToken(file) {
  if (fs.existsSync(file) && process.env.THREADS_TOKEN_KEY) {
    const { iv, tag, data } = JSON.parse(fs.readFileSync(file, 'utf8'));
    const d = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    const json = JSON.parse(Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8'));
    return { token: json.token, refreshedAt: json.refreshedAt };
  }
  const token = process.env.THREADS_ACCESS_TOKEN;
  if (!token) throw new Error('Threads 토큰이 없습니다 (THREADS_ACCESS_TOKEN).');
  return { token, refreshedAt: null };
}

export function saveToken(file, token) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([c.update(JSON.stringify({ token, refreshedAt: new Date().toISOString() }), 'utf8'), c.final()]);
  fs.writeFileSync(file, JSON.stringify({ iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') }) + '\n');
}
