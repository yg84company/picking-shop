#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PICKING SHOP · 피킹샵 — 상품 피드 검증 · 변환 스크립트 (v3)

향후 제휴 CSV/JSON 피드를 data/items.js 형식으로 검증·변환할 때 사용합니다.

  · 중복 ID 체크
  · 필수 필드 · 플랫폼/카테고리 코드 체크
  · 할인율 재계산 (discountPct / saveAmount) 및 입력값과 불일치 시 오류
  · 90일 가격추이(priceHistory)와 역대가(isAllTimeLow) 정합성 체크
  · 카테고리 비중(식품 / 뷰티 / 의류 / 가전 / 리빙·생활)과 목표 비중(targetMix) 대조

사용 예:
  python3 scripts/validate_items.py
  python3 scripts/validate_items.py --json
  python3 scripts/validate_items.py --strict-mix
  python3 scripts/validate_items.py --from feed.json --write
  python3 scripts/validate_items.py --from feed.csv --write
  python3 scripts/validate_items.py --from feed.json --out data/items.js --write
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ITEMS_JS = ROOT / "data" / "items.js"
CONFIG_JS = ROOT / "data" / "config.js"

REQUIRED_FIELDS = [
    "id",
    "brand",
    "name",
    "spec",
    "platform",
    "category",
    "originalPrice",
    "salePrice",
    "verifiedToday",
    "isToday",
    "collectedAt",
    "art",
    "tone",
    "image",
    "note",
    "affiliateUrl",
]

OPTIONAL_FIELDS = ["priceHistory", "priceSource"]

# 쇼핑몰 공식 상품 사진 호스트 (링크프라이스 제휴 피드 image_link · 오늘의집 og:image)
IMAGE_HOSTS = (
    "gdimg.gmarket.co.kr",
    "contents.lotteon.com",
    "kr.object.ncloudstorage.com",
    "prs.ohousecdn.com",
    "image.ohousecdn.com",
    "static1.e-himart.co.kr",
    "static2.e-himart.co.kr",
    "coupangcdn.com",
    "shopping.toss.im",
)
IMAGE_URL_RE = re.compile(r"^https://[^\s\"'<>]+$")

# 실제 제휴 링크만 허용 (쿠팡 파트너스 간편링크 / 링크프라이스 / 오늘의집 큐레이터)
AFFILIATE_PREFIXES = (
    "https://click.linkprice.com/click.php?",
    "https://ozip.me/",
    "https://link.coupang.com/a/",
    "https://link.ohou.se/@ohouse/affiliate?",
)
FORBIDDEN_WORDS = ("okdol", "richsaju", "옥돌", "리치사주")

KNOWN_ARTS = {
    "waterbottle", "oilbottle", "tissue", "meat", "towel", "pouch",
    "supplement", "tube", "egg", "cologne", "headphones", "speaker",
    "shirt", "sweater", "pot", "box", "scarf",
}
KNOWN_TONES = {"sand", "stone", "slate", "sage", "blush", "clay", "ochre", "cocoa", "noir"}

ITEMS_HEADER = """/* ============================================================
   PICKING SHOP · 피킹샵 — 상품 데이터 (items.js) · v3
   ※ scripts/validate_items.py 로 검증·변환된 파일입니다.
   ※ priceHistory: 최근 90일(약 1주 간격) 가격 추이.
   ※ isAllTimeLow: 최근 90일 최저가 갱신 여부(priceHistory의 최솟값 = salePrice).
   ※ 할인율(discountPct) · 할인 금액(saveAmount)은 app.js가 자동 계산합니다.
   ============================================================ */
"""


# ------------------------------------------------------------------
# 파싱 도우미
# ------------------------------------------------------------------
def js_literal_to_json(text: str) -> str:
    """JS 객체 리터럴(따옴표 없는 키·작은따옴표 문자열)을 JSON 문자열로 변환한다."""
    out = []
    i = 0
    n = len(text)
    prev_sig = ""
    while i < n:
        ch = text[i]
        if ch == '"':
            j = i + 1
            while j < n:
                if text[j] == "\\":
                    j += 2
                    continue
                if text[j] == '"':
                    break
                j += 1
            out.append(text[i : j + 1])
            i = j + 1
            prev_sig = '"'
            continue
        if ch == "'":
            j = i + 1
            buf = []
            while j < n:
                if text[j] == "\\":
                    buf.append(text[j : j + 2])
                    j += 2
                    continue
                if text[j] == "'":
                    break
                buf.append(text[j])
                j += 1
            out.append(json.dumps("".join(buf), ensure_ascii=False))
            i = j + 1
            prev_sig = '"'
            continue
        if ch.isalpha() or ch in "_$":
            j = i
            while j < n and (text[j].isalnum() or text[j] in "_$"):
                j += 1
            ident = text[i:j]
            k = j
            while k < n and text[k].isspace():
                k += 1
            if k < n and text[k] == ":" and prev_sig in ("{", ","):
                out.append('"' + ident + '"')
            else:
                out.append(ident)
            i = j
            prev_sig = "a"
            continue
        out.append(ch)
        if not ch.isspace():
            prev_sig = ch
        i += 1
    return "".join(out)


