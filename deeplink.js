// 사용법: node deeplink.js <쿠팡 상품 URL> [URL ...]
// 쿠팡에서 직접 찾은 상품 주소를 내 파트너스 링크로 바꿉니다.
import path from 'node:path';
import { CoupangClient } from './src/coupang.js';

const ROOT = import.meta.dirname;
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch {}

const urls = process.argv.slice(2);
if (!urls.length) {
  console.log('사용법: node deeplink.js https://www.coupang.com/vp/products/...');
  process.exit(1);
}

try {
  const client = new CoupangClient({
    accessKey: process.env.COUPANG_ACCESS_KEY,
    secretKey: process.env.COUPANG_SECRET_KEY,
    subId: process.env.COUPANG_SUB_ID,
  });
  const data = await client.deeplink(urls);
  for (const d of data ?? []) console.log(`${d.originalUrl}\n  → ${d.shortenUrl}\n`);
} catch (e) {
  console.error(`오류: ${e.message}`);
  process.exit(1);
}
