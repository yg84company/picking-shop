/* ============================================================
   PICKING SHOP · 피킹샵 — 서비스 설정 (config.js) · v3
   브랜드 문구·플랫폼·카테고리·가격대·정렬·고지 문구·찜·검색·알림·제휴 연동을 한 곳에서 관리.
   추후 제휴 API 키만 채우면 실제 딥링크로 바로 동작한다.
   ============================================================ */
window.PICKING_CONFIG = {
  brand: {
    name: "PICKING SHOP",
    korean: "피킹샵",
    catchphrase: "현명한 쇼핑의 기준, 역대가 셀렉션",
    catchphraseEm: "역대가 셀렉션",
    catchphraseEn: "The Art of Picking All-Time Lows",
    updateSchedule: "매일 07:30 · 12:00 · 18:00 업데이트",
    searchPlaceholder: "찾으시는 상품·브랜드를 검색하세요!",
    editTitle: "오늘의 에디트",
    editNote: "10개 플랫폼의 오늘 가격을 한곳에서 · 역대가와 깊은 할인만 골랐습니다",
    top100Title: "오늘의 역대가 TOP 100",
    top100Note: "최근 90일 최저가를 갱신한 상품만 · 할인율 높은순",
    top100Limit: 100,
    dataBadge: "시범 데이터",
    sampleNote:
      "현재 상품·가격·수집 시각·가격 추이는 서비스 준비를 위한 시범 데이터입니다. 상품 이미지는 직접 제작한 오리지널 일러스트를 사용했습니다.",
  },

  /* 고지 문구 — 문구를 바꿀 때 이곳만 수정하면 상단바·푸터·모달에 모두 반영된다. */
  disclosures: {
    affiliate:
      "일부 상품 링크는 제휴(어필리에이트) 활동의 일환으로, 구매 시 일정액의 수수료를 제공받을 수 있습니다.",
    price:
      "표시 가격은 수집 시점 기준 참고가이며, 실시간 가격·할인율·재고·배송 조건은 각 쇼핑몰에서 확인해 주세요.",
    noRebate:
      "어떠한 페이백·리워드도 제공하지 않는 순수 가격 정보 큐레이션 서비스입니다.",
    sample:
      "현재 표시되는 상품·가격·수집 시각·가격 추이는 서비스 준비를 위한 시범 데이터이며, 실제 판매 가격·재고와 다를 수 있습니다. 상품 이미지는 직접 제작한 오리지널 일러스트로 구성했습니다.",
    sampleSub:
      "정식 오픈 시 제휴 피드와 연결되어 실제 수집 가격으로 자동 전환됩니다. 플랫폼 명칭은 중립적인 텍스트 라벨로만 표기하며, 특정 플랫폼의 로고·도형을 사용하지 않습니다.",
    history:
      "최근 90일 대비 최저가 · 시범 데이터",
  },

  /* 플랫폼 필터 — 이름은 중립적 텍스트 라벨로만 표기(로고·도형 사용 안 함). */
  platforms: [
    { id: "all", label: "전체" },
    { id: "coupang", label: "쿠팡" },
    { id: "toss", label: "토스쇼핑" },
    { id: "naver", label: "네이버" },
    { id: "29cm", label: "29CM" },
    { id: "musinsa", label: "무신사" },
    { id: "oliveyoung", label: "올리브영" },
    { id: "ssg", label: "SSG" },
    { id: "emart", label: "이마트몰" },
    { id: "gmarket", label: "G마켓" },
    { id: "global", label: "해외직구" },
  ],

  categories: [
    { id: "all", label: "전체" },
    { id: "food", label: "식품" },
    { id: "beauty", label: "뷰티" },
    { id: "fashion", label: "의류" },
    { id: "tech", label: "가전" },
    { id: "living", label: "리빙·생활" },
  ],

  /* 2행 × 5열 카테고리 아이콘 빠른 메뉴 — 클릭 시 해당 필터/뷰로 즉시 동작 */
  quickMenu: [
    { id: "all", label: "전체" },
    { id: "top100", label: "TOP 100" },
    { id: "atl", label: "역대가" },
    { id: "food", label: "식품" },
    { id: "beauty", label: "뷰티" },
    { id: "fashion", label: "의류" },
    { id: "tech", label: "가전" },
    { id: "living", label: "리빙·생활" },
    { id: "70", label: "70% 이상" },
    { id: "today", label: "오늘 등록" },
  ],

  /* 목표 500+ 상품 구성 비중 (식품 중심 + 뷰티·의류·가전·리빙·생활) */
  targetMix: {
    total: 500,
    label: "목표 500+ 상품 구성 비중",
    note: "식품 200 · 뷰티 50 · 의류 50 · 가전 30 · 리빙·생활 170+",
    categories: [
      { id: "food", label: "식품", target: 200 },
      { id: "beauty", label: "뷰티", target: 50 },
      { id: "fashion", label: "의류", target: 50 },
      { id: "tech", label: "가전", target: 30 },
      { id: "living", label: "리빙·생활", target: 170 },
    ],
  },

  discountRanges: [
    { id: "all", label: "전체", min: 0 },
    { id: "30", label: "30% 이상", min: 30 },
    { id: "50", label: "50% 이상", min: 50 },
    { id: "70", label: "70% 이상", min: 70 },
  ],

  /* 가격대 필터 — 할인가(salePrice) 기준, 다른 필터와 AND 조건으로 동작 */
  priceRanges: [
    { id: "all", label: "전체", min: 0, max: null },
    { id: "under10k", label: "1만 원 이하", min: 0, max: 10000 },
    { id: "10k30k", label: "1~3만 원", min: 10001, max: 30000 },
    { id: "30k100k", label: "3~10만 원", min: 30001, max: 100000 },
    { id: "over100k", label: "10만 원+", min: 100001, max: null },
  ],

  sortOptions: [
    { id: "discount", label: "할인율 높은순" },
    { id: "priceAsc", label: "가격 낮은순" },
    { id: "saveDesc", label: "할인 금액 큰순" },
    { id: "newest", label: "최신 등록순" },
  ],

  /* 최근 본 상품 — localStorage에 상품 ID만 저장(최대 10개, 중복 제거·최신순) */
  recent: {
    storageKey: "picking_shop_recent_ids_v1",
    max: 10,
    label: "최근 본 상품",
    compactLabel: "최근 본",
    emptyTitle: "아직 최근 본 상품이 없습니다",
    emptyDesc: "상품 사진이나 상품명을 누르면 여기에 자동으로 모아 드립니다.",
    clearToast: "최근 본 상품을 모두 비웠습니다",
  },

  /* 찜하기(관심 상품) — localStorage에 상품 ID만 저장 */
  saved: {
    storageKey: "picking_shop_saved_ids_v1",
    label: "찜한 상품",
    compactLabel: "찜",
    sub: "마음에 든 상품을 모아 두고 언제든 다시 볼 수 있어요",
    emptyTitle: "아직 찜한 상품이 없습니다",
    emptyDesc: "상품 카드 오른쪽 위 하트를 누르면 여기에 모아 드립니다.",
    addedToast: "찜한 상품에 담았어요",
    removedToast: "찜을 해제했어요",
    clearToast: "찜한 상품을 모두 비웠습니다",
  },

  /* 최근 검색어 + 추천 인기 키워드 드롭다운 */
  search: {
    recentKey: "picking_shop_recent_queries_v1",
    recentMax: 8,
    recentTitle: "최근 검색어",
    clearAllLabel: "전체 삭제",
    emptyRecent: "최근 검색어가 없습니다",
    suggestedTitle: "추천 인기 키워드",
    suggestedKeywords: ["올리브오일", "영양제", "생수", "선크림", "무선이어폰", "화장지"],
    clearToast: "최근 검색어를 모두 삭제했습니다",
  },

  /* 매일 역대가 TOP 10 알림 받기 — 채널 URL은 오픈 시 이곳에 입력 */
  notify: {
    enabled: true,
    stripText: "매일 역대가 TOP 10 알림 받기",
    stripFree: "(무료)",
    stripAction: "알림 받기",
    title: "매일 역대가 TOP 10 알림 받기",
    sub: "매일 아침 07:30, 90일 최저가를 갱신한 TOP 10을 한눈에 알려 드립니다. 앱 설치 없이 무료로 받아 보세요.",
    comingSoon: "채널 오픈 준비 중",
    comingSoonToast: "채널 오픈 준비 중입니다",
    homeGuideToast: "브라우저 메뉴의 ‘홈 화면에 추가’를 선택하면 앱처럼 열 수 있습니다",
    channels: [
      {
        id: "kakao",
        name: "오픈카톡방",
        desc: "카카오톡 채널을 추가하고 매일 아침 알림을 받아 보세요.",
        url: null,
        ready: false,
      },
      {
        id: "telegram",
        name: "텔레그램 채널",
        desc: "텔레그램 채널에 가입하면 새 역대가가 올라올 때 바로 알려 드립니다.",
        url: null,
        ready: false,
      },
      {
        id: "home",
        name: "홈 화면에 추가",
        desc: "iPhone: 공유 버튼 → ‘홈 화면에 추가’ · Android: 브라우저 메뉴 → ‘홈 화면에 추가’.",
        url: null,
        ready: true,
      },
    ],
  },

  /* 제휴 연동 지점
     · affiliate.linkBuilder(item) → 제휴 딥링크 URL (가장 우선)
     · affiliate.providers[].keys 에 키를 넣으면, 상품 데이터의 item.affiliateUrl 에
       provider.trackingParam 추적 파라미터를 붙여 실제 딥링크로 바로 이동한다.
     · 키가 없거나 affiliateUrl이 없으면 안내 토스트만 표시된다. */
  affiliate: {
    linkBuilder: null,
    apiEndpoint: null,
    deeplinkToast: () =>
      "제휴 링크 연결 준비 중입니다 (제휴 키 등록 후 해당 쇼핑몰로 바로 연결됩니다)",
    shareToast: "링크가 복사됐어요! 카톡으로 편하게 공유하세요",
    shareUrlBuilder: null,
    providers: {
      coupang_partners: {
        name: "쿠팡 파트너스",
        platforms: ["coupang"],
        status: "pending",
        keyFields: ["accessKey", "secretKey", "trackingId"],
        keys: { accessKey: null, secretKey: null, trackingId: null },
        trackingParam: "subid",
        linkTemplate: null,
        buildDeeplink: null,
        note: "파트너스 API 상품 URL(item.affiliateUrl) + trackingId(subid)",
      },
      toss_sharing: {
        name: "토스쇼핑 쉐어링크",
        platforms: ["toss"],
        status: "pending",
        keyFields: ["apiKey", "trackingId"],
        keys: { apiKey: null, trackingId: null },
        trackingParam: "subId",
        linkTemplate: null,
        buildDeeplink: null,
        note: "쉐어링크 API 상품 URL + 추적 ID",
      },
      naver_connect: {
        name: "네이버 쇼핑커넥트",
        platforms: ["naver"],
        status: "pending",
        keyFields: ["apiKey", "trackingId"],
        keys: { apiKey: null, trackingId: null },
        trackingParam: "NaPm",
        linkTemplate: null,
        buildDeeplink: null,
        note: "쇼핑커넥트 상품 링크 + 추적 파라미터",
      },
      cm29_curator: {
        name: "29CM 큐레이터",
        platforms: ["29cm"],
        status: "pending",
        keyFields: ["apiKey", "trackingId"],
        keys: { apiKey: null, trackingId: null },
        trackingParam: "utm_content",
        linkTemplate: null,
        buildDeeplink: null,
        note: "큐레이터 링크 + 추적 파라미터",
      },
      adpick: {
        name: "애드픽 (SSG·이마트몰·G마켓)",
        platforms: ["ssg", "emart", "gmarket"],
        status: "pending",
        keyFields: ["apiKey", "trackingId"],
        keys: { apiKey: null, trackingId: null },
        trackingParam: "subid",
        linkTemplate: null,
        buildDeeplink: null,
        note: "애드픽 제휴 링크 + 추적 파라미터",
      },
      global_partners: {
        name: "해외직구 제휴 (알리·아마존)",
        platforms: ["global"],
        status: "pending",
        keyFields: ["apiKey", "trackingId"],
        keys: { apiKey: null, trackingId: null },
        trackingParam: "tag",
        linkTemplate: null,
        buildDeeplink: null,
        note: "알리·아마존 어소시에이트 태그",
      },
    },
  },
};
