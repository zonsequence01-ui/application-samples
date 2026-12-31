"""欄位對照與單一欄位的整理。"""
from __future__ import annotations

import math
import re
import unicodedata
from datetime import date, datetime

FIELDS = ["姓名", "電話", "Email", "縣市", "地址", "來店日期", "消費金額"]

# 各分店常見的欄位名稱。新的寫法加在這裡即可。
ALIASES = {
    "姓名": ["姓名", "客戶姓名", "顧客姓名", "顧客", "客戶", "會員姓名", "名字", "name", "customer", "customer_name"],
    "電話": ["電話", "聯絡電話", "手機", "手機號碼", "客戶電話", "電話號碼", "phone", "mobile", "tel"],
    "Email": ["email", "e-mail", "電子郵件", "電子信箱", "信箱", "mail"],
    "縣市": ["縣市", "城市", "地區", "city"],
    "地址": ["地址", "地址資料", "通訊地址", "寄送地址", "address"],
    "來店日期": ["來店日期", "日期", "消費日期", "購買日期", "訂單日期", "建檔日期", "date", "order_date"],
    "消費金額": ["消費金額", "金額", "消費", "總金額", "合計", "amount", "total"],
}

CITIES = [
    "臺北市", "新北市", "基隆市", "桃園市", "新竹市", "新竹縣", "苗栗縣", "臺中市", "彰化縣",
    "南投縣", "雲林縣", "嘉義市", "嘉義縣", "臺南市", "高雄市", "屏東縣", "宜蘭縣",
    "花蓮縣", "臺東縣", "澎湖縣", "金門縣", "連江縣",
]
EMPTY = {"", "n/a", "na", "null", "none", "-", "--", "無", "未填", "nan"}
HONORIFICS = ["小姐", "先生", "女士", "太太"]


def is_blank(v) -> bool:
    return v is None or (isinstance(v, float) and math.isnan(v))


def to_text(v) -> str:
    if is_blank(v):
        return ""
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v)


def clean_text(v) -> str:
    """全形英數與常用符號轉半形，去掉零寬字元，合併連續空白。中文標點保留。"""
    if is_blank(v):
        return ""
    out = []
    for ch in to_text(v):
        code = ord(ch)
        if ch in "　":
            out.append(" ")
        elif ch in "，。、：；？！":
            out.append(ch)
        elif 0xFF01 <= code <= 0xFF5E:
            out.append(chr(code - 0xFEE0))
        elif ch in "\u200b\u200c\u200d\ufeff":
            continue
        else:
            out.append(ch)
    s = re.sub(r"\s+", " ", "".join(out)).strip()
    return "" if s.lower() in EMPTY else s


def header_key(v) -> str:
    return unicodedata.normalize("NFKC", to_text(v)).replace("\ufeff", "").replace(" ", "").replace("_", "").replace("-", "").strip().lower()


LOOKUP = {header_key(a): f for f, names in ALIASES.items() for a in names}


def map_header(v):
    return LOOKUP.get(header_key(v))


def clean_name(v) -> tuple[str, list[str]]:
    """去掉中文字之間的空白，把末尾的稱呼（先生、小姐等）拿掉並回傳原本的稱呼。"""
    s = clean_text(v)
    if re.search(r"[一-鿿]", s):
        s = s.replace(" ", "")
    notes = []
    for h in HONORIFICS:
        # 至少要剩兩個字，保留「王先生」這種只有姓氏的寫法
        if s.endswith(h) and len(s) - len(h) >= 2:
            s = s[: -len(h)]
            notes.append("原資料稱呼：" + h)
            break
    return s, notes


def clean_phone(v) -> tuple[str, str]:
    """回傳 (整理後電話, 問題)。Excel 吃掉開頭 0 的手機號碼會補回 0。"""
    s = clean_text(v)
    if not s:
        return "", "缺少電話"
    ext = ""
    m = re.split(r"#|分機|ext\.?", s, maxsplit=1, flags=re.I)
    if len(m) == 2:
        s, ext = m[0], re.sub(r"\D", "", m[1])
    d = re.sub(r"\D", "", s)
    if d.startswith("00886"):
        d = "0" + d[5:].lstrip("0")
    elif d.startswith("886"):
        d = "0" + d[3:].lstrip("0")
    elif re.fullmatch(r"9\d{8}", d):
        d = "0" + d
    if re.fullmatch(r"09\d{8}", d):
        return d, ""
    if re.fullmatch(r"0[2-8]\d{7,8}", d):
        # 037 苗栗、049 南投、089 臺東等是三碼區碼
        area = 3 if d[:3] in ("037", "049", "082", "089") else 2
        return f"{d[:area]}-{d[area:]}" + (f" #{ext}" if ext else ""), ""
    return s, "電話格式無法辨識"


