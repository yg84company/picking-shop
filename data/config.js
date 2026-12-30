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
    updateSchedule: "실시간 확인 제휴 상품 · 2026.12.30 8차 배치 · 총 678개 (토스쇼핑 374 · 오늘의집 72 · 쿠팡 23 · G마켓 88 · 롯데온 29 · 뉴퍼마켓 89 · 하이마트 3)",
    searchPlaceholder: "피킹샵에서 검색하세요! — 상품·브랜드·쇼핑몰 (예: 쿠팡, 토스, 운동화)",
    editTitle: "오늘의 에디트",
    editNote: "실제 제휴 상품의 오늘 확인 가격을 한곳에서 · 추천순으로 골랐습니다",
    top100Title: "이 상품 놓치지 마세요!",
    top100Note: "쿠팡·토스쇼핑 우선 · 오늘 확인한 실시간 특가",
    top100Limit: 100,
    dataBadge: "실시간 확인",
    sampleNote:
      "상품명·판매가·제휴 링크는 2026년 12월 30일 실제 상품 페이지와 제휴 프로그램에서 확인한 값입니다. 표시 가격은 확인 시점 기준이며, 쿠폰·타임딜·재고에 따라 각 쇼핑몰에서 달라질 수 있습니다. 상품 이미지는 각 쇼핑몰이 제공하는 공식 상품 이미지입니다.",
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
      "표시되는 상품명·가격·수집 시각은 2026년 12월 30일 실제 상품 페이지와 제휴 프로그램에서 확인한 값입니다. 쇼핑몰 사정(쿠폰·타임딜·재고)에 따라 실제 판매 가격과 다를 수 있습니다. 상품 이미지는 각 쇼핑몰이 제공하는 공식 상품 이미지를 사용하며, 로드되지 않을 때만 자체 제작 일러스트로 대체합니다.",
    sampleSub:
      "제휴 링크는 링크프라이스(계정 A100713321)와 오늘의집 큐레이터(회원번호 23311886)에서 실제 발급받은 트래킹 링크입니다. 플랫폼 명칭은 중립적인 텍스트 라벨로만 표기하며, 특정 플랫폼의 로고·도형을 사용하지 않습니다.",
    history:
      "90일 가격 추이 데이터는 아직 수집 전입니다 · 확인 시점 실시간 확인가 기준",
    ctaNote:
      "제휴 링크를 통해 해당 쇼핑몰로 이동합니다. 구매 시 피킹샵이 일정 수수료를 받을 수 있으며, 상품 가격에는 영향을 주지 않습니다.",
  },

  /* 플랫폼 필터 — 이름은 중립적 텍스트 라벨로만 표기(로고·도형 사용 안 함). */
  platforms: [
    { id: "all", label: "전체" },
    { id: "coupang", label: "쿠팡" },
    { id: "toss", label: "토스쇼핑" },
    { id: "ohou", label: "오늘의집" },
    { id: "gmarket", label: "G마켓" },
    { id: "lotteon", label: "롯데온" },
    { id: "himart", label: "하이마트" },
    { id: "newper", label: "뉴퍼마켓" },
  ],

  categories: [
    { id: "all", label: "전체" },
    { id: "food", label: "식품" },
    { id: "beauty", label: "뷰티" },
    { id: "fashion", label: "의류·잡화" },
    { id: "tech", label: "가전" },
    { id: "living", label: "리빙·생활" },
  ],

  /* 히어로 캐러셀 — 1~5위 인기 상품 (이 브라우저 클릭 수 기반 · localStorage) */
  hero: {
    topN: 5,
    autoplayMs: 3800,
    clickStorageKey: "picking_shop_click_counts_v1",
    labelFallback: "오늘의 인기 특가 TOP 5",
    labelClick: "클릭 기반 실시간 인기 TOP 5",
  },

  /* 가운데 띠 배너 — 3종 로테이션 */
  strip: {
    autoplayMs: 3800,
  },

  /* 2행 × 5열 퀵 아이콘 그리드 — 1행: 쇼핑몰, 2행: 카테고리. 탭 한 번으로 즉시 필터링 */
  quickMenu: [
    { id: "pl-coupang", type: "platform", value: "coupang", label: "쿠팡", emoji: "🛒", color: "#E53935" },
    { id: "pl-toss", type: "platform", value: "toss", label: "토스쇼핑", emoji: "💙", color: "#0064FF" },
    { id: "pl-ohou", type: "platform", value: "ohou", label: "오늘의집", emoji: "🏠", color: "#35C5F0" },
    { id: "pl-gmarket", type: "platform", value: "gmarket", label: "G마켓", emoji: "🛍️", color: "#2E7D32" },
    { id: "pl-lotteon", type: "platform", value: "lotteon", label: "롯데온", emoji: "🏬", color: "#EF2A23" },
    { id: "cat-food", type: "category", value: "food", label: "식품", emoji: "🍎", color: "#FB8C00" },
    { id: "cat-living", type: "category", value: "living", label: "리빙", emoji: "🛋️", color: "#00897B" },
    { id: "cat-tech", type: "category", value: "tech", label: "가전", emoji: "📱", color: "#1E88E5" },
    { id: "cat-beauty", type: "category", value: "beauty", label: "뷰티", emoji: "💄", color: "#E91E63" },
    { id: "cat-fashion", type: "category", value: "fashion", label: "의류·잡화", emoji: "👟", color: "#8E24AA" },
  ],

  /* 목표 500+ 상품 구성 비중 (식품 중심 + 뷰티·의류·가전·리빙·생활) */
  targetMix: {
    total: 500,
    label: "목표 500+ 상품 구성 비중",
    note: "식품 200 · 뷰티 50 · 의류·잡화 50 · 가전 30 · 리빙·생활 170+",
    categories: [
      { id: "food", label: "식품", target: 200 },
      { id: "beauty", label: "뷰티", target: 50 },
      { id: "fashion", label: "의류·잡화", target: 50 },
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
    { id: "recommend", label: "추천순 (쿠팡·토스 우선)" },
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
    compactLabel: "최근",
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
    suggestedKeywords: ["쿠팡", "토스쇼핑", "생수", "닭가슴살", "크림", "화장지", "이어폰"],
    clearToast: "최근 검색어를 모두 삭제했습니다",
  },

  /* 매일 역대가 TOP 10 알림 받기 — 채널 URL은 오픈 시 이곳에 입력 */
  notify: {
    enabled: true,
    stripText: "매일 실시간 특가 TOP 10 알림 받기",
    stripFree: "(무료)",
    stripAction: "알림 받기",
    title: "매일 실시간 특가 TOP 10 알림 받기",
    sub: "매일 아침, 오늘 확인한 실시간 특가 TOP 10을 한눈에 알려 드립니다. 앱 설치 없이 무료로 받아 보세요.",
    comingSoon: "채널 오픈 준비 중",
    comingSoonToast: "채널 오픈 준비 중입니다",
    homeGuideToast: "브라우저 메뉴의 ‘홈 화면에 추가’를 선택하면 앱처럼 열 수 있습니다",
    channels: [
      {
        id: "kakao",
        name: "오픈카톡방",
        state: "운영 중",
        desc: "카카오톡 오픈채팅방에 참여하고 매일 아침 실시간 특가 알림을 받아 보세요.",
        cta: "오픈카톡방 참여하기 →",
        url: "https://open.kakao.com/o/gctMSv3i",
        ready: true,
        theme: "kakao",
      },
      {
        id: "home",
        name: "홈 화면에 추가",
        state: "이용 가능",
        desc: "iPhone(사파리)·Android 모두 3단계면 끝! 홈 화면에 추가하고 앱처럼 열어 보세요.",
        cta: "방법 보기",
        action: "guide",
        url: null,
        ready: true,
        theme: "home",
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
      "이 상품의 제휴 링크가 아직 없습니다. 잠시 후 다시 확인해 주세요.",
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