def strip_trailing_commas(text: str) -> str:
    """문자열 밖의 `,` 뒤에 `}` 또는 `]` 가 오면 쉼표를 제거한다 (JS 허용 · JSON 불가)."""
    out = []
    i = 0
    n = len(text)
    in_str = False
    esc = False
    while i < n:
        ch = text[i]
        if in_str:
            out.append(ch)
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                in_str = False
            i += 1
            continue
        if ch == '"':
            in_str = True
            out.append(ch)
            i += 1
            continue
        if ch == ",":
            j = i + 1
            while j < n and text[j].isspace():
                j += 1
            if j < n and text[j] in "}]":
                i += 1
                continue
        out.append(ch)
        i += 1
    return "".join(out)


def extract_js_array(source: str, marker: str):
    """`marker = [ ... ];` 형태의 JS 배열 리터럴을 JSON으로 파싱한다."""
    idx = source.find(marker)
    if idx < 0:
        raise ValueError(f"'{marker}' 를 찾을 수 없습니다.")
    start = source.find("[", idx)
    if start < 0:
        raise ValueError(f"'{marker}' 뒤에 배열이 없습니다.")
    depth = 0
    in_str = None
    esc = False
    for i in range(start, len(source)):
        ch = source[i]
        if in_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == in_str:
                in_str = None
            continue
        if ch in ('"', "'"):
            in_str = ch
        elif ch == "[":
            depth += 1
        elif ch == "]":
            depth -= 1
            if depth == 0:
                raw = source[start : i + 1]
                try:
                    return json.loads(raw)
                except json.JSONDecodeError:
                    return json.loads(strip_trailing_commas(js_literal_to_json(raw)))
    raise ValueError(f"'{marker}' 배열이 닫히지 않았습니다.")


def load_items_js(path: Path = ITEMS_JS):
    text = path.read_text(encoding="utf-8")
    return extract_js_array(text, "window.PICKING_ITEMS")


def load_config(path: Path = CONFIG_JS):
    """config.js에서 플랫폼·카테고리·목표 비중만 가볍게 읽는다."""
    text = path.read_text(encoding="utf-8")
    cfg = {"platforms": [], "categories": [], "targetMix": []}

    pm = re.search(r"platforms:\s*\[(.*?)\n\s*\],", text, re.S)
    if pm:
        cfg["platforms"] = re.findall(r'id:\s*"([^"]+)"', pm.group(1))

    cm = re.search(r"\n\s*categories:\s*\[(.*?)\n\s*\],", text, re.S)
    if cm:
        cfg["categories"] = re.findall(r'id:\s*"([^"]+)"', cm.group(1))

    tm = re.search(r"targetMix:\s*\{(.*?)\n\s*\},", text, re.S)
    if tm:
        cats = re.search(r"categories:\s*\[(.*?)\]", tm.group(1), re.S)
        if cats:
            for m in re.finditer(r'label:\s*"([^"]+)"\s*,\s*target:\s*(\d+)', cats.group(1)):
                cfg["targetMix"].append({"label": m.group(1), "target": int(m.group(2))})
    return cfg


# ------------------------------------------------------------------
# 입력 피드(JSON / CSV) → 정규화
# ------------------------------------------------------------------
def _to_bool(v):
    if isinstance(v, bool):
        return v
    s = str(v).strip().lower()
    if s in ("true", "1", "y", "yes", "예", "t"):
        return True
    if s in ("false", "0", "n", "no", "아니오", "아니요", "f", ""):
        return False
    raise ValueError(f"불리언 값으로 해석할 수 없습니다: {v!r}")


def _to_int(v):
    if isinstance(v, (int, float)):
        return int(v)
    s = str(v).strip().replace(",", "").replace("원", "").replace(" ", "")
    if s in ("", "null", "None"):
        return None
    return int(round(float(s)))


