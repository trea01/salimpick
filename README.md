# 살림픽

쿠팡파트너스 Open API로 생활용품·가전 인기 상품과 골드박스 특가를 골라
SNS 게시 문구와 인스타 프로필용 링크 모음 페이지를 만듭니다.

- `node pick.js`: 상품 고르기 → `output/<날짜>/review.html`(게시 문구), `site/index.html`(링크 페이지)
- `node deeplink.js <쿠팡 상품 URL>`: 상품 주소를 파트너스 단축 링크로 변환
- 설정: `config.json` / 키: `.env` (`.env.example` 참고)
- GitHub Actions(`.github/workflows/daily.yml`)가 매일 오전 8시(KST)에 실행해 GitHub Pages에 게시합니다.

이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.
