// Windows 작업 스케줄러가 부르는 스크립트: GitHub Actions 실행을 시간에 맞춰 시작합니다.
// 사용법: node trigger.js pick            오늘 상품이 아직 없으면 daily-pick 실행
//         node trigger.js post            이번 시간대에 아직 안 올렸으면 threads-post 실행
//         node trigger.js insta           오늘 아직 안 올렸으면 insta-post 실행
//         node trigger.js post --dry-run  게시하지 않고 연결만 확인
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { slotStart, postedInSlot } from './src/slot.js';

const ROOT = import.meta.dirname;
const REPO = 'trea01/salimpick';
const LOG = path.join(ROOT, 'output', 'trigger.log');
const MAX_LATE = 2.5 * 3600000; // PC 가 늦게 켜졌을 때 이 시간이 지났으면 게시하지 않음

function log(msg) {
  const line = `${new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' })} ${msg}`;
  console.log(line);
  fs.mkdirSync(path.dirname(LOG), { recursive: true });
  fs.appendFileSync(LOG, line + '\n');
}

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', windowsHide: true, timeout: 60000 });
const remoteJson = (file) => JSON.parse(gh('api', `repos/${REPO}/contents/${file}?ref=main`, '-H', 'Accept: application/vnd.github.raw+json'));

function main() {
  const [job, flag] = process.argv.slice(2);
  const dry = flag === '--dry-run';
  if (job === 'pick') {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
    if (remoteJson('data/today.json').date === today) return log('pick: 오늘 상품이 이미 있어 건너뜀');
    log(`pick: 실행 시작 ${gh('workflow', 'run', 'daily-pick', '-R', REPO, '--ref', 'main', '-f', 'auto=true').trim()}`);
  } else if (job === 'post') {
    if (!dry) {
      const now = Date.now();
      if (now - slotStart(now) > MAX_LATE) return log('post: 게시 시간이 많이 지나 건너뜀');
      if (postedInSlot(remoteJson('data/posted.json'), now)) return log('post: 이번 시간대에 이미 게시해 건너뜀');
    }
    const mode = dry ? 'dry-run' : 'scheduled';
    log(`post(${mode}): 실행 시작 ${gh('workflow', 'run', 'threads-post', '-R', REPO, '--ref', 'main', '-f', `mode=${mode}`).trim()}`);
  } else if (job === 'insta') {
    const day = (t) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
    const today = day(Date.now());
    if (Number(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul', hour: 'numeric', hourCycle: 'h23' })) < 20) return log('insta: 저녁 8시 전이라 건너뜀');
    const posts = Object.values(remoteJson('data/posted.json').instagram ?? {});
    if (posts.some((p) => day(p.at) === today)) return log('insta: 오늘 이미 게시해 건너뜀');
    log(`insta: 실행 시작 ${gh('workflow', 'run', 'insta-post', '-R', REPO, '--ref', 'main', '-f', 'mode=post').trim()}`);
  } else {
    throw new Error('사용법: node trigger.js pick|post|insta [--dry-run]');
  }
}

try { main(); } catch (e) { log(`오류: ${e.stderr || e.message}`); process.exit(1); }