def clean_email(v) -> tuple[str, str]:
    s = clean_text(v).replace(" ", "").lower()
    if not s:
        return "", ""
    if re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", s):
        return s, ""
    return s, "Email 格式無法辨識"


def parse_date(v):
    """支援西元與民國日期。回傳 datetime.date；空白回傳 None；看不懂就丟出 ValueError。"""
    if is_blank(v) or (isinstance(v, str) and not clean_text(v)):
        return None
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    s = re.sub(r"^民國", "", clean_text(v)).strip()
    s = re.sub(r"[ ]*([年月日])[ ]*", r"\1", s)
    s = re.split(r"[ ](?=\d{1,2}:\d{2})|T", s, maxsplit=1)[0].strip()
    m = re.fullmatch(r"(\d{2,4})[/\-.年](\d{1,2})[/\-.月](\d{1,2})日?", s)
    if m:
        y, mo, d = map(int, m.groups())
    else:
        m = re.fullmatch(r"(\d{4})(\d{2})(\d{2})", s)
        if m:
            y, mo, d = map(int, m.groups())
        else:
            m = re.fullmatch(r"(\d{3})(\d{2})(\d{2})", s)  # 1150105
            if not m:
                raise ValueError(s)
            y, mo, d = map(int, m.groups())
    if y < 1000:
        if not 1 <= y <= 199:
            raise ValueError(s)
        y += 1911
    return date(y, mo, d)


def parse_amount(v):
    s = clean_text(v)
    if not s:
        return None
    t = re.sub(r"(?i)nt\$|ntd|twd|\$|,|，|元|圓", "", s).strip()
    if not re.fullmatch(r"-?\d+(\.\d+)?", t):
        raise ValueError(s)
    n = float(t)
    return int(n) if n.is_integer() else n


def clean_address(city, address) -> tuple[str, str, str]:
    """統一縣市寫法（台 → 臺），地址開頭的郵遞區號與縣市拿掉，回傳 (縣市, 地址, 問題)。"""
    c = clean_text(city).replace(" ", "")
    a = clean_text(address).replace(" ", "")
    a = re.sub(r"^\d{3}(\d{2,3})?(?=[一-鿿])", "", a)
    a = re.sub(r"台(?=[北中南東])", "臺", a)
    c = re.sub(r"台(?=[北中南東])", "臺", c)
    if c and c not in CITIES:
        for full in CITIES:
            if c == full[:-1]:
                # 新竹、嘉義有市也有縣，只有地址能分辨
                matches = [x for x in CITIES if x[:-1] == c]
                if len(matches) == 1:
                    c = full
                break
    found = next((x for x in CITIES if a.startswith(x)), "")
    if found:
        a = a[len(found):]
    if c and found and c != found:
        return c, found + a, "縣市欄與地址的縣市不同"
    return c or found, a, ""


def normalize_record(raw: dict) -> dict:
    """把一筆已對照欄位的資料轉成統一格式。無法辨識的值保留原文，並寫進「待確認」。"""
    issues = []
    name, _ = clean_name(raw.get("姓名"))
    if not name:
        issues.append("缺少姓名")
    phone, p = clean_phone(raw.get("電話"))
    if p:
        issues.append(p)
    email, e = clean_email(raw.get("Email"))
    if e:
        issues.append(e)
    city, address, a = clean_address(raw.get("縣市"), raw.get("地址"))
    if a:
        issues.append(a)
    try:
        day = parse_date(raw.get("來店日期"))
    except ValueError:
        day = clean_text(raw.get("來店日期"))
        issues.append("日期無法辨識：" + day)
    try:
        amount = parse_amount(raw.get("消費金額"))
    except ValueError:
        amount = clean_text(raw.get("消費金額"))
        issues.append("金額無法辨識：" + amount)
    if isinstance(amount, (int, float)) and amount < 0:
        issues.append("金額為負數")
    return {
        "姓名": name, "電話": phone, "Email": email, "縣市": city,
        "地址": address, "來店日期": day, "消費金額": amount,
        "待確認": "；".join(issues),
    }
