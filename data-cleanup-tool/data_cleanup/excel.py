"""輸出有格式的 Excel。"""
from __future__ import annotations

import unicodedata
from datetime import date, datetime
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

NOTICE = "示範作品｜虛構品牌　製作：ZØN"
INK = "24313A"
BLUE = "234E70"
SIDE = Side(style="thin", color="D5DCE0")


def width(v) -> int:
    if v is None:
        return 0
    if isinstance(v, (date, datetime)):
        return 11
    return max((sum(2 if unicodedata.east_asian_width(c) in "WF" else 1 for c in line) for line in str(v).split("\n")), default=0)


def put(cell, value):
    """文字一律存成文字，避免以 = 開頭的內容被 Excel 當成公式。"""
    if value is None or (isinstance(value, float) and value != value):
        value = None
    cell.value = value
    if isinstance(value, str):
        cell.data_type = "s"
        cell.number_format = "@"


def new_book(title: str, demo: bool = True) -> Workbook:
    wb = Workbook()
    wb.remove(wb.active)
    wb.properties.creator = "ZØN"
    wb.properties.lastModifiedBy = "ZØN"
    wb.properties.title = title
    wb.properties.description = NOTICE if demo else ""
    return wb


def add_table(wb: Workbook, title: str, columns: list[str], rows: list[list], heading: str = "", demo: bool = True, note: str = ""):
    ws = wb.create_sheet(title)
    top = heading or title
    ws.append([top])
    ws.cell(1, 1).font = Font(name="Microsoft JhengHei", size=15, bold=True, color=BLUE)
    ws.row_dimensions[1].height = 30
    ws.cell(2, 1).value = "　　".join(x for x in [note, NOTICE if demo else ""] if x)
    ws.cell(2, 1).font = Font(name="Microsoft JhengHei", size=10, color="52616A")
    ws.row_dimensions[2].height = 21
    hr = 3
    for c, name in enumerate(columns, 1):
        cell = ws.cell(hr, c, name)
        cell.font = Font(name="Microsoft JhengHei", size=11, bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor=BLUE)
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = Border(bottom=SIDE)
    ws.row_dimensions[hr].height = 28
    for r, row in enumerate(rows, hr + 1):
        for c, value in enumerate(row, 1):
            cell = ws.cell(r, c)
            put(cell, value)
            cell.font = Font(name="Microsoft JhengHei", size=11, color=INK)
            cell.border = Border(bottom=SIDE)
            name = columns[c - 1]
            horizontal = "left"
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                horizontal = "right"
                cell.number_format = "#,##0"
            if isinstance(value, (date, datetime)):
                cell.number_format = "yyyy/mm/dd"
                horizontal = "center"
            if name == "姓名相似度":
                cell.number_format = "0%"
                horizontal = "center"
            if name in ("客戶編號", "客戶甲", "客戶乙", "縣市", "合併筆數"):
                horizontal = "center"
            cell.alignment = Alignment(horizontal=horizontal, vertical="center", wrap_text=False)
            if (r - hr) % 2 == 0:
                cell.fill = PatternFill("solid", fgColor="F3F6F8")
            if value not in (None, "") and name in ("待確認",):
                cell.fill = PatternFill("solid", fgColor="FBEBD0")
                cell.font = Font(name="Microsoft JhengHei", size=11, color="7A3E0C")
        ws.row_dimensions[r].height = 23
    for c, name in enumerate(columns, 1):
        w = max([width(name) + 2] + [width(row[c - 1]) + 3 for row in rows])
        ws.column_dimensions[get_column_letter(c)].width = min(max(w, 10), 62)
    last = get_column_letter(len(columns))
    ws.auto_filter.ref = f"A{hr}:{last}{hr + max(len(rows), 0)}"
    ws.freeze_panes = "A4"
    ws.sheet_view.showGridLines = False
    ws.sheet_view.zoomScale = 100
    ws.print_title_rows = "$1:$3"
    ws.page_setup.orientation = "landscape"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.oddFooter.center.text = NOTICE if demo else ""
    ws.sheet_properties.tabColor = BLUE
    return ws


def finish(wb: Workbook, path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    wb.active = 0
    wb.save(path)


def add_review_choices(ws, columns, count):
    if not count:
        return
    col = get_column_letter(columns.index("處理結果") + 1)
    dv = DataValidation(type="list", formula1='"同一人，合併,不是同一人，保留"', allow_blank=True)
    dv.error = "請從下拉選單選擇"
    dv.errorTitle = "處理結果"
    ws.add_data_validation(dv)
    dv.add(f"{col}4:{col}{count + 3}")