def _to_history(v):
    if isinstance(v, list):
        return [_to_int(x) for x in v]
    s = str(v).strip()
    if not s:
        return []
    parts = [p for p in re.split(r"[;,|/\s]+", s) if p]
    return [_to_int(p) for p in parts]


def normalize_item(raw: dict) -> dict:
    """다양한 별칭(alias)을 허용해 items.js 형식으로 정규화한다."""
    alias = {
        "id": ["id", "itemId", "상품ID", "상품코드"],
        "brand": ["brand", "브랜드"],
        "name": ["name", "title", "상품명"],
        "spec": ["spec", "옵션", "규격"],
        "platform": ["platform", "판매처", "플랫폼"],
        "category": ["category", "카테고리"],
        "originalPrice": ["originalPrice", "정가", "원가"],
        "salePrice": ["salePrice", "할인가", "판매가", "최저가"],
        "isAllTimeLow": ["isAllTimeLow", "역대가여부", "역대가"],
        "isToday": ["isToday", "오늘등록", "신규"],
        "collectedAt": ["collectedAt", "수집시각", "수집일시"],
        "art": ["art", "일러스트"],
        "tone": ["tone", "색조"],
        "image": ["image", "imageUrl", "image_link", "상품이미지", "이미지", "사진"],
        "note": ["note", "설명", "메모"],
        "priceHistory": ["priceHistory", "가격추이", "가격이력"],
        "affiliateUrl": ["affiliateUrl", "제휴링크", "제휴URL", "link"],
    }
    out = {}
    lowered = {str(k).strip(): v for k, v in raw.items()}
    for field, names in alias.items():
        for n in names:
            if n in lowered and lowered[n] not in (None, ""):
                out[field] = lowered[n]
                break
    # 정규화
    if "originalPrice" in out:
        out["originalPrice"] = _to_int(out["originalPrice"])
    if "salePrice" in out:
        out["salePrice"] = _to_int(out["salePrice"])
    for b in ("isAllTimeLow", "isToday"):
        if b in out:
            out[b] = _to_bool(out[b])
    if "priceHistory" in out:
        out["priceHistory"] = _to_history(out["priceHistory"])
    for s in ("id", "brand", "name", "spec", "platform", "category", "collectedAt", "art", "tone", "image", "note"):
        if s in out and out[s] is not None:
            out[s] = str(out[s]).strip()
    if "platform" in out:
        out["platform"] = out["platform"].lower()
    if "category" in out:
        out["category"] = out["category"].lower()
    if out.get("affiliateUrl") in ("", None):
        out.pop("affiliateUrl", None)
    # 계산 필드는 저장하지 않는다(app.js가 재계산)
    return out


def load_feed(path: Path):
    suffix = path.suffix.lower()
    if suffix == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as f:
            rows = list(csv.DictReader(f))
        return [normalize_item(r) for r in rows]
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data, dict):
        for key in ("items", "PICKING_ITEMS", "products", "data"):
            if isinstance(data.get(key), list):
                data = data[key]
                break
        else:
            raise ValueError("JSON 피드는 배열이거나 {items: [...]} 형식이어야 합니다.")
    if not isinstance(data, list):
        raise ValueError("JSON 피드는 배열이어야 합니다.")
    return [normalize_item(r) for r in data]


