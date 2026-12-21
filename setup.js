// 새 PC 처음 설정: node setup.js  (또는 npm run setup)
// 1) .env 가 없으면 .env.example 로 만들고  2) 필요한 값이 비었는지 알려줍니다.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = import.meta.dirname;
const env = path.join(ROOT, '.env');
const [major] = process.versions.node.split('.').map(Number);
if (major < 22) {
  console.error(`Node.js ${process.versions.node} 입니다. 22 이상을 설치해 주세요: https://nodejs.org`);
  process.exit(1);
}
if (!fs.existsSync(env)) {
  fs.copyFileSync(path.join(ROOT, '.env.example'), env);
  console.log('.env 파일을 만들었습니다.');
}
process.loadEnvFile(env);
const missing = ['COUPANG_ACCESS_KEY', 'COUPANG_SECRET_KEY'].filter((k) => !process.env[k]);
if (missing.length) {
  console.log(`\n메모장으로 .env 를 열어 다음 값을 넣어주세요: ${missing.join(', ')}`);
  console.log(`  파일 위치: ${env}`);
} else {
  console.log('\n설정 완료. 이제 npm run pick 으로 상품을 고를 수 있습니다.');
}
