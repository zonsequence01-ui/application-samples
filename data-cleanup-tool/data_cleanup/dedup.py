"""去重複：完全相同的資料自動合併，疑似同一人的資料保留並列入人工確認。"""
from __future__ import annotations

from difflib import SequenceMatcher

from .normalize import FIELDS

# 台灣常見的異體字。比對時視為同一個字，輸出仍保留原字。
VARIANTS = str.maketrans({
    "臺": "台", "峯": "峰", "啓": "啟", "羣": "群", "爲": "為", "衞": "衛", "喆": "哲",
})


def name_key(s: str) -> str:
    return str(s or "").translate(VARIANTS).casefold()


def similarity(a: str, b: str) -> float:
    a, b = name_key(a), name_key(b)
    if not a or not b:
        return 0.0
    return SequenceMatcher(None, a, b).ratio()


def edit_distance(a: str, b: str) -> int:
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def phone_distance(a: str, b: str) -> int:
    a = "".join(ch for ch in str(a) if ch.isdigit())
    b = "".join(ch for ch in str(b) if ch.isdigit())
    if not a or not b:
        return 99
    return edit_distance(a, b)


def exact_key(r: dict):
    name = name_key(r["姓名"])
    if not name:
        return None
    return (name, r["電話"], r["Email"], r["縣市"], r["地址"])


def is_repeat(a: dict, b: dict) -> str:
    """自動合併的條件。姓名必須相同（只有異體字差異也算相同）。"""
    if not a["姓名"] or name_key(a["姓名"]) != name_key(b["姓名"]):
        return ""
    if a["電話"] and a["電話"] == b["電話"]:
        return "姓名與電話相同"
    if a["Email"] and a["Email"] == b["Email"] and (not a["電話"] or not b["電話"]):
        return "姓名與 Email 相同"
    return ""


def compatible(a: dict, b: dict) -> bool:
    """兩邊都有填而內容不同的 Email 或地址，不自動合併，交給人工看。"""
    for f in ("Email", "縣市", "地址"):
        if a[f] and b[f] and a[f] != b[f]:
            return False
    return True


def fuzzy_reason(a: dict, b: dict, threshold: float = 0.6) -> str:
    sim = similarity(a["姓名"], b["姓名"])
    same_name = name_key(a["姓名"]) == name_key(b["姓名"]) and bool(a["姓名"])
    same_phone = bool(a["電話"]) and a["電話"] == b["電話"]
    same_email = bool(a["Email"]) and a["Email"] == b["Email"]
    same_addr = bool(a["地址"]) and a["地址"] == b["地址"] and a["縣市"] == b["縣市"]
    if same_name and same_phone:
        return "姓名與電話相同，但 Email 或地址不同"
    if same_phone:
        return "電話相同，姓名相近" if sim >= threshold else "電話相同，姓名不同（可能是家人共用）"
    if same_email:
        return "Email 相同，電話或姓名不同"
    if same_name:
        dist = phone_distance(a["電話"], b["電話"])
        if dist <= 2:
            return f"姓名相同，電話只差 {dist} 碼"
        if same_addr:
            return "姓名與地址相同，電話不同"
        return "姓名相同，電話不同"
    if sim >= threshold and same_addr:
        return "姓名相近，地址相同"
    if sim >= 0.75 and phone_distance(a["電話"], b["電話"]) <= 1:
        return "姓名相近，電話只差 1 碼"
    return ""


def num(v):
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else 0


def deduplicate(records: list[dict], threshold: float = 0.6):
    """
    1. 姓名與電話相同、其餘聯絡資料不衝突：自動合併成一位客戶，消費金額加總，來店日期取最近一次。
    2. 其餘疑似重複：兩筆都保留，成對寫進重複確認表。
    """
    merged: list[dict] = []
    log = []
    for r in records:
        target = None
        for m in merged:
            reason = is_repeat(m, r)
            if reason and compatible(m, r):
                target = m
                break
        if target is None:
            m = dict(r)
            m["_來源清單"] = [r["_來源"]]
            m["_金額清單"] = [r["消費金額"]]
            merged.append(m)
            continue
        filled = [f for f in FIELDS if not target[f] and r[f]]
        for f in filled:
            target[f] = r[f]
        old, new = target["來店日期"], r["來店日期"]
        if new and (not old or (not isinstance(new, str) and (isinstance(old, str) or new > old))):
            target["來店日期"] = new
        target["_金額清單"].append(r["消費金額"])
        amounts = [a for a in target["_金額清單"] if isinstance(a, (int, float))]
        bad = [a for a in target["_金額清單"] if isinstance(a, str) and a]
        if bad:
            target["消費金額"] = bad[0]
        else:
            target["消費金額"] = sum(amounts) if amounts else None
        target["_來源清單"].append(r["_來源"])
        target["待確認"] = "；".join(dict.fromkeys(x for x in (target["待確認"] + "；" + r["待確認"]).split("；") if x))
        log.append({
            "保留資料": target["_來源清單"][0],
            "合併資料": r["_來源"],
            "姓名": r["姓名"],
            "依據": "整理後內容完全相同" if exact_key(target) == exact_key(r) and not filled else reason,
        })

    # 自動合併後，若某些欄位已補齊，移除對應的「缺少」提醒
    for m in merged:
        issues = [x for x in m["待確認"].split("；") if x]
        if m["電話"]:
            issues = [x for x in issues if x != "缺少電話"]
        m["待確認"] = "；".join(issues)

    for i, m in enumerate(merged, 1):
        m["客戶編號"] = f"C{i:04d}"

    review = []
    for i in range(len(merged)):
        for j in range(i + 1, len(merged)):
            a, b = merged[i], merged[j]
            reason = fuzzy_reason(a, b, threshold)
            if reason:
                review.append({
                    "客戶甲": a["客戶編號"], "姓名甲": a["姓名"], "電話甲": a["電話"], "Email 甲": a["Email"],
                    "客戶乙": b["客戶編號"], "姓名乙": b["姓名"], "電話乙": b["電話"], "Email 乙": b["Email"],
                    "姓名相似度": round(similarity(a["姓名"], b["姓名"]), 3),
                    "疑似原因": reason,
                    "來源甲": "、".join(a["_來源清單"]),
                    "來源乙": "、".join(b["_來源清單"]),
                    "處理結果": "",
                })
    return merged, log, review