# ------------------------------------------------------------------
# 검증
# ------------------------------------------------------------------
def validate(items: list, cfg: dict, strict_mix: bool = False):
    errors: list[str] = []
    warnings: list[str] = []

    platforms = [p for p in cfg.get("platforms", []) if p != "all"]
    categories = [c for c in cfg.get("categories", []) if c != "all"]

    if not isinstance(items, list) or not items:
        errors.append("상품 목록이 비어 있거나 배열이 아닙니다.")
        return errors, warnings, {}

    seen = {}
    seen_aff = {}
    seen_img = {}
    cat_counts = {}
    recalculated = {}

    for i, it in enumerate(items):
        label = it.get("id") or f"index#{i}"
        if not isinstance(it, dict):
            errors.append(f"[{label}] 항목이 객체가 아닙니다.")
            continue

        # 필수 필드
        missing = [f for f in REQUIRED_FIELDS if f not in it or it[f] in (None, "")]
        if missing:
            errors.append(f"[{label}] 필수 필드 누락: {', '.join(missing)}")

        # 중복 ID
        iid = it.get("id")
        if iid:
            if iid in seen:
                errors.append(f"[{iid}] 중복 ID (index {seen[iid]} & {i})")
            seen[iid] = i

        # 코드값
        if it.get("platform") and platforms and it["platform"] not in platforms:
            errors.append(f"[{label}] 알 수 없는 platform: {it['platform']!r}")
        if it.get("category") and categories and it["category"] not in categories:
            errors.append(f"[{label}] 알 수 없는 category: {it['category']!r}")
        if it.get("art") and it["art"] not in KNOWN_ARTS:
            errors.append(f"[{label}] 알 수 없는 art: {it['art']!r}")
        if it.get("tone") and it["tone"] not in KNOWN_TONES:
            warnings.append(f"[{label}] 알 수 없는 tone: {it['tone']!r}")

        # 가격 · 할인율 재계산
        op = it.get("originalPrice")
        sp = it.get("salePrice")
        if not isinstance(op, (int, float)) or not isinstance(sp, (int, float)):
            errors.append(f"[{label}] originalPrice / salePrice 가 숫자가 아닙니다.")
        else:
            if op <= 0 or sp <= 0:
                errors.append(f"[{label}] 가격은 0보다 커야 합니다. (정가 {op}, 할인가 {sp})")
            if sp > op:
                errors.append(f"[{label}] salePrice({sp}) > originalPrice({op})")
            elif op > 0:
                disc = round((1 - sp / op) * 100)
                save = op - sp
                recalculated[label] = {"discountPct": disc, "saveAmount": save}
                if "discountPct" in it and it["discountPct"] != disc:
                    errors.append(
                        f"[{label}] discountPct 불일치: 입력 {it['discountPct']} ≠ 재계산 {disc}"
                    )
                if "saveAmount" in it and it["saveAmount"] != save:
                    errors.append(
                        f"[{label}] saveAmount 불일치: 입력 {it['saveAmount']} ≠ 재계산 {save}"
                    )

        # 가격 추이 (있는 상품만 검증 — 추이는 실제로 수집된 상품에만 넣는다)
        hist = it.get("priceHistory")
        if hist is not None:
            if not isinstance(hist, list) or len(hist) < 2:
                errors.append(f"[{label}] priceHistory 는 2개 이상의 숫자 배열이어야 합니다.")
            elif any(not isinstance(x, (int, float)) or x <= 0 for x in hist):
                errors.append(f"[{label}] priceHistory 에 유효하지 않은 값이 있습니다.")

        # 상품 사진 URL (쇼핑몰 공식 이미지 호스트만 허용)
        img = it.get("image") or ""
        if img:
            if not IMAGE_URL_RE.match(str(img)):
                errors.append(f"[{label}] image 가 https URL 형식이 아닙니다: {str(img)[:80]}")
            else:
                from urllib.parse import urlparse

                host = (urlparse(str(img)).hostname or "").lower()
                if not any(host == h or host.endswith("." + h) for h in IMAGE_HOSTS):
                    errors.append(f"[{label}] image 허용되지 않은 이미지 호스트: {host}")
        if img:
            if img in seen_img:
                errors.append(f"[{label}] 중복 image (index {seen_img[img]} & {i})")
            seen_img[img] = i

        # 실제 제휴 트래킹 링크 검증
        au = it.get("affiliateUrl") or ""
        if au:
            if not str(au).startswith(AFFILIATE_PREFIXES):
                errors.append(f"[{label}] affiliateUrl 이 허용된 제휴 링크 형식이 아닙니다: {au[:60]}")
            if "click.linkprice.com" in str(au) and "a=A100713321" not in str(au):
                errors.append(f"[{label}] 링크프라이스 링크에 계정 코드(a=A100713321)가 없습니다.")
            if "link.ohou.se/@ohouse/affiliate" in str(au) and "ad_group=23311886" not in str(au):
                errors.append(f"[{label}] 오늘의집 큐레이터 링크에 회원번호(ad_group=23311886)가 없습니다.")
            if "click.linkprice.com" in str(au) and "m=tossshop" in str(au) and "tu=https%3A%2F%2Ftoss.shopping%2Ft%2F" not in str(au):
                errors.append(f"[{label}] 토스쇼핑 딥링크의 상품 URL(tu=)이 올바르지 않습니다.")
            if str(au).startswith("https://link.coupang.com/a/") and not re.match(r"^https://link\.coupang\.com/a/[A-Za-z0-9]+$", str(au)):
                errors.append(f"[{label}] 쿠팡 파트너스 간편링크 URL이 변형되었습니다(원문 그대로 보존해야 함): {au}")
            if au in seen_aff:
                errors.append(f"[{label}] 중복 affiliateUrl (index {seen_aff[au]} & {i})")
            seen_aff[au] = i
        if it.get("verifiedToday") is not True:
            errors.append(f"[{label}] verifiedToday 가 true 가 아닙니다.")

        # 5개 사업 분리 — 옥돌·리치사주 문자열 혼입 금지
        blob = json.dumps(it, ensure_ascii=False).lower()
        for bad in FORBIDDEN_WORDS:
            if bad.lower() in blob:
                errors.append(f"[{label}] 5개 사업 분리 위반 문자열 포함: {bad}")

        # 수집 시각
        ca = it.get("collectedAt") or ""
        if ca and not re.match(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}", str(ca)):
            errors.append(f"[{label}] collectedAt 형식이 ISO 8601 이 아닙니다: {ca!r}")

        # 카테고리 집계
        c = it.get("category")
        if c:
            cat_counts[c] = cat_counts.get(c, 0) + 1

    # 카테고리 비중 대조
    total = len(items)
    mix = []
    target_total = sum(t["target"] for t in cfg.get("targetMix", []))
    cid_by_label = {}
    # config categories의 label을 알기 위해 원문에서 재추출
    return errors, warnings, {
        "total": total,
        "categoryCounts": cat_counts,
        "recalculated": recalculated,
    }


