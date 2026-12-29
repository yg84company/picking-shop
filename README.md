# PICKING SHOP · 피킹샵 — v5 라이브 (총 300개 상품)

> **현명한 쇼핑의 기준, 역대가 셀렉션** — *The Art of Picking All-Time Lows*
> 멀티 플랫폼 통합 가격 큐레이션 편집숍 · 정적 사이트(Cloudflare Pages) 라이브 배포판 — 메인 도메인 **`https://pickingshop.com`**

피킹샵은 쿠팡·토스쇼핑·네이버·29CM·무신사·올리브영·SSG·이마트몰·G마켓·해외직구를 매일 살피며,
역대 가장 낮은 가격만 선별하는 멀티 플랫폼 가격 큐레이션 편집숍입니다.
어떠한 페이백·리워드도 제공하지 않는 순수 가격 정보 큐레이션 서비스입니다.

> **실시간 확인 데이터 안내** — 2026-12-29 첫 실제 배치: 상품명·판매가·제휴 링크는 실제 상품 페이지와
> 제휴 프로그램(링크프라이스 · 오늘의집 큐레이터)에서 확인한 값입니다. 가격·재고는 쇼핑몰 사정에 따라 달라질 수 있습니다. 다음 배치 시 `data/items.js`만
> 제휴 피드로 교체하면 즉시 실제 데이터로 바뀝니다.

---

## 파일 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 마크업 (상단 고지바 · 헤더 1행(워드마크/메뉴/찜·최근 본) · 라운드 검색창 + 최근 검색어 드롭다운 · 캐치프라이즈 · 2×5 퀵메뉴 · 필터(플랫폼·카테고리·가격대·할인율) · TOP 100 섹션 · 알림 1줄 카드 · 푸터 · 가격추이 모달 · 최근 본/찜 드로어 · 알림 모달 · 제휴·면책 모달) |
| `styles.css` | 디자인 시스템 (순백 `#FFFFFF` / 딥 블랙 `#111` / 딥 버건디 `#6B1D2A`, **Noto Sans KR 단일 서체**, `tabular-nums` 숫자 정렬, 모바일 2열·태블릿 3열·데스크톱 4열) |
| `app.js` | 퀵메뉴 · 필터·정렬·검색 · 바둑판형/리스트형 · 쇼핑몰 공식 상품 사진(item.image) + 로드 실패 시 오리지널 SVG 일러스트 폴백 · 가격추이 스파크라인 · 최근 본 상품 · 찜하기 · 최근 검색어 · 알림 모달 · 제휴 딥링크 연결 · 공유(링크 복사) |
| `data/config.js` | 브랜드 문구, 고지 문구, 플랫폼·카테고리·가격대·할인율·정렬, 퀵메뉴, 목표 500+ 상품 비중(`targetMix`), 최근 본·찜·검색·알림 설정, 제휴 연동 지점(`affiliate.providers`) |
| `data/items.js` | 실제 제휴 상품 300개 (쿠팡 11 · 토스쇼핑 100 · 뉴퍼마켓 89 · G마켓 38 · 오늘의집 30 · 롯데온 29 · 하이마트 3 · 5개 카테고리 · 실제 제휴 링크 · 쇼핑몰 공식 상품 사진 URL) |
| `scripts/validate_items.py` | 제휴 CSV/JSON 피드를 `data/items.js`로 검증·변환하는 파이프라인 스크립트 |
| `manifest.json` · `assets/icon.svg` · `assets/icon-192.png` · `assets/icon-512.png` · `assets/apple-touch-icon.png` | PWA 메타(홈 화면에 추가) 및 오리지널 앱 아이콘 |
| `assets/fonts/` | Noto Sans KR 셀프호스팅 (`notosanskr.css` + 서브셋 woff2) |

---

## v6 (2026-12-29) 업데이트 — 무한 스크롤 · 인기 순위 TOP 100 · 하단 고정 알림받기

