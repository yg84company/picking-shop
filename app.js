/* ============================================================
   PICKING SHOP · 피킹샵 — app.js · v3
   - 기본 섹션: 오늘의 역대가 TOP 100 (순위 배지 · 할인율순)
   - 뷰: 오늘의 에디트 / 오늘의 역대가 TOP 100, 보기: 바둑판형 / 리스트형
   - 2×5 카테고리 아이콘 퀵메뉴 (스튜디오 썸네일)
   - 플랫폼·카테고리·가격대·할인율·역대가·오늘 등록·검색·정렬
   - 사진/상품명 클릭 → 제휴 딥링크 직결 (제휴 키 등록 전에는 준비 안내 토스트)
   - 가격추이 모달(90일 스파크라인) / 공유(링크 복사)
   - 최근 본 상품 (localStorage · 최대 10개 · 중복 제거 · 최신순)
   - 찜하기(하트 + 보관함 드로어 · localStorage)
   - 최근 검색어(최대 8개) + 추천 인기 키워드 드롭다운
   - 매일 역대가 TOP 10 알림 받기 모달
   - 상품 사진: 쇼핑몰 공식 상품 이미지 URL(item.image) — 로드 실패 시 오리지널 SVG 일러스트로 자동 폴백
   ============================================================ */
(function () {
  'use strict';

  const CFG = window.PICKING_CONFIG;
  const RAW = window.PICKING_ITEMS || [];
  const PAGE_SIZE = 24; // 무한 스크롤 한 번에 이어 붙이는 개수

  const platformMap = new Map(CFG.platforms.map((p) => [p.id, p.label]));
  const categoryMap = new Map(CFG.categories.map((c) => [c.id, c.label]));
  const rangeMap = new Map(CFG.discountRanges.map((r) => [r.id, r]));
  const priceRangeMap = new Map(CFG.priceRanges.map((r) => [r.id, r]));

  /* 몰별 가격 안내 라벨 — 카드 가격 아래 작은 한 줄 보조 라벨 + 상세 모달 1줄 설명 */
  const PRICE_GUIDE = {
    gmarket: {
      label: '쿠폰가 기준',
      note: 'G마켓은 쿠폰을 받아 적용한 쿠폰가 기준입니다. 쿠폰을 적용하지 않으면 페이지의 판매가가 더 높게 보일 수 있어요.',
    },
    himart: {
      label: '카드 최대혜택가 별도',
      note: '하이마트 표시가는 총 합계금액 기준이며, 카드·간편결제 즉시할인을 적용한 최대혜택가는 결제 시 별도로 더 낮을 수 있어요.',
    },
    toss: {
      label: '앱에서 최종가 확인',
      note: '토스쇼핑은 웹에서 가격을 표시하지 않아요. 토스 앱에서 최종 결제 가격을 확인해 주세요.',
    },
  };

  const state = {
    view: 'top100',   // 'top100' = 홈(전체 300개) | 'rank100' = 인기·판매순위 TOP 100 | 'edit' = 오늘의 에디트
    mode: 'grid',     // 'grid' = 바둑판형 (기본) | 'list' = 리스트형
    platform: 'all',
    category: 'all',
    price: 'all',
    discount: 'all',
    allTimeLow: false,
    todayNew: false,
    sort: 'recommend',
    query: '',
    limit: PAGE_SIZE,
  };

  /* ---------- helpers ---------- */
  const fmt = (n) => Number(n).toLocaleString('ko-KR');
  const pad2 = (n) => String(n).padStart(2, '0');
  const esc = (s) =>
    String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  function collectedLabel(iso) {
    return `${iso.slice(0, 4)}. ${iso.slice(5, 7)}. ${iso.slice(8, 10)}. ${iso.slice(11, 16)}`;
  }

  const items = RAW.map((it, idx) => {
    const hasDiscount = it.originalPrice && it.originalPrice > it.salePrice;
    const discountPct = hasDiscount ? Math.round((1 - it.salePrice / it.originalPrice) * 100) : 0;
    const saveAmount = hasDiscount ? it.originalPrice - it.salePrice : 0;
    const hist = it.priceHistory || [];
    const histMin = hist.length ? Math.min(...hist) : it.salePrice;
    return {
      ...it,
      discountPct,
      saveAmount,
      histMin,
      timeHM: it.collectedAt.slice(11, 16),
      dateLabel: collectedLabel(it.collectedAt),
      platformLabel: platformMap.get(it.platform) || it.platform,
      categoryLabel: categoryMap.get(it.category) || it.category,
      priceLabel: (PRICE_GUIDE[it.platform] || {}).label || '',
      priceGuideNote: (PRICE_GUIDE[it.platform] || {}).note || '',
      order: idx,
    };
  });
  const byId = new Map(items.map((i) => [i.id, i]));
  const atlTotal = items.filter((i) => i.verifiedToday).length;

  /* ============================================================
     인기·판매순위 TOP 100
     — selectionBasis의 판매·인기 랭킹(소스별 상대 순위 0~100점) 45%
       + 할인율(%) 55%를 합산해 전체 300개를 1~300위로 정렬
     ============================================================ */
  (function buildPopularRanking() {
    const groups = new Map();
    for (const it of items) {
      const m = /(\d+)\s*위/.exec(it.selectionBasis || '');
      it.sourceRank = m ? Number(m[1]) : null;
      it.rankPoint = null;
      if (it.sourceRank != null) {
        const key = (it.selectionBasis || '').replace(/\s*\d+\s*위.*$/, '');
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(it);
      }
    }
    for (const arr of groups.values()) {
      arr.sort((a, b) => a.sourceRank - b.sourceRank || a.order - b.order);
      arr.forEach((it, i) => {
        it.rankPoint = arr.length > 1 ? 100 * (1 - i / (arr.length - 1)) : 100;
      });
    }
    for (const it of items) {
      if (it.rankPoint == null) it.rankPoint = 60; // 랭킹 표기가 없는 초기 확인 상품
      it.popularity = it.rankPoint * 0.45 + Math.min(it.discountPct, 100) * 0.55;
    }
  })();
  const TOP100_LIMIT = CFG.brand.top100Limit || 100;
  const top100Ranked = [...items]
    .sort(
      (a, b) =>
        b.popularity - a.popularity ||
        b.discountPct - a.discountPct ||
        b.saveAmount - a.saveAmount ||
        a.order - b.order
    )
    .slice(0, TOP100_LIMIT);
  const top100Index = new Map(top100Ranked.map((it, i) => [it.id, i]));

  /* ============================================================
     버튼용 미니 아이콘 (오리지널 선 아이콘)
     ============================================================ */
  const ICON = {
    history: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9" stroke-linecap="round"/><path d="M4 4.5V8h3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 8v4.4l3 1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    spark: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2.5 13.5 6.5 9l3.2 3 4-6 3.8 4.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M2.5 17h15" stroke-linecap="round"/></svg>`,
    share: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="14.5" cy="4.5" r="2.3"/><circle cx="5.5" cy="10" r="2.3"/><circle cx="14.5" cy="15.5" r="2.3"/><path d="M7.5 8.9 12.5 5.7M7.5 11.1l5 3.2" stroke-linecap="round"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4 4.9 13.8A5.4 5.4 0 0 1 12 6.3a5.4 5.4 0 0 1 7.1 7.5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>`,
    bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 2H4.4z" stroke-linejoin="round"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0" stroke-linecap="round"/></svg>`,
  };

  /* ============================================================
     오리지널 SVG 상품 일러스트 (상품 사진 로드 실패 시 폴백)
     ============================================================ */
  const SHADOW = '<ellipse cx="200" cy="414" rx="92" ry="11" fill="#171512" opacity=".07"/>';
  const FLOOR = '<line x1="64" y1="446" x2="336" y2="446" stroke="#171512" stroke-opacity=".16" stroke-width="1"/>';
  const STROKE = '#1B1B1B';

  const ART = {
    waterbottle: `
      <rect x="168" y="118" width="64" height="24" rx="5" fill="${STROKE}"/>
      <rect x="176" y="142" width="48" height="18" fill="var(--t2)" stroke="${STROKE}" stroke-width="1.6"/>
      <path d="M176 160 C158 172 148 190 148 212 V 388 a12 12 0 0 0 12 12 H240 a12 12 0 0 0 12 -12 V 212 c0 -22 -10 -40 -28 -52 z" fill="var(--t3)" fill-opacity=".34" stroke="${STROKE}" stroke-width="1.6"/>
      <rect x="156" y="236" width="88" height="96" fill="#F8F7F4" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="172" y1="264" x2="228" y2="264" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="172" y1="282" x2="228" y2="282" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="184" y1="300" x2="216" y2="300" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="160" y1="190" x2="160" y2="380" stroke="#FFFFFF" stroke-opacity=".55" stroke-width="2.6" stroke-linecap="round"/>`,

    oilbottle: `
      <rect x="182" y="104" width="36" height="24" rx="4" fill="${STROKE}"/>
      <rect x="188" y="128" width="24" height="34" fill="var(--t2)" stroke="${STROKE}" stroke-width="1.6"/>
      <path d="M188 162 C168 176 158 196 158 218 V 388 a14 14 0 0 0 14 14 H228 a14 14 0 0 0 14 -14 V 218 c0 -22 -10 -42 -30 -56 z" fill="var(--t3)" fill-opacity=".45" stroke="${STROKE}" stroke-width="1.6"/>
      <rect x="164" y="250" width="72" height="96" fill="#F8F7F4" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="178" y1="280" x2="222" y2="280" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="178" y1="298" x2="222" y2="298" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="186" y1="316" x2="214" y2="316" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="172" y1="198" x2="172" y2="380" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="2.6" stroke-linecap="round"/>`,

    tissue: `
      <rect x="146" y="330" width="108" height="74" rx="8" fill="var(--t3)" fill-opacity=".42" stroke="${STROKE}" stroke-width="1.6"/>
      <rect x="152" y="252" width="96" height="70" rx="8" fill="var(--t3)" fill-opacity=".5" stroke="${STROKE}" stroke-width="1.6"/>
      <rect x="158" y="180" width="84" height="66" rx="8" fill="var(--t3)" fill-opacity=".58" stroke="${STROKE}" stroke-width="1.6"/>
      <ellipse cx="200" cy="180" rx="42" ry="12" fill="var(--t2)" stroke="${STROKE}" stroke-width="1.6"/>
      <ellipse cx="200" cy="180" rx="14" ry="4" fill="#F8F7F4" stroke="${STROKE}" stroke-width="1.4"/>
      <ellipse cx="200" cy="252" rx="48" ry="13" fill="var(--t2)" stroke="${STROKE}" stroke-width="1.6"/>
      <ellipse cx="200" cy="252" rx="16" ry="4.5" fill="#F8F7F4" stroke="${STROKE}" stroke-width="1.4"/>
      <ellipse cx="200" cy="330" rx="54" ry="14" fill="var(--t2)" stroke="${STROKE}" stroke-width="1.6"/>
      <ellipse cx="200" cy="330" rx="18" ry="5" fill="#F8F7F4" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="156" y1="352" x2="156" y2="396" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="2.4" stroke-linecap="round"/>`,

    meat: `
      <rect x="112" y="252" width="176" height="118" rx="16" fill="var(--t3)" fill-opacity=".22" stroke="${STROKE}" stroke-width="1.6"/>
      <path d="M134 300 C150 264 236 252 262 286 C284 316 252 356 196 356 C150 356 122 334 134 300 Z" fill="var(--t3)" fill-opacity=".72" stroke="${STROKE}" stroke-width="1.6"/>
      <path d="M164 304 C178 286 212 282 232 296" fill="none" stroke="#F8F7F4" stroke-width="3" stroke-linecap="round"/>
      <path d="M156 324 C176 314 212 312 240 322" fill="none" stroke="#F8F7F4" stroke-width="3" stroke-linecap="round"/>
      <path d="M186 280 C200 274 216 274 228 282" fill="none" stroke="#F8F7F4" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="228" cy="332" r="9" fill="#F8F7F4" fill-opacity=".9" stroke="${STROKE}" stroke-width="1.2"/>
      <line x1="128" y1="270" x2="128" y2="352" stroke="#FFFFFF" stroke-opacity=".35" stroke-width="2.4" stroke-linecap="round"/>`,

    towel: `
      <rect x="118" y="322" width="164" height="54" rx="10" fill="var(--t3)" fill-opacity=".42" stroke="${STROKE}" stroke-width="1.6"/>
      <rect x="118" y="262" width="164" height="54" rx="10" fill="var(--t3)" fill-opacity=".54" stroke="${STROKE}" stroke-width="1.6"/>
      <rect x="118" y="202" width="164" height="54" rx="10" fill="var(--t3)" fill-opacity=".66" stroke="${STROKE}" stroke-width="1.6"/>
      <line x1="142" y1="202" x2="142" y2="376" stroke="${STROKE}" stroke-width="1.2" opacity=".35"/>
      <path d="M162 222 H262 M162 282 H262 M162 342 H262" stroke="#F8F7F4" stroke-width="3" opacity=".6" stroke-linecap="round"/>
      <line x1="130" y1="214" x2="130" y2="368" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="2.4" stroke-linecap="round"/>`,

    pouch: `
      <path d="M150 176 h100 l10 28 v182 a12 12 0 0 1 -12 12 h-96 a12 12 0 0 1 -12 -12 v-182 z" fill="var(--t3)" fill-opacity=".4" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="152" y1="196" x2="248" y2="196" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="158" y1="182" x2="242" y2="182" stroke="${STROKE}" stroke-width="1.2" opacity=".5"/>
      <rect x="160" y="228" width="80" height="92" rx="4" fill="#F8F7F4" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="174" y1="256" x2="226" y2="256" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="174" y1="274" x2="226" y2="274" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="182" y1="292" x2="218" y2="292" stroke="${STROKE}" stroke-width="1.4"/>
      <circle cx="200" cy="360" r="19" fill="none" stroke="${STROKE}" stroke-width="1.4"/>
      <path d="M192 360 q8 -10 16 0" fill="none" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="164" y1="214" x2="164" y2="380" stroke="#FFFFFF" stroke-opacity=".45" stroke-width="2.4" stroke-linecap="round"/>`,

    supplement: `
      <rect x="160" y="128" width="80" height="30" rx="6" fill="${STROKE}"/>
      <rect x="168" y="158" width="64" height="18" fill="var(--t2)" stroke="${STROKE}" stroke-width="1.6"/>
      <rect x="150" y="176" width="100" height="216" rx="20" fill="var(--t3)" fill-opacity=".45" stroke="${STROKE}" stroke-width="1.6"/>
      <rect x="162" y="230" width="76" height="112" rx="6" fill="#F8F7F4" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="176" y1="260" x2="224" y2="260" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="176" y1="278" x2="224" y2="278" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="184" y1="296" x2="216" y2="296" stroke="${STROKE}" stroke-width="1.4"/>
      <circle cx="200" cy="320" r="7" fill="none" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="162" y1="202" x2="162" y2="376" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="2.6" stroke-linecap="round"/>`,

    tube: `
      <path d="M156 184 Q200 172 244 184 V 338 H 156 Z" fill="var(--t3)" fill-opacity=".4" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="168" y1="198" x2="232" y2="198" stroke="${STROKE}" stroke-width="1.2"/>
      <rect x="170" y="338" width="60" height="52" rx="6" fill="${STROKE}"/>
      <rect x="170" y="230" width="60" height="72" fill="#F8F7F4" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="182" y1="252" x2="218" y2="252" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="182" y1="266" x2="218" y2="266" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="182" y1="280" x2="204" y2="280" stroke="${STROKE}" stroke-width="1.4"/>`,

    egg: `
      <path d="M200 208 C238 208 262 262 262 308 C262 358 234 392 200 392 C166 392 138 358 138 308 C138 262 162 208 200 208 Z" fill="var(--t3)" fill-opacity=".4" stroke="${STROKE}" stroke-width="1.6"/>
      <path d="M154 302 C162 262 180 230 198 224" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <circle cx="200" cy="314" r="7" fill="none" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="182" y1="340" x2="218" y2="340" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="190" y1="352" x2="210" y2="352" stroke="${STROKE}" stroke-width="1.4"/>`,

    cologne: `
      <rect x="148" y="212" width="104" height="182" rx="10" fill="var(--t3)" fill-opacity=".4" stroke="${STROKE}" stroke-width="1.6"/>
      <path d="M148 338 h104 v47 a10 10 0 0 1 -10 10 h-84 a10 10 0 0 1 -10 -10 z" fill="var(--t3)" fill-opacity=".55"/>
      <rect x="148" y="212" width="104" height="182" rx="10" fill="none" stroke="${STROKE}" stroke-width="1.6"/>
      <rect x="186" y="190" width="28" height="22" fill="var(--t2)" stroke="${STROKE}" stroke-width="1.6"/>
      <path d="M182 190 v-10 a18 18 0 0 1 36 0 v10 z" fill="${STROKE}"/>
      <rect x="170" y="254" width="60" height="70" fill="#F8F7F4" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="182" y1="276" x2="218" y2="276" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="182" y1="290" x2="218" y2="290" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="182" y1="304" x2="204" y2="304" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="162" y1="238" x2="162" y2="378" stroke="#FFFFFF" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round"/>`,

    headphones: `
      <path d="M128 302 C128 166 272 166 272 302" fill="none" stroke="${STROKE}" stroke-width="14" stroke-linecap="round"/>
      <path d="M128 302 C128 166 272 166 272 302" fill="none" stroke="var(--t3)" stroke-width="7" stroke-linecap="round"/>
      <rect x="100" y="282" width="56" height="108" rx="26" fill="${STROKE}"/>
      <rect x="244" y="282" width="56" height="108" rx="26" fill="${STROKE}"/>
      <rect x="112" y="298" width="18" height="78" rx="9" fill="var(--t3)" opacity=".6"/>
      <rect x="270" y="298" width="18" height="78" rx="9" fill="var(--t3)" opacity=".6"/>`,

    speaker: `
      <path d="M180 204 q20 -26 40 0" fill="none" stroke="${STROKE}" stroke-width="4" stroke-linecap="round"/>
      <rect x="148" y="204" width="104" height="186" rx="26" fill="var(--t3)" fill-opacity=".6" stroke="${STROKE}" stroke-width="1.6"/>
      <ellipse cx="200" cy="204" rx="52" ry="10" fill="var(--t2)" stroke="${STROKE}" stroke-width="1.6"/>
      <line x1="156" y1="228" x2="244" y2="228" stroke="${STROKE}" stroke-width="1" opacity=".45"/>
      <line x1="154" y1="240" x2="246" y2="240" stroke="${STROKE}" stroke-width="1" opacity=".45"/>
      <line x1="153" y1="252" x2="247" y2="252" stroke="${STROKE}" stroke-width="1" opacity=".45"/>
      <rect x="176" y="300" width="48" height="26" fill="#F8F7F4" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="186" y1="313" x2="214" y2="313" stroke="${STROKE}" stroke-width="1.4"/>
      <circle cx="200" cy="352" r="3" fill="${STROKE}"/>
      <line x1="162" y1="224" x2="162" y2="368" stroke="#FFFFFF" stroke-opacity=".45" stroke-width="2.2" stroke-linecap="round"/>`,

    shirt: `
      <path d="M164 192 l-56 32 l22 54 l26 -13 v148 h88 v-148 l26 13 l22 -54 l-56 -32 c-8 13 -64 13 -72 0 z" fill="var(--t3)" fill-opacity=".42" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M164 192 q36 24 72 0" fill="none" stroke="${STROKE}" stroke-width="1.4"/>
      <line x1="200" y1="214" x2="200" y2="412" stroke="${STROKE}" stroke-width="1.2" opacity=".6"/>
      <circle cx="200" cy="248" r="2.4" fill="${STROKE}"/>
      <circle cx="200" cy="286" r="2.4" fill="${STROKE}"/>
      <circle cx="200" cy="324" r="2.4" fill="${STROKE}"/>
      <circle cx="200" cy="362" r="2.4" fill="${STROKE}"/>
      <rect x="214" y="252" width="24" height="28" fill="none" stroke="${STROKE}" stroke-width="1.2"/>
      <path d="M132 236 l18 44" fill="none" stroke="${STROKE}" stroke-width="1.1" opacity=".45"/>
      <path d="M268 236 l-18 44" fill="none" stroke="${STROKE}" stroke-width="1.1" opacity=".45"/>`,

    sweater: `
      <path d="M164 196 l-48 34 l20 62 l32 -15 v132 h64 v-132 l32 15 l20 -62 l-48 -34 c-10 14 -62 14 -72 0 z" fill="var(--t3)" fill-opacity=".42" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M164 196 q36 22 72 0" fill="none" stroke="${STROKE}" stroke-width="1.4"/>
      <path d="M172 202 q28 15 56 0" fill="none" stroke="${STROKE}" stroke-width="1.1" opacity=".55"/>
      <path d="M170 398 v13 M182 398 v13 M194 398 v13 M206 398 v13 M218 398 v13 M230 398 v13" stroke="${STROKE}" stroke-width="1.1" opacity=".55"/>
      <path d="M138 282 l16 8 M130 268 l16 8" stroke="${STROKE}" stroke-width="1.1" opacity=".4"/>
      <path d="M262 282 l-16 8 M270 268 l-16 8" stroke="${STROKE}" stroke-width="1.1" opacity=".4"/>`,

    pot: `
      <path d="M126 292 h-18 a10 10 0 0 0 -10 10 v14 a10 10 0 0 0 10 10 h18" fill="none" stroke="${STROKE}" stroke-width="6" stroke-linecap="round"/>
      <path d="M274 292 h18 a10 10 0 0 1 10 10 v14 a10 10 0 0 1 -10 10 h-18" fill="none" stroke="${STROKE}" stroke-width="6" stroke-linecap="round"/>
      <path d="M126 272 h148 v94 a24 24 0 0 1 -24 24 h-100 a24 24 0 0 1 -24 -24 z" fill="var(--t3)" fill-opacity=".5" stroke="${STROKE}" stroke-width="1.6"/>
      <path d="M116 272 Q200 220 284 272 Z" fill="var(--t3)" fill-opacity=".32" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
      <circle cx="200" cy="240" r="13" fill="${STROKE}"/>
      <path d="M148 294 v68" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="2.4" stroke-linecap="round"/>`,

    box: `
      <rect x="122" y="244" width="156" height="132" rx="2" fill="var(--t3)" fill-opacity=".42" stroke="${STROKE}" stroke-width="1.6"/>
      <line x1="122" y1="284" x2="278" y2="284" stroke="${STROKE}" stroke-width="1.4"/>
      <rect x="186" y="244" width="28" height="132" fill="var(--t3)" fill-opacity=".8" stroke="${STROKE}" stroke-width="1.4"/>
      <path d="M200 244 C176 210 144 226 168 244 Z" fill="var(--t2)" stroke="${STROKE}" stroke-width="1.4"/>
      <path d="M200 244 C224 210 256 226 232 244 Z" fill="var(--t2)" stroke="${STROKE}" stroke-width="1.4"/>
      <circle cx="200" cy="244" r="5" fill="${STROKE}"/>
      <rect x="136" y="300" width="40" height="58" fill="#F8F7F4" stroke="${STROKE}" stroke-width="1.2"/>
      <line x1="144" y1="318" x2="168" y2="318" stroke="${STROKE}" stroke-width="1.2"/>
      <line x1="144" y1="330" x2="168" y2="330" stroke="${STROKE}" stroke-width="1.2"/>
      <line x1="144" y1="342" x2="160" y2="342" stroke="${STROKE}" stroke-width="1.2"/>`,

    scarf: `
      <path d="M112 196 L288 176 L292 224 L118 246 Z" fill="var(--t3)" fill-opacity=".5" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M128 246 L282 226 L268 376 L142 390 Z" fill="var(--t3)" fill-opacity=".32" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="132" y1="230" x2="282" y2="212" stroke="${STROKE}" stroke-width="1.2" opacity=".4"/>
      <line x1="146" y1="290" x2="276" y2="274" stroke="${STROKE}" stroke-width="1.2" opacity=".35"/>
      <line x1="142" y1="336" x2="272" y2="322" stroke="${STROKE}" stroke-width="1.2" opacity=".35"/>
      <path d="M146 390 l-4 22 M160 388 l-4 22 M176 386 l-4 22 M192 384 l-4 22 M208 382 l-4 22 M224 380 l-4 22 M240 379 l-4 22 M256 377 l-4 22 M268 376 l-4 22" stroke="${STROKE}" stroke-width="1.4" stroke-linecap="round"/>`,
  };

  function artSvg(item) {
    const body = ART[item.art] || ART.box;
    return `<svg viewBox="0 0 400 500" aria-hidden="true" focusable="false">${FLOOR}${SHADOW}${body}</svg>`;
  }

  /* 쇼핑몰 공식 상품 사진 <img>. 로드 실패 시 is-failed 로 숨겨 아래 일러스트가 그대로 보인다. */
  function photoHtml(item, cls) {
    if (!item.image) return '';
    return `<img class="${cls}" src="${esc(item.image)}" alt="${esc(item.brand)} ${esc(item.name)} 상품 사진" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.classList.add('is-failed');if(this.closest('.has-photo'))this.closest('.has-photo').classList.remove('has-photo')">`;
  }

  /* ============================================================
     2×5 카테고리 퀵메뉴 — 스튜디오 사진 느낌의 오리지널 썸네일
     (외부 사진·로고 0건, 직접 그린 벡터 일러스트)
     ============================================================ */
  const QUICK_ART = {
    all: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="60" cy="99" rx="34" ry="5" fill="#111" opacity=".10"/>
        <circle cx="44" cy="40" r="11" fill="#C4574A"/>
        <path d="M44 29 q4 -6 10 -7" fill="none" stroke="#40594A" stroke-width="2.4" stroke-linecap="round"/>
        <rect x="62" y="26" width="15" height="24" rx="3" fill="#8FA2B3" stroke="${STROKE}" stroke-width="2"/>
        <rect x="66.5" y="20" width="6" height="6" fill="${STROKE}"/>
        <path d="M36 50 h48 l5 42 a4 4 0 0 1 -4 4 H35 a4 4 0 0 1 -4 -4 z" fill="#FFFFFF" stroke="${STROKE}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M45 52 V42 a15 15 0 0 1 30 0 V52" fill="none" stroke="${STROKE}" stroke-width="2" stroke-linecap="round"/>
        <line x1="44" y1="68" x2="76" y2="68" stroke="${STROKE}" stroke-width="2" stroke-linecap="round" opacity=".5"/>
        <line x1="46" y1="78" x2="68" y2="78" stroke="${STROKE}" stroke-width="2" stroke-linecap="round" opacity=".3"/>
      </svg>`,
    top100: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="60" cy="99" rx="38" ry="5" fill="#111" opacity=".10"/>
        <path d="M60 12 l5.2 10.6 11.7 1.7 -8.5 8.3 2 11.6 -10.4 -5.5 -10.4 5.5 2 -11.6 -8.5 -8.3 11.7 -1.7 z" fill="#C9A65C" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
        <rect x="16" y="70" width="28" height="26" rx="3" fill="#D9CFBC" stroke="${STROKE}" stroke-width="2"/>
        <rect x="76" y="60" width="28" height="36" rx="3" fill="#C6B9A2" stroke="${STROKE}" stroke-width="2"/>
        <rect x="44" y="50" width="32" height="46" rx="3" fill="#6B1D2A"/>
        <text x="60" y="83" text-anchor="middle" font-size="26" font-weight="800" fill="#FFFFFF" font-family="'Noto Sans KR', sans-serif">1</text>
        <text x="30" y="88" text-anchor="middle" font-size="13" font-weight="700" fill="${STROKE}" font-family="'Noto Sans KR', sans-serif">2</text>
        <text x="90" y="84" text-anchor="middle" font-size="13" font-weight="700" fill="${STROKE}" font-family="'Noto Sans KR', sans-serif">3</text>
      </svg>`,
    atl: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="60" cy="101" rx="34" ry="5" fill="#111" opacity=".10"/>
        <g transform="rotate(-10 60 60)">
          <path d="M30 33 h42 l19 27 -19 27 h-42 a6 6 0 0 1 -6 -6 v-42 a6 6 0 0 1 6 -6 z" fill="#6B1D2A"/>
          <circle cx="38" cy="60" r="4.6" fill="#FFFFFF"/>
          <path d="M62 42 v32 m0 0 l-9.5 -9.5 m9.5 9.5 l9.5 -9.5" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          <line x1="74" y1="50" x2="82" y2="50" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".75"/>
          <line x1="74" y1="60" x2="80" y2="60" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".5"/>
        </g>
      </svg>`,
    food: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="60" cy="98" rx="36" ry="5" fill="#111" opacity=".10"/>
        <path d="M64 46 l14 -12 14 12 v46 h-28 z" fill="#FFFFFF" stroke="${STROKE}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M64 46 h28 l-14 -12 z" fill="#DCE4EC" stroke="${STROKE}" stroke-width="2" stroke-linejoin="round"/>
        <rect x="72" y="58" width="12" height="18" rx="2" fill="#9FB4C8" stroke="${STROKE}" stroke-width="1.6"/>
        <circle cx="45" cy="67" r="22" fill="#C4574A"/>
        <path d="M45 46 q1 -8 8 -11" fill="none" stroke="#3E5647" stroke-width="3" stroke-linecap="round"/>
        <path d="M47 40 q10 -8 16 -2 q-8 8 -16 2 z" fill="#5D7A62"/>
        <ellipse cx="37" cy="59" rx="5.5" ry="9" fill="#FFFFFF" opacity=".30" transform="rotate(-20 37 59)"/>
        <path d="M21 92 q8 -12 18 -4 q-6 10 -18 4 z" fill="#6E8B6A"/>
        <path d="M43 94 q6 -10 16 -5 q-4 9 -16 5 z" fill="#8AA383"/>
      </svg>`,
    beauty: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="60" cy="98" rx="36" ry="5" fill="#111" opacity=".10"/>
        <rect x="28" y="54" width="26" height="42" rx="6" fill="#EBD9D2" stroke="${STROKE}" stroke-width="2"/>
        <rect x="35" y="42" width="12" height="12" fill="#FFFFFF" stroke="${STROKE}" stroke-width="2"/>
        <rect x="34" y="27" width="14" height="15" rx="3" fill="${STROKE}"/>
        <rect x="32" y="68" width="18" height="16" rx="2" fill="#FFFFFF" stroke="${STROKE}" stroke-width="1.4"/>
        <rect x="60" y="68" width="32" height="28" rx="6" fill="#F7F2EF" stroke="${STROKE}" stroke-width="2"/>
        <rect x="58" y="60" width="36" height="10" rx="4" fill="#C9A65C" stroke="${STROKE}" stroke-width="2"/>
        <rect x="70" y="28" width="12" height="28" rx="2" fill="#6B1D2A"/>
        <path d="M70 28 l12 -9 v9 z" fill="#B3566A" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
        <rect x="68" y="54" width="16" height="8" rx="2" fill="${STROKE}"/>
      </svg>`,
    fashion: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="60" cy="98" rx="36" ry="5" fill="#111" opacity=".10"/>
        <rect x="28" y="73" width="64" height="20" rx="6" fill="#B9AE9C" stroke="${STROKE}" stroke-width="2"/>
        <rect x="32" y="55" width="56" height="20" rx="6" fill="#D9CFBE" stroke="${STROKE}" stroke-width="2"/>
        <rect x="36" y="37" width="48" height="20" rx="6" fill="#EFEAE0" stroke="${STROKE}" stroke-width="2"/>
        <path d="M46 37 v-5 a14 14 0 0 1 28 0 v5" fill="none" stroke="${STROKE}" stroke-width="2"/>
        <line x1="42" y1="65" x2="78" y2="65" stroke="${STROKE}" stroke-width="1.4" opacity=".35"/>
        <line x1="40" y1="83" x2="80" y2="83" stroke="${STROKE}" stroke-width="1.4" opacity=".3"/>
        <path d="M42 37 q4 -6 10 -6" fill="none" stroke="#6B1D2A" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`,
    tech: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="60" cy="99" rx="32" ry="5" fill="#111" opacity=".10"/>
        <path d="M30 74 V60 a30 30 0 0 1 60 0 v14" fill="none" stroke="${STROKE}" stroke-width="6.5" stroke-linecap="round"/>
        <rect x="21" y="62" width="21" height="35" rx="9" fill="${STROKE}"/>
        <rect x="78" y="62" width="21" height="35" rx="9" fill="${STROKE}"/>
        <rect x="26" y="68" width="6" height="22" rx="3" fill="#8FA2B3"/>
        <rect x="88" y="68" width="6" height="22" rx="3" fill="#8FA2B3"/>
        <path d="M52 70 q-4 8 0 16 M68 70 q4 8 0 16" fill="none" stroke="#6B1D2A" stroke-width="2.6" stroke-linecap="round"/>
      </svg>`,
    living: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="60" cy="100" rx="36" ry="5" fill="#111" opacity=".10"/>
        <path d="M34 72 h30 l-4 24 a4 4 0 0 1 -4 3 H42 a4 4 0 0 1 -4 -3 z" fill="#D8C8B4" stroke="${STROKE}" stroke-width="2"/>
        <rect x="31" y="65" width="36" height="8" rx="3" fill="#E8DDCC" stroke="${STROKE}" stroke-width="2"/>
        <path d="M49 65 C49 48 38 42 32 36 M49 65 C49 44 58 38 66 32 M49 65 V42" fill="none" stroke="#4C6B53" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M32 36 q-10 -4 -10 -14 q10 2 14 10 z" fill="#6E8B6A"/>
        <path d="M66 32 q10 -6 12 -16 q-12 2 -16 12 z" fill="#5D7A62"/>
        <path d="M49 42 q-4 -8 2 -14 q6 6 2 14 z" fill="#8AA383"/>
        <path d="M74 76 h22 v16 a8 8 0 0 1 -8 8 h-6 a8 8 0 0 1 -8 -8 z" fill="#FFFFFF" stroke="${STROKE}" stroke-width="2"/>
        <path d="M96 80 h5 a5 5 0 0 1 0 10 h-5" fill="none" stroke="${STROKE}" stroke-width="2"/>
        <path d="M80 68 q2 -5 0 -8 M88 68 q2 -5 0 -8" fill="none" stroke="${STROKE}" stroke-width="1.8" stroke-linecap="round" opacity=".5"/>
      </svg>`,
    '70': `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="60" cy="101" rx="30" ry="5" fill="#111" opacity=".10"/>
        <path d="M42 92 l-6 9 M60 94 v10 M78 92 l6 9" stroke="#C9A65C" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="60" cy="56" r="34" fill="#6B1D2A"/>
        <circle cx="60" cy="56" r="27" fill="none" stroke="#FFFFFF" stroke-width="2" opacity=".6"/>
        <circle cx="48" cy="44" r="6.4" fill="none" stroke="#FFFFFF" stroke-width="4"/>
        <circle cx="72" cy="68" r="6.4" fill="none" stroke="#FFFFFF" stroke-width="4"/>
        <line x1="74" y1="40" x2="46" y2="72" stroke="#FFFFFF" stroke-width="4.6" stroke-linecap="round"/>
      </svg>`,
    today: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="60" cy="100" rx="32" ry="5" fill="#111" opacity=".10"/>
        <rect x="26" y="31" width="64" height="62" rx="8" fill="#FFFFFF" stroke="${STROKE}" stroke-width="2"/>
        <path d="M26 39 a8 8 0 0 1 8 -8 h48 a8 8 0 0 1 8 8 v10 h-64 z" fill="#6B1D2A"/>
        <rect x="40" y="22" width="6" height="15" rx="3" fill="${STROKE}"/>
        <rect x="70" y="22" width="6" height="15" rx="3" fill="${STROKE}"/>
        <circle cx="42" cy="61" r="3" fill="${STROKE}" opacity=".35"/>
        <circle cx="58" cy="61" r="3" fill="${STROKE}" opacity=".35"/>
        <circle cx="74" cy="61" r="3" fill="${STROKE}" opacity=".35"/>
        <circle cx="42" cy="78" r="3" fill="${STROKE}" opacity=".35"/>
        <circle cx="59" cy="78" r="11" fill="#6B1D2A"/>
        <path d="M54 78 l4 4 7 -8" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M95 16 l2.4 5.2 5.6 .7 -4.2 3.9 1.1 5.6 -4.9 -2.8 -4.9 2.8 1.1 -5.6 -4.2 -3.9 5.6 -.7 z" fill="#C9A65C" stroke="${STROKE}" stroke-width="1.2" stroke-linejoin="round"/>
      </svg>`,
  };

  /* ============================================================
     DOM refs
     ============================================================ */
  const $ = (id) => document.getElementById(id);
  const grid = $('grid');
  const rankList = $('rankList');
  const emptyState = $('emptyState');
  const resultCount = $('resultCount');
  const searchInput = $('searchInput');
  const searchClear = $('searchClear');
  const sortSelect = $('sortSelect');
  const sortBox = $('sortBox');
  const editTitle = $('editTitle');
  const editNote = $('editNote');
  const platformChips = $('platformChips');
  const categoryChips = $('categoryChips');
  const priceChips = $('priceChips');
  const discountChips = $('discountChips');
  const allTimeToggle = $('allTimeToggle');
  const quickMenu = $('quickMenu');
  const filterToggle = $('filterToggle');
  const filterSummary = $('filterSummary');
  const controls = $('controls');
  const trendModal = $('trendModal');
  const trendBody = $('trendBody');
  const trendMedia = $('trendMedia');
  const trendArt = $('trendArt');
  const trendBadges = $('trendBadges');
  const trendClose = $('trendClose');
  const disclosureModal = $('disclosureModal');
  const noticeClose = $('noticeClose');
  const recentBtn = $('recentBtn');
  const recentThumb = $('recentThumb');
  const recentLabel = $('recentLabel');
  const recentCount = $('recentCount');
  const recentDrawer = $('recentDrawer');
  const recentList = $('recentList');
  const recentTitleCount = $('recentTitleCount');
  const recentClose = $('recentClose');
  const recentClear = $('recentClear');
  const savedBtn = $('savedBtn');
  const savedCount = $('savedCount');
  const savedDrawer = $('savedDrawer');
  const savedList = $('savedList');
  const savedTitleCount = $('savedTitleCount');
  const savedSub = $('savedSub');
  const savedClose = $('savedClose');
  const savedClear = $('savedClear');
  const searchSuggest = $('searchSuggest');
  const searchStatus = $('searchStatus');
  const showingBadge = $('showingBadge');
  const loadMore = $('loadMore');
  const loadMoreText = $('loadMoreText');
  const loadMoreBtn = $('loadMoreBtn');
  const emptyTitleEl = document.querySelector('.empty__title');
  const emptyDescEl = document.querySelector('.empty__desc');
  const tabbar = document.querySelector('.tabbar');
  const tabSavedCount = $('tabSavedCount');
  const recentQueriesEl = $('recentQueries');
  const recentQueryClear = $('recentQueryClear');
  const suggestedKeywordsEl = $('suggestedKeywords');
  const notifyModal = $('notifyModal');
  const notifyClose = $('notifyClose');
  const notifyChannels = $('notifyChannels');
  const notifyTitle = $('notifyTitle');
  const notifySub = $('notifySub');
  const homeGuide = $('homeGuide');
  const toast = $('toast');
  const toTop = $('toTop');

  function applySearchPlaceholder() {
    const narrow = window.matchMedia('(max-width: 768px)').matches;
    searchInput.placeholder = narrow ? '피킹샵에서 검색하세요! — 상품·브랜드·쇼핑몰' : CFG.brand.searchPlaceholder;
  }
  window.addEventListener('resize', applySearchPlaceholder);

  /* ============================================================
     Static fills
     ============================================================ */
  function fillStaticText() {
    const d = CFG.disclosures;
    $('topbarAffiliate').textContent = d.affiliate;
    $('footerAffiliate').textContent = d.affiliate;
    $('footerPrice').textContent = d.price;
    $('noticeAffiliate').textContent = d.affiliate;
    $('noticePrice').textContent = d.price;
    $('noticeRebate').textContent = d.noRebate;
    $('noticeSample').textContent = d.sample;
    $('noticeSampleSub').textContent = d.sampleSub;
    const footerStrong = document.querySelector('.footer__notice--strong');
    if (footerStrong) footerStrong.textContent = d.noRebate;

    applySearchPlaceholder();
    $('sampleNote').textContent = CFG.brand.sampleNote;

    // 검색 도우미 · 알림 모달 문구
    $('recentQueryTitle').textContent = CFG.search.recentTitle;
    $('suggestedTitle').textContent = CFG.search.suggestedTitle;
    recentQueryClear.textContent = CFG.search.clearAllLabel;
    savedSub.textContent = CFG.saved.sub;
    notifyTitle.textContent = CFG.notify.title;
    notifySub.textContent = CFG.notify.sub;
    const stripText = document.querySelector('.notify-strip__text');
    if (stripText) stripText.innerHTML = `${esc(CFG.notify.stripText)} <b>${esc(CFG.notify.stripFree)}</b>`;
    const stripGo = document.querySelector('.notify-strip__go');
    if (stripGo) stripGo.textContent = `${CFG.notify.stripAction} →`;
    const notifyOpen = $('notifyOpen');
    if (notifyOpen) notifyOpen.hidden = !CFG.notify.enabled;
  }

  function buildChips(el, options, key) {
    el.innerHTML = options
      .map(
        (o) =>
          `<button type="button" class="chip" data-chip="${key}" data-value="${esc(o.id)}" aria-pressed="false">${esc(o.label)}</button>`
      )
      .join('');
  }

  function buildSortOptions() {
    sortSelect.innerHTML = CFG.sortOptions
      .map((o) => `<option value="${esc(o.id)}">${esc(o.label)}</option>`)
      .join('');
    sortSelect.value = state.sort;
  }

  function buildFooterLists() {
    $('footerPlatforms').innerHTML = CFG.platforms
      .filter((p) => p.id !== 'all')
      .map((p) => `<li><button type="button" data-footer-platform="${esc(p.id)}">${esc(p.label)}</button></li>`)
      .join('');
    $('footerCategories').innerHTML = CFG.categories
      .filter((c) => c.id !== 'all')
      .map((c) => `<li><button type="button" data-footer-category="${esc(c.id)}">${esc(c.label)}</button></li>`)
      .join('');
  }

  function buildQuickMenu() {
    const maxPct = (q) => {
      const key = q.type === 'platform' ? 'platform' : 'category';
      const xs = items.filter((it) => it[key] === q.value);
      return xs.length ? Math.max(...xs.map((it) => it.discountPct)) : 0;
    };
    quickMenu.innerHTML = CFG.quickMenu
      .map((q) => {
        const pct = maxPct(q);
        const badge = pct >= 10 ? `최대 ${pct}%` : q.type === 'platform' ? '추천' : '특가';
        return `
        <button type="button" class="quick" data-quick="${esc(q.id)}" aria-pressed="false">
          <span class="quick__tile" style="background:${esc(q.color)}1A;color:${esc(q.color)}">
            <span class="quick__emoji" aria-hidden="true">${q.emoji}</span>
          </span>
          <span class="quick__label">${esc(q.label)}</span>
          <span class="quick__badge" style="background:${esc(q.color)}">${esc(badge)}</span>
        </button>`;
      })
      .join('');
  }

  /* ============================================================
     히어로 캐러셀 — 1~5위 인기 상품 (이 브라우저 클릭 수 기반 · localStorage)
     · 아직 클릭한 상품이 5개 미만이면 할인율(인기) 상위 상품으로 빈 자리를 채우고
       라벨을 정직하게 구분한다: '오늘의 인기 특가 TOP 5' / '클릭 기반 실시간 인기 TOP 5'
     · 공용 서버(KV) 집계 전까지는 이 브라우저의 실제 클릭 수만 사용한다 (허위 숫자 표시 없음)
     ============================================================ */
  const HERO = CFG.hero || {};
  const CLICK_KEY = HERO.clickStorageKey || 'picking_shop_click_counts_v1';
  const heroCarousel = $('heroCarousel');
  const heroTrack = $('heroTrack');
  const heroDots = $('heroDots');
  const HERO_GRADIENTS = [
    'linear-gradient(115deg, #4A0E1A 0%, #C2185B 48%, #FF7043 100%)',
    'linear-gradient(115deg, #0B3D91 0%, #0064FF 55%, #00B8D4 100%)',
    'linear-gradient(115deg, #7A2E0E 0%, #E64A19 52%, #FFB300 100%)',
    'linear-gradient(115deg, #1B5E20 0%, #00897B 55%, #7CB342 100%)',
    'linear-gradient(115deg, #4A148C 0%, #8E24AA 52%, #EC407A 100%)',
  ];
  let heroList = [];
  let heroMode = 'fallback';
  let heroIndex = 0;
  let heroTimer = null;
  let heroPaused = false;
  let heroSig = '';

  function loadClicks() {
    try {
      const raw = localStorage.getItem(CLICK_KEY);
      const obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) {
      return {};
    }
  }
  function saveClicks(c) {
    try {
      localStorage.setItem(CLICK_KEY, JSON.stringify(c));
    } catch (e) {}
  }
  function recordAffiliateClick(id) {
    if (!byId.has(id)) return;
    const c = loadClicks();
    c[id] = (Number(c[id]) || 0) + 1;
    saveClicks(c);
    buildHeroCarousel(true);
  }

  function computeHeroList() {
    const clicks = loadClicks();
    const clicked = Object.keys(clicks)
      .filter((id) => byId.has(id) && Number(clicks[id]) > 0)
      .sort((a, b) => Number(clicks[b]) - Number(clicks[a]) || byId.get(a).order - byId.get(b).order);
    const topN = HERO.topN || 5;
    const mode = clicked.length >= topN ? 'click' : 'fallback';
    const picked = [];
    clicked.forEach((id) => {
      if (picked.length < topN) picked.push(byId.get(id));
    });
    // 빈 자리 채움 = 할인율 상위(인기) — 단 추천순과 같은 몰 우선순위를 먼저 적용해 롯데온·쿠팡은 뒤로
    const ranked = [...items].sort(
      (a, b) => recommendRank(a) - recommendRank(b) || b.discountPct - a.discountPct || b.saveAmount - a.saveAmount || a.order - b.order
    );
    for (const it of ranked) {
      if (picked.length >= topN) break;
      if (!picked.includes(it)) picked.push(it);
    }
    return { mode, list: picked, clicks };
  }

  function shortName(name) {
    return name.length > 24 ? name.slice(0, 24).trim() + '…' : name;
  }

  function heroSlideHtml(it, rank, mode, clicks) {
    const n = Number(clicks[it.id]) || 0;
    const countChip = mode === 'click' && n > 0 ? `<span class="hero-slide__cnt">이 브라우저 클릭 ${n}회</span>` : '';
    const label = mode === 'click' ? HERO.labelClick || '클릭 기반 실시간 인기 TOP 5' : HERO.labelFallback || '오늘의 인기 특가 TOP 5';
    return `
      <article class="hero-slide" data-hero-id="${esc(it.id)}" style="background:${HERO_GRADIENTS[(rank - 1) % HERO_GRADIENTS.length]}" aria-hidden="${rank === 1 ? 'false' : 'true'}">
        <span class="hero-slide__rank" aria-label="${rank}위"><b>${rank}</b><i>위</i></span>
        <span class="hero-slide__thumb">
          <img src="${esc(it.image)}" alt="${esc(it.name)}" loading="${rank === 1 ? 'eager' : 'lazy'}" referrerpolicy="no-referrer" onerror="this.classList.add('is-failed')">
        </span>
        <span class="hero-slide__copy">
          <span class="hero__kicker">${esc(label)}</span>
          <span class="hero-slide__meta">${esc(it.platformLabel)} · ${esc(it.categoryLabel)}</span>
          <strong class="hero-slide__name">${esc(shortName(it.name))}</strong>
          <span class="hero-slide__price">
            <b class="hero-slide__pct">${it.discountPct}%</b>
            <span class="hero-slide__sale">${fmt(it.salePrice)}<small>원</small></span>
            <s class="hero-slide__was">${fmt(it.originalPrice)}원</s>
          </span>
          <span class="hero-slide__ctarow">
            <button type="button" class="hero__cta" data-affiliate="${esc(it.id)}">상품 보러 가기 →</button>
            ${countChip}
          </span>
        </span>
      </article>`;
  }

  function buildHeroCarousel(keepIndex) {
    if (!heroTrack) return;
    const { mode, list, clicks } = computeHeroList();
    if (!list.length) return;
    const sig = mode + '|' + list.map((x) => x.id + ':' + (Number(clicks[x.id]) || 0)).join(',');
    const changed = sig !== heroSig;
    if (!changed && keepIndex) return;
    heroList = list;
    heroMode = mode;
    heroSig = sig;
    if (!keepIndex) heroIndex = 0;
    heroIndex = Math.max(0, Math.min(typeof heroIndex === 'number' ? heroIndex : 0, list.length - 1));
    heroTrack.innerHTML = list.map((it, i) => heroSlideHtml(it, i + 1, mode, clicks)).join('');
    if (heroDots) {
      heroDots.innerHTML = list
        .map((it, i) => `<button type="button" class="hero__dot${i === heroIndex ? ' is-active' : ''}" data-hero-dot="${i}" role="tab" aria-selected="${i === heroIndex}" aria-label="${i + 1}위 ${esc(shortName(it.name))}">${i + 1}</button>`)
        .join('');
    }
    applyHeroIndex();
  }

  function applyHeroIndex() {
    if (!heroTrack) return;
    heroTrack.style.transform = `translateX(-${heroIndex * 100}%)`;
    heroTrack.querySelectorAll('.hero-slide').forEach((el, i) => el.setAttribute('aria-hidden', String(i !== heroIndex)));
    if (heroDots) {
      heroDots.querySelectorAll('.hero__dot').forEach((d, i) => {
        d.classList.toggle('is-active', i === heroIndex);
        d.setAttribute('aria-selected', String(i === heroIndex));
      });
    }
  }
  function heroGo(delta) {
    if (!heroList.length) return;
    heroIndex = (heroIndex + delta + heroList.length) % heroList.length;
    applyHeroIndex();
    restartHeroTimer();
  }
  function heroGoTo(i) {
    if (!heroList.length) return;
    heroIndex = ((i % heroList.length) + heroList.length) % heroList.length;
    applyHeroIndex();
    restartHeroTimer();
  }
  function restartHeroTimer() {
    if (heroTimer) clearInterval(heroTimer);
    heroTimer = setInterval(() => {
      if (heroPaused || document.hidden || !heroList.length) return;
      heroIndex = (heroIndex + 1) % heroList.length;
      applyHeroIndex();
    }, HERO.autoplayMs || 3800);
  }
  function initHeroEvents() {
    if (!heroCarousel) return;
    heroCarousel.addEventListener('mouseenter', () => { heroPaused = true; });
    heroCarousel.addEventListener('mouseleave', () => { heroPaused = false; });
    heroCarousel.addEventListener('focusin', () => { heroPaused = true; });
    heroCarousel.addEventListener('focusout', () => { heroPaused = false; });
    let sx = 0, sy = 0, tracking = false;
    heroCarousel.addEventListener('touchstart', (e) => {
      heroPaused = true;
      const t = e.touches[0]; sx = t.clientX; sy = t.clientY; tracking = true;
    }, { passive: true });
    heroCarousel.addEventListener('touchend', (e) => {
      setTimeout(() => { heroPaused = false; }, 1600);
      if (!tracking) return;
      tracking = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) heroGo(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  /* ============================================================
     가운데 띠 배너 — 3종 로테이션 (1만원 이하 · 토스쇼핑 · 쿠팡)
     ============================================================ */
  const stripRotator = $('stripRotator');
  const stripTrack = $('stripTrack');
  const stripDots = $('stripDots');
  let stripIndex = 0;
  let stripTimer = null;
  let stripPaused = false;
  let stripSlides = [];

  function buildStripSlides() {
    if (!stripTrack) return;
    const byDiscount = [...items].sort((a, b) => b.discountPct - a.discountPct || b.saveAmount - a.saveAmount || a.order - b.order);
    const under = byDiscount.filter((it) => it.salePrice <= 10000);
    const underHalf = under.filter((it) => it.discountPct >= 50);
    const underPick = (underHalf.length >= 3 ? underHalf : under).slice(0, 4);
    const tossPick = byDiscount.filter((it) => it.platform === 'toss').slice(0, 4);
    const coupangPick = byDiscount.filter((it) => it.platform === 'coupang').slice(0, 4);
    stripSlides = [
      { id: 'under10k', kicker: '가성비 모음', title: '1만 원 이하 · 반값 꿀템 모음 →', sub: '1만 원 이하 할인율 상위 상품만 모았어요', thumbs: underPick, action: { price: 'under10k', sort: 'discount' } },
      { id: 'toss', kicker: '토스쇼핑 초특가', title: '토스쇼핑 초특가전 →', sub: '토스쇼핑 할인율 상위 특가 모음', thumbs: tossPick, action: { platform: 'toss', sort: 'recommend' } },
      { id: 'coupang', kicker: '쿠팡 특가', title: '쿠팡 특가 모음 →', sub: '쿠팡 파트너스 특가 상품 모음', thumbs: coupangPick, action: { platform: 'coupang', sort: 'recommend' } },
    ];
    stripTrack.innerHTML = stripSlides
      .map((s, i) => {
        const img = (it) => `<img class="strip__img" src="${esc(it.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.classList.add('is-failed')">`;
        return `
        <button type="button" class="strip__inner strip__slide" data-strip-slide="${i}" aria-label="${esc(s.title.replace(' →', ''))}">
          <span class="strip__thumbs" aria-hidden="true">${s.thumbs.slice(0, 2).map(img).join('')}</span>
          <span class="strip__copy">
            <span class="strip__kicker">${esc(s.kicker)}</span>
            <strong class="strip__title">${esc(s.title)}</strong>
            <span class="strip__sub">${esc(s.sub)}</span>
          </span>
          <span class="strip__thumbs" aria-hidden="true">${s.thumbs.slice(2, 4).map(img).join('')}</span>
        </button>`;
      })
      .join('');
    if (stripDots) {
      stripDots.innerHTML = stripSlides
        .map((s, i) => `<button type="button" class="strip__dot${i === 0 ? ' is-active' : ''}" data-strip-dot="${i}" role="tab" aria-selected="${i === 0}" aria-label="${esc(s.kicker)} 슬라이드"></button>`)
        .join('');
    }
    applyStripIndex();
  }
  function applyStripIndex() {
    if (!stripTrack) return;
    stripTrack.style.transform = `translateX(-${stripIndex * 100}%)`;
    if (stripDots) {
      stripDots.querySelectorAll('.strip__dot').forEach((d, i) => {
        d.classList.toggle('is-active', i === stripIndex);
        d.setAttribute('aria-selected', String(i === stripIndex));
      });
    }
  }
  function restartStripTimer() {
    if (stripTimer) clearInterval(stripTimer);
    stripTimer = setInterval(() => {
      if (stripPaused || document.hidden || !stripSlides.length) return;
      stripIndex = (stripIndex + 1) % stripSlides.length;
      applyStripIndex();
    }, (CFG.strip && CFG.strip.autoplayMs) || 3800);
  }
  function initStripEvents() {
    if (!stripRotator) return;
    stripRotator.addEventListener('mouseenter', () => { stripPaused = true; });
    stripRotator.addEventListener('mouseleave', () => { stripPaused = false; });
    let sx = 0, tracking = false;
    stripRotator.addEventListener('touchstart', (e) => {
      stripPaused = true;
      sx = e.touches[0].clientX; tracking = true;
    }, { passive: true });
    stripRotator.addEventListener('touchend', (e) => {
      setTimeout(() => { stripPaused = false; }, 1600);
      if (!tracking) return;
      tracking = false;
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 40) {
        stripIndex = (stripIndex + (dx < 0 ? 1 : -1) + stripSlides.length) % stripSlides.length;
        applyStripIndex();
        restartStripTimer();
      }
    }, { passive: true });
  }
  function applyStripAction(i) {
    const s = stripSlides[i];
    if (!s) return;
    state.platform = 'all';
    state.category = 'all';
    state.price = 'all';
    state.discount = 'all';
    state.allTimeLow = false;
    state.todayNew = false;
    state.query = '';
    searchInput.value = '';
    state.view = 'top100';
    state.limit = PAGE_SIZE;
    if (s.action.platform) state.platform = s.action.platform;
    if (s.action.price) state.price = s.action.price;
    state.sort = s.action.sort || 'recommend';
    searchPrevView = null;
    applyAll();
    setActiveTab('home');
    scrollToEdit(true);
  }

  /* ============================================================
     Filtering / sorting
     ============================================================ */
  /* 추천순 몰 우선순위 (2027-01-01 v19)
     · 0 토스쇼핑 → 1 자동 가격·품절 확인이 되는 몰(G마켓·오늘의집·뉴퍼마켓·하이마트)
     · 2 쿠팡 · 3 롯데온 — 가격·품절 자동 확인이 안 되는 몰은 묶음째 목록 하단으로 내린다.
       (쿠팡이 롯데온보다 먼저, 각 묶음 안은 기존처럼 할인율→할인액→수집순서 순서 유지) */
  const UNVERIFIED_MALL_RANK = { coupang: 2, lotteon: 3 };
  const recommendRank = (it) => (it.platform === 'toss' ? 0 : UNVERIFIED_MALL_RANK[it.platform] || 1);
  const SORTERS = {
    recommend: (a, b) => {
      return recommendRank(a) - recommendRank(b) || b.discountPct - a.discountPct || b.saveAmount - a.saveAmount || a.order - b.order;
    },
    discount: (a, b) =>
      b.discountPct - a.discountPct ||
      b.saveAmount - a.saveAmount ||
      b.collectedAt.localeCompare(a.collectedAt),
    priceAsc: (a, b) => a.salePrice - b.salePrice || b.discountPct - a.discountPct,
    saveDesc: (a, b) => b.saveAmount - a.saveAmount || b.discountPct - a.discountPct,
    newest: (a, b) => b.collectedAt.localeCompare(a.collectedAt),
  };

  function isDefaultFilter() {
    return (
      state.platform === 'all' &&
      state.category === 'all' &&
      state.price === 'all' &&
      state.discount === 'all' &&
      !state.allTimeLow &&
      !state.todayNew &&
      state.query.trim() === ''
    );
  }

  function filteredItems() {
    const q = state.query.trim().toLowerCase();
    const minPct = (rangeMap.get(state.discount) || { min: 0 }).min;
    const priceRange = priceRangeMap.get(state.price) || { min: 0, max: null };
    const isTop = state.view === 'top100';
    const isRank = state.view === 'rank100';
    const base = isRank ? top100Ranked : items;
    const list = base.filter((it) => {
      if (isTop && !it.verifiedToday) return false;
      if (state.platform !== 'all' && it.platform !== state.platform) return false;
      if (state.category !== 'all' && it.category !== state.category) return false;
      if (it.salePrice < priceRange.min) return false;
      if (priceRange.max != null && it.salePrice > priceRange.max) return false;
      if (it.discountPct < minPct) return false;
      if (state.allTimeLow && !it.verifiedToday) return false;
      if (state.todayNew && !it.isToday) return false;
      if (q) {
        const hay = `${it.brand} ${it.name} ${it.spec} ${it.platformLabel} ${it.categoryLabel} ${it.note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (isRank && state.sort === 'recommend') {
      // TOP 100 기본 정렬 = 인기·판매순위 1~100위 순서 그대로
      list.sort((a, b) => top100Index.get(a.id) - top100Index.get(b.id));
    } else {
      list.sort(SORTERS[state.sort] || SORTERS.discount);
    }
    return list;
  }

  /* ============================================================
     Card / ranking row markup
     ============================================================ */
  function actButtons(it) {
    return `
      <button type="button" class="act-btn" data-trend="${esc(it.id)}" aria-label="${esc(it.name)} 가격추이 보기">
        ${ICON.spark}<span>가격추이</span>
      </button>
      <button type="button" class="act-btn" data-share="${esc(it.id)}" aria-label="${esc(it.name)} 공유하기">
        ${ICON.share}<span>공유</span>
      </button>`;
  }

  function heartBtnHtml(it) {
    const saved = isSaved(it.id);
    return `<button type="button" class="heart-btn" data-save="${esc(it.id)}" aria-pressed="${saved}"
      aria-label="${esc(it.brand)} ${esc(it.name)} 찜하기">${ICON.heart}</button>`;
  }

  function cardHtml(it, idx, rankNo) {
    return `
      <article class="card" data-item="${esc(it.id)}">
        <div class="card__thumb">
          <button type="button" class="card__media tone--${esc(it.tone)}${it.image ? ' has-photo' : ''}" data-affiliate="${esc(it.id)}"
            aria-label="${esc(it.brand)} ${esc(it.name)} — ${esc(it.platformLabel)} 제휴 링크로 바로 이동">
            <span class="card__badges">
              ${rankNo ? `<span class="rank-badge">${pad2(rankNo)}</span>` : ''}
              <span class="badge badge--discount">-${it.discountPct}%</span>
              ${it.verifiedToday ? '<span class="badge badge--low">오늘 확인</span>' : ''}
            </span>
            <span class="card__art">${artSvg(it)}</span>
            ${photoHtml(it, 'card__photo')}
            <span class="card__go" aria-hidden="true">상품 보러 가기 →</span>
          </button>
          ${heartBtnHtml(it)}
        </div>
        <div class="card__body">
          <div class="card__meta">
            <span class="platform-tag">${esc(it.platformLabel)}</span>
            <span class="card__cat">${esc(it.categoryLabel)}</span>
            ${it.isToday ? '<span class="card__today">오늘 등록</span>' : ''}
          </div>
          <p class="card__brand">${esc(it.brand)}</p>
          <button type="button" class="card__name" data-affiliate="${esc(it.id)}"
            aria-label="${esc(it.brand)} ${esc(it.name)} — ${esc(it.platformLabel)} 제휴 링크로 바로 이동">${esc(it.name)}</button>
          <div class="card__price">
            <span class="price-now">${fmt(it.salePrice)}<small>원</small></span>
            <span class="price-was">${fmt(it.originalPrice)}원</span>
            <span class="card__save">${fmt(it.saveAmount)}원 할인</span>
            ${it.priceLabel ? `<span class="price-guide">${esc(it.priceLabel)}</span>` : ''}
          </div>
          <div class="card__actions">${actButtons(it)}</div>
        </div>
      </article>`;
  }

  function rankRowHtml(it, idx, total, rankNo) {
    return `
      <article class="rank-row${rankNo ? '' : ' rank-row--norank'}" data-item="${esc(it.id)}">
        ${
          rankNo
            ? `<div class="rank-row__rank">
                <span class="rank-row__no">${pad2(rankNo)}</span>
                <span class="rank-row__of">/ ${pad2(total)}</span>
              </div>`
            : ''
        }
        <div class="rank-row__thumb">
          <button type="button" class="rank-row__media tone--${esc(it.tone)}${it.image ? ' has-photo' : ''}" data-affiliate="${esc(it.id)}"
            aria-label="${esc(it.brand)} ${esc(it.name)} — ${esc(it.platformLabel)} 제휴 링크로 바로 이동">
            <span class="rank-row__art">${artSvg(it)}</span>
            ${photoHtml(it, 'rank-row__photo')}
            <span class="badge badge--discount rank-row__badge">-${it.discountPct}%</span>
          </button>
          ${heartBtnHtml(it)}
        </div>
        <div class="rank-row__info">
          <div class="rank-row__meta">
            <span class="platform-tag">${esc(it.platformLabel)}</span>
            <span class="card__cat">${esc(it.categoryLabel)}</span>
            ${it.verifiedToday ? '<span class="badge badge--low">오늘 확인</span>' : ''}
            ${it.isToday ? '<span class="card__today">오늘 등록</span>' : ''}
          </div>
          <p class="rank-row__brand">${esc(it.brand)}</p>
          <button type="button" class="rank-row__name" data-affiliate="${esc(it.id)}">${esc(it.name)}</button>
          <p class="rank-row__note">${esc(it.note || '')}</p>
        </div>
        <div class="rank-row__price">
          <div class="rank-row__priceline">
            <span class="rank-row__now">${fmt(it.salePrice)}<small>원</small></span>
            <span class="price-was">${fmt(it.originalPrice)}원</span>
          </div>
          <span class="card__save">${fmt(it.saveAmount)}원 할인</span>
          ${it.priceLabel ? `<span class="price-guide">${esc(it.priceLabel)}</span>` : ''}
          <div class="rank-row__actions">${actButtons(it)}</div>
        </div>
      </article>`;
  }

  function sortLabel() {
    if (state.view === 'rank100' && state.sort === 'recommend') return '인기·판매순위';
    return (CFG.sortOptions.find((o) => o.id === state.sort) || CFG.sortOptions[0]).label;
  }

  // 카드·리스트형에 붙는 순위 배지 번호 (TOP 100 = 인기 순위 고정 · 홈 = 현재 목록 순번)
  function rankNoFor(it, idx) {
    if (state.view === 'rank100') return top100Index.has(it.id) ? top100Index.get(it.id) + 1 : idx + 1;
    if (state.view === 'top100') return idx + 1;
    return null;
  }

  function renderList() {
    const full = filteredItems();
    const hasQuery = state.query.trim() !== '';
    const isTop = state.view === 'top100';
    const isRank = state.view === 'rank100';
    const isGrid = state.mode === 'grid';
    const list = full.slice(0, state.limit);

    if (isGrid) {
      rankList.hidden = true;
      rankList.innerHTML = '';
      grid.hidden = full.length === 0;
      grid.innerHTML = list.map((it, idx) => cardHtml(it, idx, rankNoFor(it, idx))).join('');
    } else {
      grid.hidden = true;
      grid.innerHTML = '';
      rankList.hidden = full.length === 0;
      rankList.innerHTML = list
        .map((it, idx) => rankRowHtml(it, idx, isRank ? top100Ranked.length : full.length, rankNoFor(it, idx)))
        .join('');
    }
    emptyState.hidden = full.length !== 0;
    if (emptyTitleEl) emptyTitleEl.textContent = hasQuery ? '검색 결과가 없어요' : '조건에 맞는 상품이 없습니다';
    if (emptyDescEl)
      emptyDescEl.textContent = hasQuery
        ? '다른 검색어로 다시 찾아보시거나, 검색어를 지우고 전체 상품을 확인해 보세요.'
        : '검색어나 필터를 바꿔 보시거나, 필터를 초기화해 주세요.';

    // 검색 결과 안내 (검색창 아래) + 결과 개수
    if (searchStatus) {
      const qLabel = state.query.trim();
      searchStatus.hidden = !hasQuery;
      if (hasQuery) {
        searchStatus.textContent = full.length
          ? `‘${qLabel}’ 검색 결과 ${full.length}개`
          : `‘${qLabel}’ 검색 결과가 없어요`;
      }
    }
    if (isDefaultFilter()) {
      resultCount.innerHTML = isRank
        ? `인기 순위 <b>${top100Ranked.length}</b>개 상품 · ${esc(sortLabel())}`
        : isTop
        ? `오늘 확인 <b>${atlTotal}</b>개 상품 · ${esc(sortLabel())}`
        : `전체 <b>${items.length}</b>개 상품 · ${esc(sortLabel())}`;
    } else if (hasQuery) {
      resultCount.innerHTML = `‘${esc(state.query.trim())}’ 검색 결과 <b>${full.length}</b>개 <span class="result-total">/ 전체 ${items.length}개</span>`;
    } else {
      resultCount.innerHTML = `조건에 맞는 <b>${full.length}</b>개 상품 <span class="result-total">/ ${
        isRank ? `인기 TOP ${top100Ranked.length} 중` : isTop ? `오늘 확인 ${atlTotal}개 중` : `전체 ${items.length}개`
      }</span>`;
    }
    // 노출 배지 + 무한 스크롤 상태 표시
    updateLoadMore(full.length, list.length);
  }

  /* ============================================================
     무한 스크롤 (IntersectionObserver · 24개씩 자동 이어 붙임)
     ============================================================ */
  const LOAD_DELAY = 120; // '불러오는 중...' 상태를 잠깐 보여 주고 이어 붙임
  let loadObserver = null;
  let loadTimer = null;
  let loadBusy = false;

  function updateLoadMore(total, shown) {
    const remain = total - shown;
    if (showingBadge) {
      showingBadge.hidden = total === 0;
      showingBadge.textContent = `${fmt(shown)}개 표시 중`;
    }
    if (!loadMore) return;
    loadMore.hidden = total === 0;
    loadMore.classList.toggle('is-done', remain <= 0);
    if (loadMoreText) {
      loadMoreText.textContent = remain > 0 ? '불러오는 중...' : `조건에 맞는 ${fmt(total)}개 상품을 모두 봤어요!`;
    }
    if (loadMoreBtn) loadMoreBtn.hidden = remain <= 0 || 'IntersectionObserver' in window;
  }

  function loadNextPage() {
    if (loadBusy) return;
    const total = filteredItems().length;
    if (state.limit >= total) return;
    loadBusy = true;
    if (loadMore) loadMore.classList.remove('is-done');
    if (loadMoreText) loadMoreText.textContent = '불러오는 중...';
    loadTimer = window.setTimeout(() => {
      loadTimer = null;
      loadBusy = false;
      state.limit += PAGE_SIZE;
      renderList();
    }, LOAD_DELAY);
  }

  function resetInfiniteScroll() {
    if (loadTimer) {
      window.clearTimeout(loadTimer);
      loadTimer = null;
    }
    loadBusy = false;
    if (loadObserver && loadMore) {
      loadObserver.disconnect();
      loadObserver.observe(loadMore);
    }
  }

  function initInfiniteScroll() {
    if (!loadMore) return;
    if (!('IntersectionObserver' in window)) {
      if (loadMoreBtn) loadMoreBtn.hidden = false;
      return;
    }
    loadObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadNextPage();
      },
      { root: null, rootMargin: '0px 0px 400px 0px', threshold: 0 }
    );
    loadObserver.observe(loadMore);
  }

  function renderViewLabels() {
    const isTop = state.view === 'top100';
    const isRank = state.view === 'rank100';
    editTitle.textContent = isRank ? '인기 순위 TOP 100' : isTop ? CFG.brand.top100Title : CFG.brand.editTitle;
    if (isRank) {
      editNote.textContent = `할인율 + 판매·인기 랭킹 기준 인기 순위 1~${top100Ranked.length}위 · ${sortLabel()} 정렬`;
    } else if (isTop) {
      editNote.textContent = `${CFG.brand.top100Note} · ${sortLabel()} 정렬`;
    } else if (state.category !== 'all') {
      editNote.textContent = `${categoryMap.get(state.category)} 카테고리 · ${sortLabel()} 정렬`;
    } else if (state.todayNew) {
      editNote.textContent = `오늘 새로 등록된 상품 · ${sortLabel()} 정렬`;
    } else if (state.allTimeLow) {
      editNote.textContent = `${CFG.brand.top100Note} · ${sortLabel()} 정렬`;
    } else {
      editNote.textContent = CFG.brand.editNote;
    }
    // TOP 100·홈에서는 '역대가만 보기' 토글이 중복이므로 숨긴다
    allTimeToggle.hidden = isTop || isRank;
    // 정렬 셀렉트의 'recommend' 라벨을 뷰에 맞게
    const recOpt = sortSelect.querySelector('option[value="recommend"]');
    if (recOpt) recOpt.textContent = isRank ? '인기·판매순위' : CFG.sortOptions[0].label;

    // 모바일 필터 요약
    const parts = [];
    parts.push(state.platform === 'all' ? '전체 플랫폼' : platformMap.get(state.platform));
    parts.push(state.category === 'all' ? '전체 카테고리' : categoryMap.get(state.category));
    if (state.price !== 'all') parts.push(priceRangeMap.get(state.price).label);
    if (state.discount !== 'all') parts.push(`${rangeMap.get(state.discount).label}`);
    if (state.allTimeLow && !isTop) parts.push('오늘 확인만');
    if (state.todayNew) parts.push('오늘 등록');
    filterSummary.textContent = parts.join(' · ');
    const dirty =
      state.platform !== 'all' ||
      state.category !== 'all' ||
      state.price !== 'all' ||
      state.discount !== 'all' ||
      state.allTimeLow ||
      state.todayNew;
    filterToggle.classList.toggle('is-active', dirty);
  }

  function quickActive(id) {
    const q = (CFG.quickMenu || []).find((x) => x.id === id);
    if (!q) return false;
    if (q.type === 'platform') return state.platform === q.value && state.category === 'all';
    return state.category === q.value && state.platform === 'all';
  }

  function syncControls() {
    document.querySelectorAll('.chip[data-chip="platform"]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.value === state.platform));
    });
    document.querySelectorAll('.chip[data-chip="category"]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.value === state.category));
    });
    document.querySelectorAll('.chip[data-chip="price"]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.value === state.price));
    });
    document.querySelectorAll('.chip[data-chip="discount"]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.value === state.discount));
    });
    document.querySelectorAll('.viewtoggle__btn').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.viewmode === state.mode));
    });
    document.querySelectorAll('[data-view-link]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.viewLink === state.view));
    });
    document.querySelectorAll('.quick').forEach((b) => {
      b.setAttribute('aria-pressed', String(quickActive(b.dataset.quick)));
    });
    allTimeToggle.setAttribute('aria-pressed', String(state.allTimeLow));
    sortSelect.value = state.sort;
    searchClear.hidden = state.query.length === 0;
    renderViewLabels();
  }

  function applyAll() {
    syncControls();
    resetInfiniteScroll();
    renderList();
  }

  function resetFilters() {
    state.platform = 'all';
    state.category = 'all';
    state.price = 'all';
    state.discount = 'all';
    state.allTimeLow = false;
    state.todayNew = false;
    state.sort = 'recommend';
    state.query = '';
    state.limit = PAGE_SIZE;
    searchInput.value = '';
    searchPrevView = null;
    applyAll();
  }

  function applyQuick(id) {
    const q = (CFG.quickMenu || []).find((x) => x.id === id);
    if (!q) return;
    const base = {
      platform: 'all',
      category: 'all',
      price: 'all',
      discount: 'all',
      allTimeLow: false,
      todayNew: false,
      sort: 'recommend',
      query: '',
      limit: PAGE_SIZE,
      view: 'top100',
    };
    const wasOn = q.type === 'platform' ? state.platform === q.value && state.category === 'all' : state.category === q.value && state.platform === 'all';
    Object.assign(state, base);
    searchInput.value = '';
    searchPrevView = null;
    if (q.type === 'platform') state.platform = wasOn ? 'all' : q.value;
    else state.category = wasOn ? 'all' : q.value;
    // 모바일 필터 패널은 닫아 결과가 바로 보이게
    controls.classList.remove('is-open');
    filterToggle.setAttribute('aria-expanded', 'false');
    applyAll();
    setActiveTab('home');
    scrollToEdit(true);
  }

  /* ============================================================
     최근 본 상품 (localStorage · 최대 10개 · 중복 제거 · 최신순)
     ============================================================ */
  const RECENT_KEY = CFG.recent.storageKey;
  const RECENT_MAX = CFG.recent.max;

  function readRecent() {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return arr.filter((id) => byId.has(id)).slice(0, RECENT_MAX);
    } catch (e) {
      return [];
    }
  }
  function saveRecent() {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds));
    } catch (e) {}
  }
  let recentIds = readRecent();

  function recordRecent(id) {
    if (!byId.has(id)) return;
    recentIds = [id, ...recentIds.filter((x) => x !== id)].slice(0, RECENT_MAX);
    saveRecent();
    renderRecentButton();
    if (!recentDrawer.hidden) renderRecentList();
  }

  function renderRecentButton() {
    const n = recentIds.length;
    recentBtn.setAttribute('aria-label', n ? `최근 본 상품 (${n}개)` : '최근 본 상품');
    if (n === 0) {
      recentBtn.classList.remove('has-items');
      recentThumb.className = 'recent-box__thumb recent-box__thumb--empty';
      recentThumb.innerHTML = ICON.history;
      recentLabel.textContent = CFG.recent.compactLabel;
      recentCount.hidden = true;
      recentCount.textContent = '0';
    } else {
      const latest = byId.get(recentIds[0]);
      recentBtn.classList.add('has-items');
      recentThumb.className = `recent-box__thumb tone--${latest.tone}${latest.image ? ' has-photo' : ''}`;
      recentThumb.innerHTML = latest.image
        ? photoHtml(latest, 'recent-box__photo') + `<span class="recent-box__mini is-fallback">${artSvg(latest)}</span>`
        : `<span class="recent-box__mini">${artSvg(latest)}</span>`;
      recentLabel.textContent = CFG.recent.compactLabel;
      recentCount.hidden = false;
      recentCount.textContent = String(n);
    }
  }

  function renderRecentList() {
    const n = recentIds.length;
    recentTitleCount.textContent = n ? `(${n})` : '';
    recentClear.disabled = n === 0;
    if (n === 0) {
      recentList.innerHTML = `
        <div class="recent-empty">
          <span class="recent-empty__icon">${ICON.history}</span>
          <p class="recent-empty__title">${esc(CFG.recent.emptyTitle)}</p>
          <p class="recent-empty__desc">${esc(CFG.recent.emptyDesc)}</p>
        </div>`;
      return;
    }
    recentList.innerHTML = recentIds
      .map((id) => {
        const it = byId.get(id);
        if (!it) return '';
        return `
        <button type="button" class="recent-item" data-affiliate="${esc(it.id)}"
          aria-label="${esc(it.brand)} ${esc(it.name)} — ${esc(it.platformLabel)} 제휴 링크로 바로 이동">
          <span class="recent-item__thumb tone--${esc(it.tone)}${it.image ? ' has-photo' : ''}"><span class="recent-item__art">${artSvg(it)}</span>${photoHtml(it, 'recent-item__photo')}</span>
          <span class="recent-item__info">
            <span class="recent-item__meta">
              <span class="platform-tag">${esc(it.platformLabel)}</span>
              <span class="recent-item__cat">${esc(it.categoryLabel)}</span>
            </span>
            <span class="recent-item__brand">${esc(it.brand)}</span>
            <span class="recent-item__name">${esc(it.name)}</span>
            <span class="recent-item__price">
              <b>${fmt(it.salePrice)}원</b>
              <span class="recent-item__disc">-${it.discountPct}%</span>
              <span class="price-was">${fmt(it.originalPrice)}원</span>
            </span>
            <span class="recent-item__go">바로가기 →</span>
          </span>
        </button>`;
      })
      .join('');
  }

  function openRecent() {
    renderRecentList();
    lastFocused = document.activeElement;
    recentDrawer.hidden = false;
    requestAnimationFrame(() => recentDrawer.classList.add('is-open'));
    recentBtn.setAttribute('aria-expanded', 'true');
    updateLock();
    requestAnimationFrame(() => recentClose.focus());
  }
  function closeRecent() {
    if (recentDrawer.hidden) return;
    recentDrawer.classList.remove('is-open');
    recentDrawer.hidden = true;
    recentBtn.setAttribute('aria-expanded', 'false');
    updateLock();
    restoreFocus();
  }

  /* ============================================================
     찜하기 (localStorage · 상품 ID · 최신순)
     ============================================================ */
  const SAVED_KEY = CFG.saved.storageKey;

  function readSaved() {
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return arr.filter((id, i) => byId.has(id) && arr.indexOf(id) === i);
    } catch (e) {
      return [];
    }
  }
  function saveSaved() {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedIds));
    } catch (e) {}
  }
  let savedIds = readSaved();

  function isSaved(id) {
    return savedIds.includes(id);
  }

  function renderSavedButton() {
    const n = savedIds.length;
    savedCount.textContent = String(n);
    savedBtn.setAttribute('aria-label', n ? `찜한 상품 (${n}개)` : '찜한 상품');
    savedBtn.classList.toggle('has-items', n > 0);
    if (tabSavedCount) {
      tabSavedCount.hidden = n === 0;
      tabSavedCount.textContent = String(n);
    }
  }

  function syncHeartButtons(id) {
    document.querySelectorAll(`.heart-btn[data-save="${id}"]`).forEach((b) => {
      b.setAttribute('aria-pressed', String(isSaved(id)));
      b.classList.toggle('is-saved', isSaved(id));
    });
  }

  function afterSavedChange(id) {
    saveSaved();
    renderSavedButton();
    syncHeartButtons(id);
    if (!savedDrawer.hidden) renderSavedList();
  }

  function toggleSaved(id) {
    if (!byId.has(id)) return;
    if (isSaved(id)) {
      savedIds = savedIds.filter((x) => x !== id);
      afterSavedChange(id);
      showToast(CFG.saved.removedToast);
    } else {
      savedIds = [id, ...savedIds.filter((x) => x !== id)];
      afterSavedChange(id);
      showToast(CFG.saved.addedToast);
    }
  }

  function removeSaved(id) {
    if (!isSaved(id)) return;
    savedIds = savedIds.filter((x) => x !== id);
    afterSavedChange(id);
    showToast(CFG.saved.removedToast);
  }

  function renderSavedList() {
    const n = savedIds.length;
    savedTitleCount.textContent = n ? `(${n})` : '';
    savedClear.disabled = n === 0;
    if (n === 0) {
      savedList.innerHTML = `
        <div class="recent-empty">
          <span class="recent-empty__icon">${ICON.heart}</span>
          <p class="recent-empty__title">${esc(CFG.saved.emptyTitle)}</p>
          <p class="recent-empty__desc">${esc(CFG.saved.emptyDesc)}</p>
        </div>`;
      return;
    }
    savedList.innerHTML = savedIds
      .map((id) => {
        const it = byId.get(id);
        if (!it) return '';
        return `
        <div class="saved-item" data-item="${esc(it.id)}">
          <button type="button" class="saved-item__link" data-affiliate="${esc(it.id)}"
            aria-label="${esc(it.brand)} ${esc(it.name)} — ${esc(it.platformLabel)} 제휴 링크로 바로 이동">
            <span class="recent-item__thumb tone--${esc(it.tone)}${it.image ? ' has-photo' : ''}"><span class="recent-item__art">${artSvg(it)}</span>${photoHtml(it, 'recent-item__photo')}</span>
            <span class="recent-item__info">
              <span class="recent-item__meta">
                <span class="platform-tag">${esc(it.platformLabel)}</span>
                <span class="recent-item__cat">${esc(it.categoryLabel)}</span>
              </span>
              <span class="recent-item__brand">${esc(it.brand)}</span>
              <span class="recent-item__name">${esc(it.name)}</span>
              <span class="recent-item__price">
                <b>${fmt(it.salePrice)}원</b>
                <span class="recent-item__disc">-${it.discountPct}%</span>
                <span class="price-was">${fmt(it.originalPrice)}원</span>
              </span>
              <span class="recent-item__go">바로가기 →</span>
            </span>
          </button>
          <button type="button" class="saved-item__remove" data-unsave="${esc(it.id)}" aria-label="${esc(it.name)} 찜 삭제">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" stroke-linecap="round"/></svg>
          </button>
        </div>`;
      })
      .join('');
  }

  function openSaved() {
    renderSavedList();
    lastFocused = document.activeElement;
    savedDrawer.hidden = false;
    requestAnimationFrame(() => savedDrawer.classList.add('is-open'));
    savedBtn.setAttribute('aria-expanded', 'true');
    updateLock();
    requestAnimationFrame(() => savedClose.focus());
  }
  function closeSaved() {
    if (savedDrawer.hidden) return;
    savedDrawer.classList.remove('is-open');
    savedDrawer.hidden = true;
    savedBtn.setAttribute('aria-expanded', 'false');
    updateLock();
    restoreFocus();
  }

  /* ============================================================
     최근 검색어 (localStorage · 최대 8개) + 추천 인기 키워드
     ============================================================ */
  const RECENT_QUERY_KEY = CFG.search.recentKey;
  const RECENT_QUERY_MAX = CFG.search.recentMax;

  function readRecentQueries() {
    try {
      const raw = localStorage.getItem(RECENT_QUERY_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return arr.filter((q) => typeof q === 'string' && q.trim()).slice(0, RECENT_QUERY_MAX);
    } catch (e) {
      return [];
    }
  }
  function saveRecentQueries() {
    try {
      localStorage.setItem(RECENT_QUERY_KEY, JSON.stringify(recentQueries));
    } catch (e) {}
  }
  let recentQueries = readRecentQueries();

  function recordRecentQuery(q) {
    const val = String(q || '').trim();
    if (!val) return;
    recentQueries = [val, ...recentQueries.filter((x) => x !== val)].slice(0, RECENT_QUERY_MAX);
    saveRecentQueries();
    renderRecentQueries();
  }

  function renderRecentQueries() {
    recentQueryClear.disabled = recentQueries.length === 0;
    if (recentQueries.length === 0) {
      recentQueriesEl.innerHTML = `<p class="suggest__empty">${esc(CFG.search.emptyRecent)}</p>`;
      return;
    }
    recentQueriesEl.innerHTML = recentQueries
      .map(
        (q) => `
        <span class="qchip">
          <button type="button" class="qchip__go" data-query="${esc(q)}">${esc(q)}</button>
          <button type="button" class="qchip__del" data-del-query="${esc(q)}" aria-label="${esc(q)} 최근 검색어 삭제">×</button>
        </span>`
      )
      .join('');
  }

  function renderSuggestedKeywords() {
    suggestedKeywordsEl.innerHTML = CFG.search.suggestedKeywords
      .map((k) => `<button type="button" class="qchip qchip--suggest" data-query="${esc(k)}">${esc(k)}</button>`)
      .join('');
  }

  function openSuggest() {
    if (searchSuggest.hidden) {
      renderRecentQueries();
      searchSuggest.hidden = false;
      searchInput.setAttribute('aria-expanded', 'true');
    }
  }
  function closeSuggest() {
    if (searchSuggest.hidden) return;
    searchSuggest.hidden = true;
    searchInput.setAttribute('aria-expanded', 'false');
  }

  function executeQuery(q) {
    const val = String(q || '').trim();
    if (!val) return;
    searchInput.value = val;
    state.query = val;
    state.limit = PAGE_SIZE;
    recordRecentQuery(val);
    closeSuggest();
    applyAll();
    searchInput.blur();
  }

  /* ============================================================
     매일 역대가 TOP 10 알림 받기 모달
     ============================================================ */
  function renderNotifyChannels() {
    const chs = CFG.notify.channels || [];
    notifyChannels.innerHTML = chs
      .map((ch) => {
        const stateLabel = ch.state || (ch.ready ? '이용 가능' : '준비 중');
        const cta = ch.cta || (ch.ready ? (ch.url ? '바로가기 →' : '방법 보기') : CFG.notify.comingSoon);
        const themeCls = ch.theme ? ` notify-ch__btn--${ch.theme}` : '';
        let action;
        if (ch.ready && ch.url) {
          action = `<a class="notify-ch__btn notify-ch__btn--on${themeCls}" href="${esc(ch.url)}" target="_blank" rel="noopener noreferrer">${esc(cta)}</a>`;
        } else if (ch.ready) {
          action = `<button type="button" class="notify-ch__btn notify-ch__btn--on${themeCls}" data-notify-channel="${esc(ch.id)}" aria-expanded="false">${esc(cta)}</button>`;
        } else {
          action = `<button type="button" class="notify-ch__btn notify-ch__btn--soon" data-notify-channel="${esc(ch.id)}">${esc(cta)}</button>`;
        }
        return `
        <div class="notify-ch notify-ch--${esc(ch.id)}" data-channel="${esc(ch.id)}">
          <div class="notify-ch__info">
            <p class="notify-ch__name">${esc(ch.name)} <span class="notify-ch__state${ch.ready ? ' is-ready' : ''}">${esc(stateLabel)}</span></p>
            <p class="notify-ch__desc">${esc(ch.desc)}</p>
          </div>
          ${action}
        </div>`;
      })
      .join('');
  }

  /* ---------- 홈 화면에 추가 — iPhone(Safari) / Android·삼성 탭 가이드 ---------- */
  const HOME_GUIDE = {
    ios: {
      label: 'iPhone (Safari)',
      steps: [
        { title: '하단의 공유 버튼(□↑)을 탭하세요', desc: '사파리 화면 아래 가운데의 공유 아이콘을 누릅니다.', art: 'ios1' },
        { title: '‘홈 화면에 추가’를 탭하세요', desc: '공유 메뉴를 조금 내리면 ‘홈 화면에 추가’가 보여요.', art: 'ios2' },
        { title: '오른쪽 위 ‘추가’를 탭하면 완료!', desc: '홈 화면에 피킹샵 아이콘이 생깁니다.', art: 'ios3' },
      ],
    },
    android: {
      label: 'Android / 삼성',
      steps: [
        { title: '브라우저 메뉴 버튼을 탭하세요', desc: 'Chrome은 오른쪽 위 ⋮, 삼성 인터넷은 아래쪽 ≡ 버튼이에요.', art: 'and1' },
        { title: '‘홈 화면에 추가’를 탭하세요', desc: '메뉴 목록에서 ‘홈 화면에 추가’를 찾아 누릅니다.', art: 'and2' },
        { title: '‘추가’를 탭하면 완료!', desc: '홈 화면에 피킹샵 아이콘이 생깁니다.', art: 'and3' },
      ],
    },
  };
  let homeGuideTab = 'ios';

  function hgArt(kind) {
    const A = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 70" class="hg__svg" role="img" aria-hidden="true"';
    if (kind === 'ios1') {
      return `<svg ${A}>
        <rect x="2" y="6" width="236" height="58" rx="16" fill="#F1F4F9" stroke="#D9DEE7"/>
        <path d="M28 28 l-8 8 8 8" fill="none" stroke="#8A93A0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M52 28 l8 8 -8 8" fill="none" stroke="#C5CBD5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="100" cy="35" r="20" fill="#E3EEFF" stroke="#0064FF" stroke-width="2.5"/>
        <path d="M100 23 v14 M93 30 l7 -7 7 7" fill="none" stroke="#0064FF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M91 36 v8 a2 2 0 0 0 2 2 h14 a2 2 0 0 0 2 -2 v-8" fill="none" stroke="#0064FF" stroke-width="2.4" stroke-linecap="round"/>
        <text x="128" y="40" font-size="11.5" font-weight="800" fill="#0064FF">공유 버튼</text>
        <path d="M190 27 v16 M190 27 a4 4 0 0 1 4 4" fill="none" stroke="#B7C0CC" stroke-width="2.6" stroke-linecap="round"/>
        <rect x="199" y="24" width="15" height="22" rx="3" fill="none" stroke="#B7C0CC" stroke-width="2.4"/>
        <rect x="218" y="24" width="13" height="22" rx="3" fill="none" stroke="#B7C0CC" stroke-width="2.4"/>
      </svg>`;
    }
    if (kind === 'ios2') {
      return `<svg ${A}>
        <rect x="2" y="4" width="236" height="62" rx="14" fill="#FFFFFF" stroke="#D9DEE7"/>
        <rect x="10" y="26" width="220" height="24" rx="8" fill="#E3EEFF" stroke="#0064FF" stroke-width="1.6"/>
        <rect x="18" y="31" width="14" height="14" rx="3.5" fill="none" stroke="#0064FF" stroke-width="1.8"/>
        <path d="M25 34 v8 M21 38 h8" stroke="#0064FF" stroke-width="1.8" stroke-linecap="round"/>
        <text x="42" y="43" font-size="12.5" font-weight="800" fill="#0064FF">홈 화면에 추가</text>
        <text x="42" y="19" font-size="11" fill="#8A93A0">링크 복사</text>
        <text x="42" y="62" font-size="11" fill="#8A93A0">즐겨찾기에 추가</text>
      </svg>`;
    }
    if (kind === 'ios3') {
      return `<svg ${A}>
        <rect x="2" y="6" width="236" height="58" rx="16" fill="#F1F4F9" stroke="#D9DEE7"/>
        <text x="18" y="41" font-size="12.5" fill="#8A93A0">취소</text>
        <text x="52" y="41" font-size="11.5" font-weight="700" fill="#8A93A0">피킹샵 홈 화면 추가</text>
        <rect x="172" y="19" width="54" height="32" rx="16" fill="#0064FF"/>
        <text x="199" y="40" font-size="13" font-weight="800" fill="#FFFFFF" text-anchor="middle">추가</text>
      </svg>`;
    }
    if (kind === 'and1') {
      return `<svg ${A}>
        <rect x="2" y="6" width="236" height="58" rx="16" fill="#F1F4F9" stroke="#D9DEE7"/>
        <rect x="12" y="17" width="150" height="36" rx="18" fill="#FFFFFF" stroke="#D9DEE7"/>
        <text x="26" y="40" font-size="11.5" fill="#555555">pickingshop.com</text>
        <circle cx="186" cy="35" r="19" fill="#E3EEFF" stroke="#0064FF" stroke-width="2.4"/>
        <circle cx="186" cy="27" r="2.2" fill="#0064FF"/><circle cx="186" cy="35" r="2.2" fill="#0064FF"/><circle cx="186" cy="43" r="2.2" fill="#0064FF"/>
        <rect x="210" y="18" width="24" height="34" rx="9" fill="#FFF3C4" stroke="#F2A600" stroke-width="1.8"/>
        <path d="M216 28 h12 M216 35 h12 M216 42 h12" stroke="#B26B00" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`;
    }
    if (kind === 'and2') {
      return `<svg ${A}>
        <rect x="2" y="4" width="236" height="62" rx="14" fill="#FFFFFF" stroke="#D9DEE7"/>
        <rect x="10" y="27" width="220" height="24" rx="8" fill="#E3EEFF" stroke="#0064FF" stroke-width="1.6"/>
        <rect x="18" y="32" width="14" height="14" rx="3.5" fill="none" stroke="#0064FF" stroke-width="1.8"/>
        <path d="M25 35 v8 M21 39 h8" stroke="#0064FF" stroke-width="1.8" stroke-linecap="round"/>
        <text x="42" y="44" font-size="12.5" font-weight="800" fill="#0064FF">홈 화면에 추가</text>
        <text x="42" y="20" font-size="11" fill="#8A93A0">새 탭</text>
        <text x="42" y="63" font-size="11" fill="#8A93A0">북마크</text>
      </svg>`;
    }
    return `<svg ${A}>
      <rect x="30" y="4" width="180" height="62" rx="14" fill="#FFFFFF" stroke="#D9DEE7"/>
      <text x="120" y="28" font-size="12" font-weight="800" fill="#222222" text-anchor="middle">홈 화면에 추가</text>
      <text x="80" y="53" font-size="12" fill="#8A93A0" text-anchor="middle">취소</text>
      <rect x="126" y="37" width="66" height="26" rx="13" fill="#0064FF"/>
      <text x="159" y="54" font-size="12.5" font-weight="800" fill="#FFFFFF" text-anchor="middle">추가</text>
    </svg>`;
  }

  function renderHomeGuide(tab) {
    if (!homeGuide) return;
    homeGuideTab = tab === 'android' ? 'android' : 'ios';
    const g = HOME_GUIDE[homeGuideTab];
    homeGuide.innerHTML = `
      <div class="hg">
        <div class="hg__tabs" role="tablist" aria-label="기기별 홈 화면 추가 방법">
          <button type="button" class="hg__tab${homeGuideTab === 'ios' ? ' is-active' : ''}" role="tab" aria-selected="${homeGuideTab === 'ios'}" data-hg-tab="ios">iPhone (Safari)</button>
          <button type="button" class="hg__tab${homeGuideTab === 'android' ? ' is-active' : ''}" role="tab" aria-selected="${homeGuideTab === 'android'}" data-hg-tab="android">Android / 삼성</button>
        </div>
        <ol class="hg__steps">
          ${g.steps
            .map(
              (s, i) => `
            <li class="hg__step">
              <span class="hg__num">${i + 1}</span>
              <div class="hg__text">
                <b class="hg__stitle">${esc(s.title)}</b>
                <span class="hg__sdesc">${esc(s.desc)}</span>
              </div>
              <div class="hg__art">${hgArt(s.art)}</div>
            </li>`
            )
            .join('')}
        </ol>
        <p class="hg__note">홈 화면에 추가하면 앱처럼 전체 화면으로 열려요. (별도 앱 설치·다운로드 없음)</p>
      </div>`;
  }

  function toggleHomeGuide(btn) {
    if (!homeGuide) return;
    const willOpen = homeGuide.hidden;
    homeGuide.hidden = !willOpen;
    if (btn) {
      btn.setAttribute('aria-expanded', String(willOpen));
      btn.textContent = willOpen ? '가이드 닫기' : '방법 보기';
    }
    if (willOpen) {
      renderHomeGuide(homeGuideTab);
      requestAnimationFrame(() => {
        try { homeGuide.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
      });
    }
  }

  function openNotify() {
    renderNotifyChannels();
    if (homeGuide) {
      homeGuide.hidden = true;
      homeGuide.innerHTML = '';
    }
    lastFocused = document.activeElement;
    notifyModal.hidden = false;
    updateLock();
    requestAnimationFrame(() => notifyClose.focus());
  }
  function closeNotify() {
    if (notifyModal.hidden) return;
    notifyModal.hidden = true;
    updateLock();
    restoreFocus();
  }

  /* ============================================================
     가격추이 모달
     ============================================================ */
  function sparkline(it) {
    const hist = it.priceHistory || [];
    if (hist.length < 2) return '';
    const W = 560;
    const H = 176;
    const L = 12;
    const R = 16;
    const T = 34;
    const B = 32;
    const minV = Math.min(...hist);
    const maxV = Math.max(...hist);
    const span = maxV - minV || 1;
    const x = (i) => L + (W - L - R) * (i / (hist.length - 1));
    const y = (v) => T + (H - T - B) * (1 - (v - minV) / span);
    const pts = hist.map((v, i) => [x(i), y(v)]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    const area = `${line} L ${pts[pts.length - 1][0].toFixed(1)} ${H - B} L ${pts[0][0].toFixed(1)} ${H - B} Z`;
    const minIdx = hist.indexOf(minV);
    const last = pts[pts.length - 1];
    const minPt = pts[minIdx];
    const same = minIdx === hist.length - 1;
    const minTextX = Math.min(Math.max(minPt[0], 62), W - 62);
    const curTextX = Math.min(Math.max(last[0], 96), W - 14);
    const FONT = "font-family=\"'Noto Sans KR', sans-serif\"";

    return `
      <svg class="spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 90일 가격 추이 그래프 — 최저 ${fmt(minV)}원, 현재 ${fmt(it.salePrice)}원">
        <defs>
          <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#111111" stop-opacity=".13"/>
            <stop offset="100%" stop-color="#111111" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="#E3DFD8" stroke-width="1"/>
        <line x1="${L}" y1="${y(minV).toFixed(1)}" x2="${W - R}" y2="${y(minV).toFixed(1)}" stroke="#6B1D2A" stroke-width="1.2" stroke-dasharray="3 4" opacity=".55"/>
        <path d="${area}" fill="url(#sparkFill)"/>
        <path d="${line}" fill="none" stroke="#111111" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
        ${
          same
            ? `<circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="9" fill="none" stroke="#6B1D2A" stroke-width="1.4"/>`
            : `<circle cx="${minPt[0].toFixed(1)}" cy="${minPt[1].toFixed(1)}" r="5" fill="#FFFFFF" stroke="#6B1D2A" stroke-width="1.8"/>
               <text x="${minTextX.toFixed(1)}" y="${Math.max(minPt[1] - 11, 16).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="600" fill="#6B1D2A" ${FONT}>90일 최저 ${fmt(minV)}원</text>`
        }
        <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="5.5" fill="#111111" stroke="#FFFFFF" stroke-width="1.6"/>
        <text x="${curTextX.toFixed(1)}" y="${Math.max(last[1] - 14, 15).toFixed(1)}" text-anchor="end" font-size="13.5" font-weight="700" fill="#111111" ${FONT}>현재 ${fmt(it.salePrice)}원</text>
        <text x="${L}" y="${H - 8}" font-size="12.5" fill="#5C574F" ${FONT}>90일 전</text>
        <text x="${W - R}" y="${H - 8}" text-anchor="end" font-size="12.5" fill="#5C574F" ${FONT}>오늘</text>
      </svg>`;
  }

  function renderTrend(it) {
    trendMedia.className = `modal__media tone--${it.tone}${it.image ? ' has-photo' : ''}`;
    trendArt.innerHTML = it.image ? photoHtml(it, 'modal__photo') + `<span class="modal__art-fallback">${artSvg(it)}</span>` : artSvg(it);
    trendBadges.innerHTML = `
      <span class="badge badge--discount">-${it.discountPct}%</span>
      ${it.verifiedToday ? '<span class="badge badge--low">오늘 확인</span>' : ''}`;

    const hist = it.priceHistory || [];
    const hasHist = hist.length >= 2;
    const minV = hasHist ? Math.min(...hist) : it.salePrice;
    const maxV = hasHist ? Math.max(...hist) : it.salePrice;
    const curIsMin = hasHist && it.salePrice <= minV;
    const gap = hasHist ? it.salePrice - minV : 0;

    const historyBlock = hasHist
      ? `
      <div class="history">
        <div class="history__head">
          <h3 class="history__title">최근 90일 가격 추이</h3>
          <span class="history__status ${curIsMin ? 'is-low' : 'is-above'}">${
            curIsMin ? '90일 최저가 갱신 · 현재가 = 최저가' : `90일 최저가 대비 +${fmt(gap)}원`
          }</span>
        </div>
        <p class="history__sub">${esc(CFG.disclosures.history)}</p>
        <div class="history__chart">${sparkline(it)}</div>
        <div class="history__legend">
          <span>90일 최고 ${fmt(maxV)}원</span>
          <span>90일 최저 ${fmt(minV)}원</span>
          <span>현재 ${fmt(it.salePrice)}원</span>
        </div>
      </div>`
      : `
      <div class="history">
        <div class="history__head">
          <h3 class="history__title">가격 정보</h3>
          <span class="history__status is-low">실시간 확인가</span>
        </div>
        <p class="history__sub">${esc(CFG.disclosures.history)}</p>
        <p class="history__sub">이 상품은 90일 가격 추이 데이터가 아직 없습니다. 표시 가격은 ${esc(it.dateLabel)}에 확인한 판매가입니다.</p>
      </div>`;

    trendBody.innerHTML = `
      <div class="modal__head">
        <div class="modal__tags">
          <span class="platform-tag">${esc(it.platformLabel)}</span>
          <span class="modal__cat">${esc(it.categoryLabel)}</span>
          <span class="modal__sample">${esc(CFG.brand.dataBadge)}</span>
        </div>
        <p class="modal__brand">${esc(it.brand)}</p>
        <h2 class="modal__name" id="trendTitle">${esc(it.name)}</h2>
        <p class="modal__spec">${esc(it.spec || '')}</p>
        <p class="modal__note">${esc(it.note || '')}</p>
      </div>

      <div class="modal__price">
        <div class="modal__price-main">
          <span class="modal__now">${fmt(it.salePrice)}<small>원</small></span>
          <span class="modal__was">${fmt(it.originalPrice)}원</span>
        </div>
        <div class="modal__price-sub">
          <span class="badge badge--discount">-${it.discountPct}%</span>
          ${it.verifiedToday ? '<span class="badge badge--low">오늘 확인</span>' : ''}
          <span class="modal__save">정가 대비 ${fmt(it.saveAmount)}원 절약</span>
        </div>
        ${it.priceLabel ? `<p class="modal__price-guide"><b>${esc(it.priceLabel)}</b> ${esc(it.priceGuideNote)}</p>` : ''}
      </div>

      ${historyBlock}

      <dl class="modal__facts">
        <div><dt>플랫폼</dt><dd>${esc(it.platformLabel)}</dd></div>
        <div><dt>카테고리</dt><dd>${esc(it.categoryLabel)}</dd></div>
        <div><dt>정가</dt><dd>${fmt(it.originalPrice)}원</dd></div>
        <div><dt>할인가</dt><dd>${fmt(it.salePrice)}원</dd></div>
        <div><dt>할인율</dt><dd>${it.discountPct}%</dd></div>
        <div><dt>할인 금액</dt><dd>${fmt(it.saveAmount)}원</dd></div>
        <div><dt>수집 시각</dt><dd>${esc(it.dateLabel)}</dd></div>
        ${
          hasHist
            ? `<div><dt>최근 90일 최저</dt><dd class="${curIsMin ? 'is-low' : ''}">${fmt(minV)}원</dd></div>`
            : `<div><dt>가격 확인 출처</dt><dd>${esc(it.priceSource || '상품 페이지 확인')}</dd></div>`
        }
      </dl>

      <div class="modal__disclosure">
        <p>${esc(CFG.disclosures.affiliate)}</p>
        <p>${esc(CFG.disclosures.price)}</p>
      </div>

      <button type="button" class="btn btn--ink modal__cta" data-affiliate="${esc(it.id)}">해당 쇼핑몰에서 구매하기 <span aria-hidden="true">→</span></button>
      <p class="modal__cta-note">${esc(CFG.disclosures.ctaNote || '')}</p>
    `;
  }

  let lastFocused = null;

  function updateLock() {
    const locked =
      !trendModal.hidden ||
      !disclosureModal.hidden ||
      !recentDrawer.hidden ||
      !savedDrawer.hidden ||
      !notifyModal.hidden;
    document.body.classList.toggle('is-locked', locked);
  }
  function restoreFocus() {
    if (lastFocused && typeof lastFocused.focus === 'function' && document.contains(lastFocused)) {
      lastFocused.focus();
    }
  }

  function openTrend(id) {
    const it = byId.get(id);
    if (!it) return;
    recordRecent(id);
    renderTrend(it);
    lastFocused = document.activeElement;
    trendModal.hidden = false;
    updateLock();
    requestAnimationFrame(() => trendClose.focus());
  }
  function closeTrend() {
    if (trendModal.hidden) return;
    trendModal.hidden = true;
    updateLock();
    restoreFocus();
  }

  function openNotice() {
    lastFocused = document.activeElement;
    disclosureModal.hidden = false;
    updateLock();
    requestAnimationFrame(() => noticeClose.focus());
  }
  function closeNotice() {
    if (disclosureModal.hidden) return;
    disclosureModal.hidden = true;
    updateLock();
    restoreFocus();
  }

  /* ============================================================
     즉시 이동 · 공유 · 토스트
     ============================================================ */
  function resolveDeeplink(it) {
    if (it.affiliateUrl) return it.affiliateUrl;
    const aff = CFG.affiliate || {};
    if (typeof aff.linkBuilder === 'function') {
      const u = aff.linkBuilder(it);
      if (u) return u;
    }
    const providers = aff.providers || {};
    for (const p of Object.values(providers)) {
      if (!p || !Array.isArray(p.platforms) || !p.platforms.includes(it.platform)) continue;
      if (typeof p.buildDeeplink === 'function') {
        const u = p.buildDeeplink(it, p.keys || {});
        if (u) return u;
      }
      const trackingId = p.keys && p.keys.trackingId;
      if (it.affiliateUrl && p.trackingParam && trackingId) {
        const sep = it.affiliateUrl.includes('?') ? '&' : '?';
        return `${it.affiliateUrl}${sep}${p.trackingParam}=${encodeURIComponent(trackingId)}`;
      }
    }
    return null;
  }

  function handleAffiliate(id) {
    const it = byId.get(id);
    if (!it) return;
    recordRecent(id);
    recordAffiliateClick(id);
    const url = resolveDeeplink(it);
    if (url) {
      window.open(url, '_blank', 'noopener');
      return;
    }
    showToast(CFG.affiliate.deeplinkToast(it.platformLabel));
  }

  function legacyCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch (e) {}
    document.body.removeChild(ta);
  }

  function handleShare(id) {
    const it = byId.get(id);
    if (!it) return;
    const url =
      (typeof CFG.affiliate.shareUrlBuilder === 'function' && CFG.affiliate.shareUrlBuilder(it)) ||
      `${location.origin}${location.pathname}#item-${it.id}`;
    const text = `${it.brand} ${it.name} — ${fmt(it.salePrice)}원 (${it.discountPct}% 할인 · ${it.platformLabel})\n${url}`;
    const done = () => showToast(CFG.affiliate.shareToast);
    const fallback = () => {
      legacyCopy(text);
      done();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3600);
  }

  /* ============================================================
     Events
     ============================================================ */
  let searchPrevView = null;

  document.addEventListener('click', (e) => {
    const t = e.target;

    const saveEl = t.closest('[data-save]');
    if (saveEl) {
      toggleSaved(saveEl.dataset.save);
      return;
    }
    const unsaveEl = t.closest('[data-unsave]');
    if (unsaveEl) {
      removeSaved(unsaveEl.dataset.unsave);
      return;
    }
    const queryGo = t.closest('[data-query]');
    if (queryGo) {
      executeQuery(queryGo.dataset.query);
      return;
    }
    const queryDel = t.closest('[data-del-query]');
    if (queryDel) {
      const q = queryDel.dataset.delQuery;
      recentQueries = recentQueries.filter((x) => x !== q);
      saveRecentQueries();
      renderRecentQueries();
      return;
    }
    if (t.closest('#recentQueryClear')) {
      recentQueries = [];
      saveRecentQueries();
      renderRecentQueries();
      showToast(CFG.search.clearToast);
      return;
    }
    const notifyChBtn = t.closest('[data-notify-channel]');
    if (notifyChBtn) {
      const ch = (CFG.notify.channels || []).find((c) => c.id === notifyChBtn.dataset.notifyChannel);
      if (ch && ch.action === 'guide') {
        toggleHomeGuide(notifyChBtn);
        return;
      }
      if (ch && ch.ready) showToast(CFG.notify.homeGuideToast);
      else showToast(CFG.notify.comingSoonToast);
      return;
    }
    const hgTab = t.closest('[data-hg-tab]');
    if (hgTab) {
      renderHomeGuide(hgTab.dataset.hgTab);
      return;
    }
    const aff = t.closest('[data-affiliate]');
    if (aff) {
      handleAffiliate(aff.dataset.affiliate);
      return;
    }
    const trendBtn = t.closest('[data-trend]');
    if (trendBtn) {
      openTrend(trendBtn.dataset.trend);
      return;
    }
    const shareBtn = t.closest('[data-share]');
    if (shareBtn) {
      handleShare(shareBtn.dataset.share);
      return;
    }
    const quick = t.closest('[data-quick]');
    if (quick) {
      applyQuick(quick.dataset.quick);
      return;
    }
    const heroDot = t.closest('[data-hero-dot]');
    if (heroDot) {
      heroGoTo(Number(heroDot.dataset.heroDot));
      return;
    }
    if (t.closest('#heroPrev')) {
      heroGo(-1);
      return;
    }
    if (t.closest('#heroNext')) {
      heroGo(1);
      return;
    }
    const stripSlide = t.closest('[data-strip-slide]');
    if (stripSlide) {
      applyStripAction(Number(stripSlide.dataset.stripSlide));
      return;
    }
    const stripDot = t.closest('[data-strip-dot]');
    if (stripDot) {
      stripIndex = Number(stripDot.dataset.stripDot);
      applyStripIndex();
      restartStripTimer();
      return;
    }
    if (t.closest('#loadMoreBtn')) {
      loadNextPage();
      return;
    }
    const tabBtn = t.closest('.tabbar__btn');
    if (tabBtn) {
      const tab = tabBtn.dataset.tab;
      // '알림받기'는 페이지가 아니라 모달이라 활성 표시를 옮기지 않는다
      if (tabbar && tab !== 'notify') {
        tabbar.querySelectorAll('.tabbar__btn').forEach((b) => b.classList.toggle('is-active', b === tabBtn));
      }
      if (tab === 'home') {
        // TOP 100 등 다른 뷰에서 홈으로 돌아오면 전체 300개 기본 목록으로 복귀
        if (state.view !== 'top100') {
          state.view = 'top100';
          state.platform = 'all';
          state.category = 'all';
          state.price = 'all';
          state.discount = 'all';
          state.allTimeLow = false;
          state.todayNew = false;
          state.query = '';
          searchInput.value = '';
          state.sort = 'recommend';
          state.limit = PAGE_SIZE;
          applyAll();
          // 깊은 스크롤 위치에서 재렌더하면 하단 센티널이 보여 자동으로 더 불러오므로 맨 위로 즉시 이동
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else if (tab === 'rank100') {
        // 인기·판매순위 1~100위만 모아 보여주는 TOP 100 뷰
        state.view = 'rank100';
        state.platform = 'all';
        state.category = 'all';
        state.price = 'all';
        state.discount = 'all';
        state.allTimeLow = false;
        state.todayNew = false;
        state.query = '';
        searchInput.value = '';
        state.sort = 'recommend';
        state.limit = PAGE_SIZE;
        applyAll();
        scrollToEdit(true);
      } else if (tab === 'notify') {
        if (notifyModal.hidden) openNotify();
        else closeNotify();
      } else if (tab === 'saved') {
        openSaved();
      } else if (tab === 'notice') {
        openNotice();
      }
      return;
    }
    const disclosureEl = t.closest('[data-open-disclosure]');
    if (disclosureEl) {
      openNotice();
      return;
    }
    if (t.closest('[data-close-trend]') || t.closest('#trendClose')) {
      closeTrend();
      return;
    }
    if (t.closest('[data-close-notice]') || t.closest('#noticeClose')) {
      closeNotice();
      return;
    }
    if (t.closest('[data-close-recent]') || t.closest('#recentClose')) {
      closeRecent();
      return;
    }
    if (t.closest('[data-close-saved]') || t.closest('#savedClose')) {
      closeSaved();
      return;
    }
    if (t.closest('#savedBtn')) {
      openSaved();
      return;
    }
    if (t.closest('#savedClear')) {
      savedIds = [];
      saveSaved();
      renderSavedButton();
      syncAllHeartButtons();
      renderSavedList();
      showToast(CFG.saved.clearToast);
      return;
    }
    if (t.closest('#notifyOpen') || t.closest('#notifyFab')) {
      openNotify();
      return;
    }
    if (t.closest('[data-close-notify]') || t.closest('#notifyClose')) {
      closeNotify();
      return;
    }
    const chip = t.closest('.chip[data-chip]');
    if (chip) {
      const key = chip.dataset.chip; // platform | category | discount
      if (key in state) {
        state[key] = chip.dataset.value;
        state.limit = PAGE_SIZE;
        applyAll();
      }
      return;
    }
    const viewLink = t.closest('[data-view-link]');
    if (viewLink) {
      state.view = viewLink.dataset.viewLink;
      state.limit = PAGE_SIZE;
      if (state.view === 'rank100') {
        state.platform = 'all';
        state.category = 'all';
        state.price = 'all';
        state.discount = 'all';
        state.allTimeLow = false;
        state.todayNew = false;
        state.query = '';
        searchInput.value = '';
        state.sort = 'recommend';
      }
      searchPrevView = null;
      applyAll();
      return;
    }
    const viewMode = t.closest('[data-viewmode]');
    if (viewMode) {
      state.mode = viewMode.dataset.viewmode;
      applyAll();
      return;
    }
    if (t.closest('#allTimeToggle')) {
      state.allTimeLow = !state.allTimeLow;
      state.limit = PAGE_SIZE;
      applyAll();
      return;
    }
    if (t.closest('#resetBtn') || t.closest('#emptyResetBtn')) {
      resetFilters();
      return;
    }
    if (t.closest('#searchClear')) {
      state.query = '';
      searchInput.value = '';
      if (searchPrevView === 'top100') state.view = 'top100';
      searchPrevView = null;
      closeSuggest();
      applyAll();
      suppressSuggestFocus = true;
      searchInput.focus();
      return;
    }
    if (t.closest('#filterToggle')) {
      const open = controls.classList.toggle('is-open');
      filterToggle.setAttribute('aria-expanded', String(open));
      return;
    }
    if (t.closest('#recentBtn')) {
      openRecent();
      return;
    }
    if (t.closest('#recentClear')) {
      recentIds = [];
      saveRecent();
      renderRecentButton();
      renderRecentList();
      showToast(CFG.recent.clearToast);
      return;
    }
    const fp = t.closest('[data-footer-platform]');
    if (fp) {
      state.platform = fp.dataset.footerPlatform;
      state.limit = PAGE_SIZE;
      applyAll();
      scrollToEdit(true);
      return;
    }
    const fc = t.closest('[data-footer-category]');
    if (fc) {
      state.category = fc.dataset.footerCategory;
      state.limit = PAGE_SIZE;
      applyAll();
      scrollToEdit(true);
      return;
    }
    if (t.closest('#toTop')) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!t.closest('.searchbar__inner')) closeSuggest();
  });

  function syncAllHeartButtons() {
    document.querySelectorAll('.heart-btn[data-save]').forEach((b) => {
      b.setAttribute('aria-pressed', String(isSaved(b.dataset.save)));
    });
  }

  function scrollToEdit(instant) {
    const el = document.getElementById('edit');
    if (!el) return;
    if (instant) {
      // 뷰 전환 시에는 애니메이션 없이 바로 이동 (재렌더 도중 무한 스크롤이 끼어들지 않게)
      // html { scroll-behavior: smooth } 를 무시하도록 behavior: 'instant' 사용
      const y = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.max(0, y), left: 0, behavior: 'instant' });
    } else {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function setActiveTab(tab) {
    if (!tabbar) return;
    tabbar.querySelectorAll('.tabbar__btn').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === tab));
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!trendModal.hidden) closeTrend();
      if (!disclosureModal.hidden) closeNotice();
      if (!recentDrawer.hidden) closeRecent();
      if (!savedDrawer.hidden) closeSaved();
      if (!notifyModal.hidden) closeNotify();
      if (!searchSuggest.hidden) closeSuggest();
    }
  });

  let suppressSuggestFocus = false;

  searchInput.addEventListener('focus', () => {
    if (suppressSuggestFocus) {
      suppressSuggestFocus = false;
      return;
    }
    openSuggest();
  });
  searchInput.addEventListener('click', () => {
    if (searchSuggest.hidden) openSuggest();
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const q = searchInput.value.trim();
      if (q) recordRecentQuery(q);
      closeSuggest();
      searchInput.blur();
    } else if (e.key === 'Escape') {
      closeSuggest();
    }
  });

  searchInput.addEventListener('input', () => {
    const q = searchInput.value;
    state.query = q;
    state.limit = PAGE_SIZE;
    closeSuggest();
    applyAll();
  });

  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    state.limit = PAGE_SIZE;
    applyAll();
  });

  window.addEventListener(
    'scroll',
    () => {
      toTop.classList.toggle('is-visible', window.scrollY > 420);
    },
    { passive: true }
  );
  applySearchPlaceholder();

  /* ============================================================
     오늘 방문자 카운터 (/api/visit · Cloudflare Pages Function + 전용 KV PICKING_VISITS)
     - 브라우저당 하루(KST) 1회만 POST로 +1 (localStorage `picking_shop_visit_day_v1`)
     - 같은 날 재방문은 GET으로 현재 수만 표시 · 로딩 중/실패 시에는 조용히 숨김
     ============================================================ */
  function initVisitCounter() {
    const badge = $('visitBadge');
    const countEl = $('visitCount');
    if (!badge || !countEl) return;

    let day = '';
    try {
      day = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    } catch (e) {
      return;
    }
    const KEY = 'picking_shop_visit_day_v1';
    let countedToday = false;
    try {
      countedToday = localStorage.getItem(KEY) === day;
    } catch (e) {
      countedToday = false;
    }

    fetch('/api/visit', {
      method: countedToday ? 'GET' : 'POST',
      cache: 'no-store',
      keepalive: true,
      headers: { Accept: 'application/json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || data.ok !== true || typeof data.today !== 'number') return;
        countEl.textContent = String(data.today);
        badge.hidden = false;
        if (!countedToday) {
          try {
            localStorage.setItem(KEY, String(data.date || day));
          } catch (e) {
            /* 저장 불가 환경(사생활 보호 모드 등)이면 다음 방문에 다시 +1 */
          }
        }
      })
      .catch(() => {
        /* 실패 시 배지는 숨긴 채 유지 */
      });
  }

  /* ============================================================
     Init
     ============================================================ */
  fillStaticText();
  buildQuickMenu();
  buildHeroCarousel();
  initHeroEvents();
  restartHeroTimer();
  buildStripSlides();
  initStripEvents();
  restartStripTimer();
  buildChips(platformChips, CFG.platforms, 'platform');
  buildChips(categoryChips, CFG.categories, 'category');
  buildChips(priceChips, CFG.priceRanges, 'price');
  buildChips(discountChips, CFG.discountRanges, 'discount');
  buildSortOptions();
  buildFooterLists();
  renderRecentButton();
  renderRecentList();
  renderSavedButton();
  renderSavedList();
  renderRecentQueries();
  renderSuggestedKeywords();
  renderNotifyChannels();
  initInfiniteScroll();
  initVisitCounter();
  applyAll();
})();