def check_images_http(items: list, timeout: float = 12.0):
    """--check-images: 각 상품 image URL을 실제로 요청해 200·이미지 응답인지 확인한다.
    일부 호스트(롯데하이마트 static*.e-himart.co.kr)는 데이터센터 IP를 403으로 막으므로,
    403·타임아웃은 오류가 아니라 경고로 보고한다."""
    from urllib import request as _req
    from urllib.error import HTTPError, URLError

    warnings: list[str] = []
    ok = 0
    ua = (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0 Safari/537.36"
    )
    for it in items:
        url = it.get("image") or ""
        label = it.get("id") or "?"
        if not url:
            continue
        try:
            req = _req.Request(url, headers={"User-Agent": ua})
            with _req.urlopen(req, timeout=timeout) as res:
                ctype = (res.headers.get("Content-Type") or "").split(";")[0].strip().lower()
                if res.status == 200 and ctype.startswith("image/"):
                    ok += 1
                else:
                    warnings.append(f"[{label}] image 응답 확인 필요: HTTP {res.status} {ctype or 'unknown'}")
        except HTTPError as e:
            if e.code in (403, 429):
                warnings.append(f"[{label}] image HTTP {e.code} (데이터센터 IP 차단 가능성 — 브라우저 로드 확인 필요)")
            else:
                warnings.append(f"[{label}] image HTTP {e.code}")
        except (URLError, TimeoutError, OSError) as e:
            warnings.append(f"[{label}] image 요청 실패: {e}")
    print(f"[이미지 HTTP 확인] 200 OK {ok}/{len(items)}건")
    return warnings


def build_mix_report(items: list, cfg: dict):
    """카테고리 비중 보고 (label 기준). config.js의 categories/categoryLabels 사용."""
    text = CONFIG_JS.read_text(encoding="utf-8")
    label_map = {}
    cm = re.search(r"\n\s*categories:\s*\[(.*?)\n\s*\],", text, re.S)
    if cm:
        for m in re.finditer(r'id:\s*"([^"]+)",\s*label:\s*"([^"]+)"', cm.group(1)):
            if m.group(1) != "all":
                label_map[m.group(1)] = m.group(2)
    counts = {}
    for it in items:
        c = it.get("category")
        counts[c] = counts.get(c, 0) + 1
    total = len(items) or 1
    report = []
    for t in cfg.get("targetMix", []):
        label = t["label"]
        cid = next((k for k, v in label_map.items() if v == label), None)
        count = counts.get(cid, 0)
        pct = round(count / total * 100, 1)
        target = t["target"]
        target_share = round(target / sum(x["target"] for x in cfg["targetMix"]) * 100, 1) if cfg["targetMix"] else 0
        report.append(
            {
                "id": cid,
                "label": label,
                "count": count,
                "sharePct": pct,
                "target": target,
                "targetSharePct": target_share,
                "deficit": max(0, target - count),
                "shareGapPct": round(pct - target_share, 1),
            }
        )
    return report