- **무한 스크롤 (`IntersectionObserver`)**: 초기 24개 노출 → 목록 하단 400px 전에 닿으면 자동으로 다음 24개를 이어 붙입니다(300개까지 버튼 클릭 0번).
  - 하단 상태 표시: `불러오는 중...` → 끝나면 `조건에 맞는 N개 상품을 모두 봤어요!`
  - 상단 우측 `더보기 (N+) >` 버튼 제거 → 클릭 없는 **`24개 표시 중` 배지**로 정리
  - 필터·검색·정렬·뷰 전환 시 노출 개수(24)와 스크롤 관찰자 초기화(`resetInfiniteScroll`)
  - `IntersectionObserver` 미지원 브라우저에서만 `더 불러오기` 폴백 버튼 노출
- **인기 순위 TOP 100 뷰 (`view: 'rank100'`)**: 할인율 55% + 판매·인기 랭킹(`selectionBasis`의 소스별 상대 순위) 45% 합산 점수로 전체 300개 중 1~100위를 선별,
  `01`~`100` 순위 배지·무한 스크롤로 표시합니다. 기본 정렬은 `인기·판매순위`이며, 다른 정렬을 골라도 배지 번호는 인기 순위 그대로 유지됩니다.
- **모바일 하단 고정 탭바(≤768px)**: `홈 · TOP 100 · 알림받기 · 찜 · 제휴안내` — 가운데 `알림받기`는 카카오 옐로 종 + 레드 점 포인트, 탭하면 알림 모달(오픈카톡·홈 화면 추가 가이드)을 바로 엽니다.
  `홈` 탭으로 돌아오면 전체 300개 기본 목록으로 복귀합니다.
- **데스크톱(>768px) 우측 하단 고정 버튼** `🔔 실시간 특가 알림받기`: `맨 위로` 버튼 위(겹침 없음)에 고정, 클릭 시 같은 알림 모달을 엽니다.
  (기존 상품 목록 하단의 1줄 `알림 받기` 카드는 제거 · 데스크톱 상단 메뉴는 `TOP 100 · 전체 상품 · 오늘의 에디트 · 제휴·면책 안내`)
- **홈 화면 추가 가이드 SVG 정리**: 1단계 `공유 버튼` 텍스트가 북마크 아이콘과 겹치던 문제, 3단계 `피킹샵 홈 화면 추가`가 `추가` 버튼과 닿던 문제를 텍스트 길이·x좌표 조정으로 해결.

---

## v5 (2026-12-29) 업데이트 — 총 300개 상품 · 히어로 TOP 5 캐러셀 · 띠 배너 로테이션 · 모달 개선

- **상품 300개**: 기존 45개(쿠팡 11 · 토스쇼핑 19 · 오늘의집 3 · G마켓 3 · 롯데온 4 · 하이마트 3 · 뉴퍼마켓 2) 보존 +
  **토스쇼핑 81개 추가(총 100개)** — 랭킹박스 토스쇼핑 전체 베스트 랭킹(판매·인기순) 상위 상품, 토스 상품 페이지에서
  상품명·대표 이미지·판매 여부 확인 후 링크프라이스(계정 A100713321) 딥링크 발급
  + **링크프라이스 인기상품 피드 174개**(G마켓 35 · 롯데온 25 · 뉴퍼마켓 87 · 오늘의집 27 — 판매량/인기 순, image_link 200 확인).
- **히어로 배너 = 클릭 기반 실시간 인기 TOP 5 캐러셀**: 1~5위 순위 배지 · 공식 상품 사진 · 상품명 · 판매가/할인율 · `상품 보러 가기 →`,
  도트 1~5 · 좌/우 버튼 · 스와이프 · 3.8초 자동 재생(마우스/터치 시 일시정지).
  상품 클릭 수를 `localStorage`(`picking_shop_click_counts_v1`)에 기록해 1~5위를 다시 정렬하며,
  아직 클릭한 상품이 5개 미만인 초기에는 할인율(인기) 상위 상품으로 빈 자리를 채우고 라벨을 `오늘의 인기 특가 TOP 5`로 표기합니다
  (5개 이상이면 `클릭 기반 실시간 인기 TOP 5`). 공용 서버(KV) 집계 전까지 허위 클릭 숫자는 표시하지 않습니다.
