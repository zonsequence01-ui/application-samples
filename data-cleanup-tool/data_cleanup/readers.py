"""讀取 Excel 與 CSV，自動判斷編碼、分隔符號和表頭位置。"""
from __future__ import annotations

import csv
import io
from dataclasses import dataclass, field
from pathlib import Path

import pandas as pd

from .normalize import clean_text, map_header, to_text

SUPPORTED = {".csv", ".xlsx", ".xlsm"}


@dataclass
class ReadResult:
    file: str
    kind: str
    records: list = field(default_factory=list)
    mapping: dict = field(default_factory=dict)
    ignored: list = field(default_factory=list)
    conflicts: list = field(default_factory=list)


def decode_bytes(data: bytes) -> tuple[str, str]:
    """依序嘗試 UTF-8（含 BOM）、UTF-16（有 BOM 時）、Big5 與 Windows 的 cp950。"""
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        return data.decode("utf-16"), "UTF-16"
    for enc, label in (("utf-8-sig", "UTF-8"), ("big5", "Big5"), ("cp950", "Big5")):
        try:
            return data.decode(enc), label
        except UnicodeDecodeError:
            continue
    raise ValueError("無法判斷檔案編碼，請另存成 UTF-8 或 Big5 的 CSV")


def collect_files(paths) -> list[Path]:
    files = []
    for p in map(Path, paths):
        if p.is_dir():
            files.extend(sorted(x for x in p.iterdir() if x.is_file() and x.suffix.lower() in SUPPORTED and not x.name.startswith("~$")))
        elif p.is_file():
            if p.suffix.lower() not in SUPPORTED:
                raise ValueError(f"不支援的檔案格式：{p.name}")
            files.append(p)
        else:
            raise FileNotFoundError(f"找不到檔案：{p}")
    if not files:
        raise ValueError("沒有可讀取的 Excel 或 CSV 檔案")
    return files


def read_rows(path: Path):
    """回傳 (種類, 列清單)。每一列保留原始內容。"""
    if path.suffix.lower() == ".csv":
        text, enc = decode_bytes(path.read_bytes())
        sample = text[:4096]
        try:
            dialect = csv.Sniffer().sniff(sample, delimiters=",\t;")
            delim = dialect.delimiter
        except csv.Error:
            delim = ","
        rows = list(csv.reader(io.StringIO(text, newline=""), delimiter=delim))
        return f"CSV（{enc}）", rows
    # 全部當文字讀，避免電話開頭的 0 或日期型態被二次轉換；日期與數字在下一步處理
    book = pd.read_excel(path, sheet_name=0, header=None, dtype=object, keep_default_na=False)
    return "Excel", book.values.tolist()


def read_file(path) -> ReadResult:
    path = Path(path)
    kind, rows = read_rows(path)
    header_idx = None
    for i, row in enumerate(rows[:20]):
        hits = sum(1 for c in row if map_header(c))
        if hits >= 2:
            header_idx = i
            break
    if header_idx is None:
        raise ValueError(f"{path.name}：前 20 列找不到可辨識的表頭（至少需要兩個已知欄位）")
    res = ReadResult(file=path.name, kind=kind)
    cols = {}
    for c, h in enumerate(rows[header_idx]):
        f = map_header(h)
        if f and f not in cols.values():
            cols[c] = f
            res.mapping[clean_text(h)] = f
        elif clean_text(h):
            res.ignored.append(clean_text(h))
    for i in range(header_idx + 1, len(rows)):
        row = rows[i]
        if not any(clean_text(v) for v in row if not isinstance(v, (list, dict))):
            continue
        first = clean_text(next((v for v in row if clean_text(v)), ""))
        if first in {"合計", "總計", "小計"}:
            continue
        rec = {f: (row[c] if c < len(row) else "") for c, f in cols.items()}
        rec["_來源"] = f"{path.name} 第 {i + 1} 列"
        res.records.append(rec)
    return res