# ------------------------------------------------------------------
# 출력
# ------------------------------------------------------------------
def dump_items_js(items: list) -> str:
    clean = []
    for it in items:
        o = {k: it[k] for k in REQUIRED_FIELDS if k in it}
        clean.append(o)
    body = json.dumps(clean, ensure_ascii=False, indent=2)
    return ITEMS_HEADER + "window.PICKING_ITEMS = " + body + ";\n"


def print_report(items, errors, warnings, stats, mix_report, args):
    print("=" * 62)
    print(" PICKING SHOP · 피킹샵 — 상품 피드 검증")
    print("=" * 62)
    print(f" 상품 수: {stats.get('total', len(items))}개")
    print(f" 오류: {len(errors)}건 · 경고: {len(warnings)}건")
    if errors:
        print("\n[오류]")
        for e in errors:
            print("  ✗", e)
    if warnings:
        print("\n[경고]")
        for w in warnings:
            print("  !", w)

    if mix_report:
        print("\n[카테고리 비중 — 목표 500+ 구성]")
        print(f"  {'카테고리':<10} {'현재':>5} {'비중':>7}   {'목표':>5} {'목표비중':>8}  {'부족':>5}")
        for r in mix_report:
            print(
                f"  {r['label']:<10} {r['count']:>4}개 {r['sharePct']:>6.1f}%   "
                f"{r['target']:>4}개 {r['targetSharePct']:>7.1f}%  {r['deficit']:>4}개"
            )

    rec = stats.get("recalculated") or {}
    if rec and args.show_recalc:
        print("\n[할인율 재계산 미리보기 — 상위 5개]")
        for iid, v in list(rec.items())[:5]:
            print(f"  {iid}: 할인율 {v['discountPct']}% · 할인 금액 {v['saveAmount']:,}원")

    print("\n결과:", "통과 (오류 0건)" if not errors else f"실패 (오류 {len(errors)}건)")
    print("=" * 62)


def main(argv=None):
    ap = argparse.ArgumentParser(description="PICKING SHOP 상품 피드 검증·변환")
    ap.add_argument("--from", dest="src", help="변환할 입력 피드 (.json / .csv)")
    ap.add_argument("--out", dest="out", help="변환 결과를 저장할 경로 (기본 data/items.js)")
    ap.add_argument("--write", action="store_true", help="--from 변환 결과를 --out 경로에 저장")
    ap.add_argument("--strict-mix", action="store_true", help="카테고리 목표 비중 미달 시 실패 처리")
    ap.add_argument("--json", action="store_true", help="결과를 JSON으로 출력")
    ap.add_argument("--show-recalc", action="store_true", help="할인율 재계산 예시 출력")
    ap.add_argument("--check-images", action="store_true", help="상품 사진 URL을 실제로 요청해 응답 확인(느림)")
    args = ap.parse_args(argv)

    cfg = load_config()

    if args.src:
        feed_path = Path(args.src)
        if not feed_path.is_absolute():
            feed_path = Path.cwd() / feed_path
        items = load_feed(feed_path)
        errors, warnings, stats = validate(items, cfg, args.strict_mix)
        out_text = dump_items_js(items)
        if args.write:
            out_path = Path(args.out) if args.out else ITEMS_JS
            if not out_path.is_absolute():
                out_path = Path.cwd() / out_path
            out_path.write_text(out_text, encoding="utf-8")
            print(f"[저장] {out_path} ({len(items)}개)")
        elif args.out:
            out_path = Path(args.out)
            out_path.write_text(out_text, encoding="utf-8")
            print(f"[저장] {out_path} ({len(items)}개)")
        else:
            print(out_text)
    else:
        items = load_items_js()
        errors, warnings, stats = validate(items, cfg, args.strict_mix)

    mix_report = build_mix_report(items, cfg)
    if args.check_images:
        warnings.extend(check_images_http(items))
    mix_deficits = [r for r in mix_report if r["deficit"] > 0]
    if mix_deficits:
        warnings.append(
            "카테고리 목표 비중 미달: "
            + ", ".join(f"{r['label']} {r['count']}/{r['target']}" for r in mix_deficits)
        )
        if args.strict_mix:
            errors.append("--strict-mix: 카테고리 목표 비중을 충족하지 못했습니다.")

    if args.json:
        print(
            json.dumps(
                {
                    "ok": not errors,
                    "total": len(items),
                    "errors": errors,
                    "warnings": warnings,
                    "categories": mix_report,
                },
                ensure_ascii=False,
                indent=2,
            )
        )
    else:
        print_report(items, errors, warnings, stats, mix_report, args)
    return 0 if not errors else 1


if __name__ == "__main__":
    sys.exit(main())