- **가운데 띠 배너 = 3종 로테이션**: `1만 원 이하 · 반값 꿀템 모음 →`(가격대 1만 원 이하 필터) · `토스쇼핑 초특가전 →`(토스쇼핑 필터) · `쿠팡 특가 모음 →`(쿠팡 필터),
  3.8초 자동 전환 + 도트/스와이프 전환.
- **알림 모달**: 텔레그램 카드 삭제 · `오픈카톡방` 카드 `운영 중` + 카카오 옐로(`#FEE500`) 버튼 `오픈카톡방 참여하기 →`(`https://open.kakao.com/o/gctMSv3i`) ·
  `홈 화면에 추가` 상세 가이드(iPhone Safari / Android·삼성 탭 × 3단계 컬러 SVG 일러스트).
- **모든 모달**: 상단 헤더(제목·`×`) 고정 + 본문만 스크롤, 안전 여백(하단 탭바 겹침 방지), 배경 클릭·`ESC` 닫기, 제휴안내 하단 `닫기` 버튼 추가.

---

## v3 핵심 기능

### 1. 찜하기 (관심 상품 하트) + 찜 보관함 드로어
- 상품 카드 우측 상단 **하트 버튼** (바둑판형·리스트형 공통, 배지와 겹침 없음)
- `localStorage` 키 `picking_shop_saved_ids_v1`에 상품 ID 저장 (최신순 · 중복 없음)
- 헤더 우측 **`찜 (N)`** 버튼 → 찜 보관함 드로어
  - 썸네일 · 플랫폼 · 카테고리 · 브랜드 · 상품명 · 할인가 · 할인율 · 정가 · `바로가기 →` · 개별 삭제(×) · `전체 비우기`

### 2. 최근 검색어 (최대 8개) + 추천 인기 키워드
- 검색창 클릭/포커스 시 드롭다운 표시
  - **최근 검색어** (최대 8개 · 최신순 · 개별 삭제 × · `전체 삭제`), `localStorage` 키 `picking_shop_recent_queries_v1`
  - **추천 인기 키워드**: `올리브오일`, `영양제`, `생수`, `선크림`, `무선이어폰`, `화장지`
- 키워드 클릭 시 즉시 검색 실행, 검색창에서 Enter 시 최근 검색어에 저장

### 3. 가격대 필터
- 필터 영역에 **가격대** 칩 행 추가
  - `전체 · 1만 원 이하 · 1~3만 원 · 3~10만 원 · 10만 원+` (할인가 `salePrice` 기준)
- 플랫폼 · 카테고리 · 할인율 · 역대가만 보기 · 검색과 **AND 조건**으로 정확히 동작
- `필터 초기화` · 모바일 `필터 ▾` 요약에도 반영

### 4. 매일 역대가 TOP 10 알림 받기 (미니멀 1줄 카드 + 모달)
- 상품 그리드 하단의 아주 미니멀한 **1줄 카드**: `매일 역대가 TOP 10 알림 받기 (무료)`
- 클릭 시 안내 모달: **오픈카톡방 · 텔레그램 채널 · 홈 화면에 추가**
  - 채널 URL은 `data/config.js`의 `notify.channels[].url`에 자리만 마련되어 있으며,
    현재는 **"채널 오픈 준비 중"**으로 안내됩니다. URL과 `ready: true`를 넣으면 즉시 열립니다.

### 5. 데이터 파이프라인 (`scripts/validate_items.py`)
```bash
python3 scripts/validate_items.py                 # data/items.js 검증
python3 scripts/validate_items.py --show-recalc   # 할인율 재계산 미리보기
python3 scripts/validate_items.py --strict-mix    # 카테고리 목표 비중 미달 시 실패
python3 scripts/validate_items.py --from feed.json --write   # JSON 피드 → data/items.js
python3 scripts/validate_items.py --from feed.csv  --write   # CSV 피드  → data/items.js
```
검증 항목: 중복 ID · 필수 필드 · 플랫폼/카테고리 코드 · 할인율 재계산(`discountPct`·`saveAmount`) ·
90일 가격추이와 역대가 정합성 · 카테고리 비중(식품/뷰티/의류/가전/리빙·생활) 목표 대조

