이레가든빌리지 (www.iregarden.com) 자동화 배포 패키지 안내
==========================================================

포함된 파일:
- index.html             : 메인 홈페이지 (SEO, 오픈그래프, 연간 성수기 자동 팝업 내장)
- assets/                : 모든 공간·꽃바구니·꽃다발·클래스 이미지 (Wix 해지 후에도 100% 유지)
- functions/api/news.js  : 네이버 블로그 공식 RSS(ire-garden) 실시간 자동 연동 API
- functions/api/popup.js : 구글 시트(이레가든빌리지_홈페이지_팝업관리) 실시간 팝업 연동 API
- favicon.svg, robots.txt, sitemap.xml

[추천 배포 방법 — GitHub + Cloudflare Pages (완전 자동화)]
1. GitHub(github.com)에 새 저장소(예: iregarden-site)를 만들고 이 폴더의 파일 전체를 업로드합니다.
2. Cloudflare(dash.cloudflare.com) -> Workers & Pages -> Pages -> Connect to Git 선택 후 해당 저장소를 연결합니다.
   - Build command: 비워둠
   - Build output directory: / (또는 비워둠)
3. 배포 완료 후 Custom domains에서 www.iregarden.com, iregarden.com을 연결하면
   블로그 새 글(/api/news)과 구글 시트 팝업(/api/popup)이 재배포 없이 자동으로 반영됩니다.

연결된 팝업 관리 구글 시트:
https://docs.google.com/spreadsheets/d/1Lsqe8wg9p47WroOIB-JuzNMtMJT18B1naRdpE4fHcLY/edit
