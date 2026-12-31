# 살림픽

쿠팡파트너스 Open API로 생활용품·가전 인기 상품과 골드박스 특가를 골라
SNS 게시 문구, 인스타 카드 이미지, 프로필 링크용 상품 페이지를 만들고 Threads에 자동 게시합니다.

## 자동으로 돌아가는 것 (GitHub Actions, PC 꺼져 있어도 됨)

| 시간 (한국) | 작업 | 파일 |
|---|---|---|
| 매일 아침 8시 전후 (여러 번 시도, 하루 1번만 갱신) | 상품 선정 (5개 분야 × 8개 + 추천 가전 20개, 최대 60개) → 링크 페이지(분야 탭)·게시 문구 페이지·카드 이미지 갱신 | `.github/workflows/daily.yml` |
| 매일 12:00, 18:00, 21:00 | Threads에 1개씩 하루 3개 게시 (링크는 댓글), 토큰 주 1회 자동 갱신 | `.github/workflows/post.yml` |

- 상품 갱신은 `daily-timer`(`.github/workflows/timer.yml`)가 매일 7:37에 실행합니다. Actions 목록에 항상 '대기 중'으로 1개 떠 있는 것이 정상이니 취소하지 마세요.
- GitHub 예약이 돌지 않을 때를 대비해 운영 PC의 Windows 작업 스케줄러(`Salimpick-*`)가 같은 시간에 `trigger.js`로 실행을 시작합니다.
  시간대마다 1개만 게시하므로 둘 다 돌아도 중복되지 않습니다. 기록: `output/trigger.log`
- 인스타: 같은 PC의 `Salimpick-Insta` 작업이 매일 20:00에 `insta-post`를 실행해 상품 5개를 넘겨보기 1개로 게시합니다 (하루 1번, `INSTAGRAM_ACCESS_TOKEN` 필요).
- `추천 가전`(`source: "value"`)은 다른 Threads 계정에서 올리므로 `post.js`·`insta.js` 는 건너뜁니다. 이 상품의 게시용 링크(`url`)에는 구분값 `gajeon` 이 들어가 쿠팡 실적에서 따로 볼 수 있습니다.
- 링크 페이지: https://pick.barocode.net (Cloudways가 `main` 브랜치를 자동 배포)
- 수동 실행: GitHub → Actions → `daily-pick` 또는 `threads-post` → Run workflow

## 다른 PC에서 사용하기

자동 게시와 페이지 갱신은 GitHub에서 돌아가므로 **PC 설정 없이도 계속 동작**합니다.
다른 PC에서 직접 상품을 골라보거나 코드를 고치고 싶을 때만 아래를 따라 하세요.

1. **Node.js 22 이상** 설치: https://nodejs.org (LTS 버전)
2. **Git** 설치: https://git-scm.com
3. 터미널(PowerShell)에서:
   ```
   git clone https://github.com/trea01/salimpick.git
   cd salimpick
   npm install
   npm run setup
   ```
4. `npm run setup` 이 만든 `.env` 파일을 메모장으로 열어 쿠팡파트너스 **Access Key / Secret Key** 를 넣습니다.
   (키는 쿠팡파트너스 → 추가기능 → Open API 에서 확인. `.env` 는 GitHub에 올라가지 않습니다.)
5. 실행:
   ```
   npm run pick            # 상품 고르기 → output/<날짜>/review.html, cards/*.png
   npm run deeplink -- <쿠팡 상품 URL>   # 내 파트너스 링크로 변환
   ```

> 로컬에서 `npm run pick` 을 하면 `data/` 기록이 바뀝니다. 실험만 할 거라면 커밋하지 말고
> `git checkout -- data/ site/index.html` 로 되돌리세요. 매일 기록은 GitHub Actions가 관리합니다.

Threads 토큰은 GitHub Secrets에만 있으므로 `npm run post` 는 로컬에서 동작하지 않습니다(GitHub Actions 전용).

## 설정

- `config.json`: 카테고리, 추천 가전(`value`: 허용 브랜드·종류별 검색어·가격 범위·개수), 개수, 가격 범위, 브랜드 이름, Threads 게시 옵션
- GitHub Secrets: `COUPANG_ACCESS_KEY`, `COUPANG_SECRET_KEY`, `REVIEW_SLUG`, `THREADS_ACCESS_TOKEN`, `THREADS_TOKEN_KEY`

이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.