### 6. PWA 기초 메타
- `manifest.json` + 오리지널 SVG 아이콘(`assets/icon.svg`) + PNG 아이콘(192/512/180)
- iPhone: 공유 → `홈 화면에 추가` / Android: 브라우저 메뉴 → `홈 화면에 추가`
- `<meta name="theme-color">`, `apple-mobile-web-app-*`, `apple-touch-icon` 설정

### 7. v2 기능 그대로 유지
100% 한국어 · Noto Sans KR 단일 서체 · 광고 배너 0% · 슬림 헤더 + 라운드 검색창 ·
`최근 본 상품` 우측 상단 미니 썸네일 + 드로어 · 2×5 사진형 퀵메뉴 · 기본 섹션 `오늘의 역대가 TOP 100` ·
`바둑판형`/`리스트형` 전환 · 10개 플랫폼 · 카테고리 · 할인율 · 정렬 필터 · 90일 가격추이 모달 ·
공유 클립보드 복사 · 우측 하단 `맨 위로` 화살표 · 순백 `#FFFFFF` 프리미엄 종합 쇼핑몰 톤

---

## 실행 및 배포

### 로컬 실행
```bash
python3 -m http.server 8765 --bind 127.0.0.1
# 브라우저에서 http://127.0.0.1:8765/index.html
```

### GitHub Pages 배포
1. 이 저장소를 GitHub에 푸시합니다 (기본 브랜치 `main`).
2. 저장소 **Settings → Pages → Build and deployment**에서
   Source `Deploy from a branch` · Branch `main` · Folder `/ (root)`를 선택합니다.
3. 잠시 후 `https://<계정>.github.io/<저장소>/` 주소로 서빙됩니다.

### 메인 도메인 — `https://pickingshop.com` (Cloudflare Pages + Cloudflare DNS, 2026-12-29 연결)
- **호스팅**: Cloudflare Pages 프로젝트 `picking-shop` (Git 연동 · `main` 푸시 시 자동 배포 · 무료 플랜)
- **도메인**: 가비아 `okdolchicken` 계정 등록 (`pickingshop.com`, 2026-12-29 ~ 2027-12-29)
- **네임서버**: `kara.ns.cloudflare.com` · `luke.ns.cloudflare.com` (Cloudflare zone `pickingshop.com`, Free 플랜)
- **DNS**: `pickingshop.com` CNAME → `picking-shop.pages.dev` (Proxied) · `www.pickingshop.com` CNAME → `picking-shop.pages.dev` (Proxied)
- **www 처리**: Redirect Rule `www.pickingshop.com → pickingshop.com (301)` (경로·쿼리 보존)
- **백업 주소**: `https://picking-shop.pages.dev/` 그대로 유지
- `index.html`의 `canonical`·`og:url`·`og:image`·`twitter:image`, `robots.txt`, `sitemap.xml` 모두 `https://pickingshop.com` 기준입니다.
- 페이지 본문·title·meta·footer에는 계정명·타 서비스 흔적이 전혀 없습니다.

---

## 데이터 연동 지점

