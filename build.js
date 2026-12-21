// 배포용 빌드: 이미 만들어진 링크 페이지(site/)를 build/ 로 복사만 합니다.
// (Cloudways 가 `yarn run build` 를 실행하기 때문에 필요)
import fs from 'node:fs';
import path from 'node:path';

const src = path.join(import.meta.dirname, 'site');
const out = path.join(import.meta.dirname, 'build');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true });
console.log(`site/ → build/ 복사 완료 (${fs.readdirSync(out).join(', ')})`);
