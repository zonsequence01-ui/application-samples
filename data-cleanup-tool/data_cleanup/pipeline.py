"""串起讀取、整理、去重複與匯出。"""
from __future__ import annotations

from collections import Counter
from datetime import date
from pathlib import Path

import pandas as pd

from . import excel
from .dedup import deduplicate
from .normalize import FIELDS, clean_text, normalize_record
from .readers import collect_files, read_file

CLEAN_COLS = ["客戶編號"] + FIELDS + ["合併筆數", "資料來源", "待確認"]
REVIEW_COLS = ["客戶甲", "姓名甲", "電話甲", "Email 甲", "客戶乙", "姓名乙", "電話乙", "Email 乙", "姓名相似度", "疑似原因", "來源甲", "來源乙", "處理結果"]


def plain(v):
    if isinstance(v, date):
        return v
    return v


def run(inputs, output, demo: bool = True, threshold: float = 0.6) -> dict:
    files = collect_files(inputs)
    output = Path(output).resolve()
    if any(f.resolve() == output for f in files):
        raise ValueError("輸出檔不能和輸入檔相同，請換一個輸出檔名")
    reads = [read_file(f) for f in files]
    records = []
    changes = Counter()
    for rd in reads:
        for raw in rd.records:
            n = normalize_record(raw)
            n["_來源"] = raw["_來源"]
            records.append(n)
            for f in FIELDS:
                before = raw.get(f, "")
                after = n[f]
                if f == "來店日期" and isinstance(after, date):
                    after_s = after.isoformat()
                    before_s = before.date().isoformat() if hasattr(before, "date") and not isinstance(before, str) else (before.isoformat() if isinstance(before, date) else str(before or ""))
                else:
                    after_s = "" if after is None else str(after)
                    before_s = "" if before is None else str(before)
                if before_s != after_s and not (before_s in ("", "nan") and after_s == ""):
                    changes[f] += 1

    merged, log, review = deduplicate(records, threshold=threshold)

    # 用 pandas 依縣市統計
    clean_rows = []
    for m in merged:
        clean_rows.append([
            m["客戶編號"], *[m[f] for f in FIELDS], len(m["_來源清單"]),
            "、".join(m["_來源清單"]), m["待確認"],
        ])
    review_rows = [[r[c] for c in REVIEW_COLS] for r in review]

    df = pd.DataFrame(clean_rows, columns=CLEAN_COLS)
    df["金額數值"] = pd.to_numeric(df["消費金額"], errors="coerce").fillna(0)
    df["縣市"] = df["縣市"].replace("", "（未填）")
    by_city = df.groupby("縣市", sort=False).agg(客戶數=("客戶編號", "count"), 消費金額=("金額數值", "sum"))
    by_city = by_city.sort_values(["客戶數", "消費金額"], ascending=False)

    summary = []
    def section(title):
        if summary:
            summary.append(["", "", "", ""])
        summary.append([title, "", "", ""])
    counts = {
        "輸入筆數": len(records),
        "整理後客戶": len(merged),
        "自動合併": len(log),
        "疑似重複": len(review),
        "待確認客戶": sum(1 for m in merged if m["待確認"]),
    }
    section("處理結果")
    for k, note in [
        ("輸入筆數", "所有檔案中的資料列，不含表頭、空白列與合計列"),
        ("整理後客戶", "保留在「整理後客戶」工作表"),
        ("自動合併", "詳見「合併紀錄」工作表"),
        ("疑似重複", "成對列在「重複確認」，兩筆都保留"),
        ("待確認客戶", "缺少欄位或格式無法辨識，保留原文"),
    ]:
        summary.append([k, counts[k], "", note])
    total = int(df["金額數值"].sum()) if len(df) else 0
    summary.append(["消費金額合計", total, "", "重複客戶合併後，消費金額加總"])
    section("輸入檔案")
    summary.append(["檔名", "筆數", "格式", "欄位對照"])
    for rd in reads:
        summary.append([rd.file, len(rd.records), rd.kind, "、".join(f"{a} → {b}" for a, b in rd.mapping.items())])
        if rd.ignored:
            summary.append([rd.file, "", "", "未匯入的欄位：" + "、".join(rd.ignored)])
    section("各欄位修改筆數")
    for f in FIELDS:
        summary.append([f, changes[f], "", ""])
    section("縣市分布")
    summary.append(["縣市", "客戶數", "消費金額", ""])
    for city, row in by_city.iterrows():
        amt = row["消費金額"]
        summary.append([city, int(row["客戶數"]), int(amt) if float(amt).is_integer() else float(amt), ""])

    wb = excel.new_book("客戶資料整理結果", demo)
    excel.add_table(wb, "整理後客戶", CLEAN_COLS, clean_rows, demo=demo, note=f"共 {len(merged)} 位客戶")
    rv = excel.add_table(wb, "重複確認", REVIEW_COLS, review_rows, demo=demo, note=f"共 {len(review)} 組，請在「處理結果」選單標記", )
    excel.add_review_choices(rv, REVIEW_COLS, len(review))
    sm = excel.add_table(wb, "統計摘要", ["項目", "數值", "補充", "說明"], summary, demo=demo)
    sm.auto_filter.ref = None
    from openpyxl.styles import Font, PatternFill
    sections = {"處理結果", "輸入檔案", "各欄位修改筆數", "縣市分布"}
    for row in sm.iter_rows(min_row=4):
        if row[0].value in sections and row[1].value is None:
            for c in row:
                c.fill = PatternFill("solid", fgColor="DCE7EF")
                c.font = Font(name="Microsoft JhengHei", size=11, bold=True, color=excel.BLUE)
        elif row[0].value in ("檔名", "縣市") and row[1].value in ("筆數", "客戶數"):
            for c in row:
                c.font = Font(name="Microsoft JhengHei", size=11, bold=True, color=excel.INK)
    sm.column_dimensions["A"].width = 30
    excel.add_table(wb, "合併紀錄", ["保留資料", "合併資料", "姓名", "依據"],
                    [[x[k] for k in ("保留資料", "合併資料", "姓名", "依據")] for x in log], demo=demo)
    excel.finish(wb, output)
    return {"counts": counts, "clean": df[CLEAN_COLS], "review": review, "merged": log, "reads": reads, "total": total, "summary": summary}