### 상품 데이터 — `data/items.js`
`window.PICKING_ITEMS` 배열을 제휴 피드 JSON으로 교체하면 그대로 동작합니다.
- 필수 필드: `id, brand, name, spec, platform, category, originalPrice, salePrice, verifiedToday, isToday, collectedAt, art, tone, image, note, affiliateUrl`
- 허용 제휴 링크: 쿠팡 파트너스 간편링크(`https://link.coupang.com/a/…` 원문 그대로 보존) · 링크프라이스(`click.linkprice.com/click.php?…a=A100713321`, 토스쇼핑은 `m=tossshop`) · 오늘의집(`ozip.me/…`)
- `image`: 쇼핑몰 공식 상품 사진 URL (링크프라이스 제휴 피드 `image_link` / 오늘의집 상품 페이지 `og:image`). `scripts/validate_items.py`가 https 형식과 허용 이미지 호스트를 검사합니다. 로드에 실패하면 같은 상품의 `art`·`tone` 일러스트로 자동 폴백합니다.
- 선택 필드: `affiliateUrl` (제휴 상품 URL — 키 등록 시 딥링크 생성에 사용)
- 할인율(`discountPct`) · 할인 금액(`saveAmount`) · 수집 시각 표시는 `app.js`가 자동 계산합니다.
- `platform`은 `data/config.js`의 `platforms[].id`, `category`는 `categories[].id`와 일치시키세요.
- 변환·검증은 `scripts/validate_items.py --from <피드> --write`를 사용합니다.

### 제휴 딥링크 — `data/config.js`의 `affiliate.providers`
키만 채우면 바로 실제 딥링크로 동작하도록 설계되어 있습니다.

| provider | 대상 플랫폼 | 키 필드 | 추적 파라미터 |
| --- | --- | --- | --- |
| `coupang_partners` (쿠팡 파트너스) | `coupang` | `accessKey`, `secretKey`, `trackingId` | `subid` |
| `toss_sharing` (토스쇼핑 쉐어링크) | `toss` | `apiKey`, `trackingId` | `subId` |
| `naver_connect` (네이버 쇼핑커넥트) | `naver` | `apiKey`, `trackingId` | `NaPm` |
| `cm29_curator` (29CM 큐레이터) | `29cm` | `apiKey`, `trackingId` | `utm_content` |
| `adpick` (애드픽) | `ssg`, `emart`, `gmarket` | `apiKey`, `trackingId` | `subid` |
| `global_partners` (해외직구) | `global` | `apiKey`, `trackingId` | `tag` |

- 동작 순서: ① `affiliate.linkBuilder(item)` 함수(가장 우선) → ② provider의
  `buildDeeplink(item, keys)` → ③ `item.affiliateUrl` + `trackingParam` = `trackingId`.
- 키가 없거나 `affiliateUrl`이 없으면 클릭 시
  `"제휴 링크 연결 준비 중입니다 (제휴 키 등록 후 해당 쇼핑몰로 바로 연결됩니다)"` 토스트가 표시됩니다.
- 무신사·올리브영 등 나머지 플랫폼은 `affiliate.linkBuilder(item)`에 규칙을 넣어 확장합니다.

### 실제 제휴 링크 연결 다음 단계
1. 각 제휴 프로그램 가입·승인 후 `config.js`의 `affiliate.providers.<id>.keys`에 키 입력
2. 제휴 API/피드에서 상품 URL(`affiliateUrl`)을 받아 `data/items.js`에 포함
3. `python3 scripts/validate_items.py --from <feed> --write`로 검증·반영
4. 알림 채널 URL이 준비되면 `config.js`의 `notify.channels[].url`에 입력하고 `ready: true`로 변경

---

## 법률·약관 준수 체크

- 상표/사칭 방지: 플랫폼명은 중립 텍스트 라벨(`platform-tag`)로만 표기, 로고·도형 미사용
- 상단 고지바 + 푸터 + `제휴·면책 안내` 모달 + 가격추이 모달에 공정위 대가성 문구 상시 노출
- 가격·재고 면책 문구 상시 노출
- 페이백·리워드 없음 문구: `어떠한 페이백·리워드도 제공하지 않는 순수 가격 정보 큐레이션 서비스입니다.`
- 시범 데이터 안내: 상단 메타바 배지(`시범 데이터`) · 그리드 하단 고지 · 안내 모달 · 가격추이 모달에 표시
- 광고 배너·팝업 0% / 상품 사진은 각 쇼핑몰 공식 이미지 URL을 직접 참조(사진을 복제·저장하지 않음), 로드 실패 시 오리지널 SVG 일러스트로 폴백
- 개인정보·타 서비스 흔적 0건
