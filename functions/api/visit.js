/**
 * PICKING SHOP · 피킹샵 — 오늘 방문자 카운터 (Cloudflare Pages Function)
 *
 *   GET  /api/visit → 증가 없이 오늘(KST) 방문자 수 조회
 *   POST /api/visit → 오늘(KST) 방문자 수 +1 후 조회
 *
 * 저장소: picking-shop 전용 KV 네임스페이스 `picking-shop-visits` (바인딩 PICKING_VISITS)
 *   키: `visits:YYYY-MM-DD` (Asia/Seoul 날짜별 카운트, 정수 문자열)
 * 응답:   { ok: true, date: "YYYY-MM-DD", today: N }
 *
 * ※ okdolchicken.com · richsaju.net 의 카운터/KV/Worker 와는 완전히 분리된 전용 저장소입니다.
 */
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

function kstDate(nowMs) {
  return new Date((nowMs || Date.now()) + KST_OFFSET_MS).toISOString().slice(0, 10);
}

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store, max-age=0',
      'x-content-type-options': 'nosniff',
    },
  });
}

async function readToday(kv, date) {
  const raw = await kv.get('visits:' + date);
  const n = parseInt(raw || '0', 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export async function onRequestGet(context) {
  const kv = context.env.PICKING_VISITS;
  const date = kstDate();
  if (!kv) return jsonResponse({ ok: false, error: 'kv_unavailable', date: date, today: 0 }, 503);
  try {
    const today = await readToday(kv, date);
    return jsonResponse({ ok: true, date: date, today: today }, 200);
  } catch (err) {
    return jsonResponse({ ok: false, error: 'read_failed', date: date, today: 0 }, 500);
  }
}

export async function onRequestPost(context) {
  const kv = context.env.PICKING_VISITS;
  const date = kstDate();
  if (!kv) return jsonResponse({ ok: false, error: 'kv_unavailable', date: date, today: 0 }, 503);
  try {
    const today = (await readToday(kv, date)) + 1;
    await kv.put('visits:' + date, String(today));
    return jsonResponse({ ok: true, date: date, today: today }, 200);
  } catch (err) {
    return jsonResponse({ ok: false, error: 'write_failed', date: date, today: 0 }, 500);
  }
}
