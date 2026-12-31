from datetime import date
from pathlib import Path

import pytest
from openpyxl import Workbook, load_workbook

from data_cleanup.cli import main
from data_cleanup.dedup import deduplicate
from data_cleanup.normalize import clean_address, clean_name, clean_phone, clean_text, normalize_record, parse_amount, parse_date
from data_cleanup.pipeline import run
from data_cleanup.readers import decode_bytes, read_file

ROOT = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize("value, expected", [
    ("115/01/05", date(2026, 1, 5)),
    ("１１５／０１／０５", date(2026, 1, 5)),
    ("民國 115 年 1 月 12 日", date(2026, 1, 12)),
    ("1150105", date(2026, 1, 5)),
    ("2026-02-14", date(2026, 2, 14)),
    ("20260115", date(2026, 1, 15)),
    ("2026-02-14 10:30:00", date(2026, 2, 14)),
    ("", None),
])
def test_dates(value, expected):
    assert parse_date(value) == expected


@pytest.mark.parametrize("value", ["115/02/30", "下個月", "2026/13/01"])
def test_invalid_dates_are_kept_and_flagged(value):
    r = normalize_record({"姓名": "林雅婷", "電話": "0912345601", "來店日期": value})
    assert r["來店日期"] == value
    assert "日期無法辨識" in r["待確認"]


@pytest.mark.parametrize("value, expected", [
    ("0912-345-601", "0912345601"),
    ("０９１２　３４５　６０１", "0912345601"),
    ("+886 912 345 601", "0912345601"),
    ("886912345601", "0912345601"),
    (912345601, "0912345601"),
    ("（０２）２３４５－６０３３", "02-23456033"),
    ("(07) 234-6166", "07-2346166"),
    ("089-345-703", "089-345703"),
    ("02-2345-6033 #12", "02-23456033 #12"),
])
def test_phones(value, expected):
    assert clean_phone(value) == (expected, "")


def test_text_names_addresses_amounts():
    assert clean_text("　ＡＢＣ１２３，測試　") == "ABC123，測試"
    assert clean_name("張　美玲")[0] == "張美玲"
    assert clean_name("林雅婷小姐")[0] == "林雅婷"
    assert clean_name("王先生")[0] == "王先生"
    assert clean_address("", "106台北市大安區和平東路 2 號") == ("臺北市", "大安區和平東路2號", "")
    assert clean_address("台中", "西區") == ("臺中市", "西區", "")
    assert parse_amount("ＮＴ＄１，２８０ 元".replace("，", ",")) == 1280
    assert parse_amount("NT$1,280") == 1280
    with pytest.raises(ValueError):
        parse_amount("很多")


def test_encodings_and_headers():
    t = read_file(ROOT / "input/taipei-store.csv")
    assert t.kind == "CSV（Big5）"
    assert len(t.records) == 9  # 不含標題、空白列與合計列
    assert t.mapping["客戶姓名"] == "姓名"
    assert t.ignored == ["付款方式"]
    u = read_file(ROOT / "input/taichung-online.csv")
    assert u.kind == "CSV（UTF-8）"
    assert u.mapping["Mobile"] == "電話"
    assert decode_bytes("姓名,電話".encode("utf-16"))[1] == "UTF-16"


def test_semicolon_csv(tmp_path):
    p = tmp_path / "a.csv"
    p.write_text("姓名;電話\n林雅婷;0912345601\n", encoding="utf-8")
    assert read_file(p).records[0]["電話"] == "0912345601"


def rec(i, **kw):
    r = normalize_record({"姓名": "林雅婷", "電話": "0912345601", **kw})
    r["_來源"] = f"x 第 {i} 列"
    return r


def test_exact_duplicates_merge_and_sum():
    m, log, review = deduplicate([
        rec(1, 消費金額=100, 來店日期="115/01/01"),
        rec(2, 姓名="林　雅婷", 電話="+886912345601", 消費金額=50, 來店日期="115/02/01", Email="a@example.com"),
    ])
    assert len(m) == 1 and len(log) == 1 and not review
    assert m[0]["消費金額"] == 150
    assert m[0]["來店日期"] == date(2026, 2, 1)
    assert m[0]["Email"] == "a@example.com"


def test_fuzzy_duplicates_are_retained_for_review():
    m, log, review = deduplicate([
        rec(1),
        rec(2, 姓名="林雅庭"),
        rec(3, 姓名="陳志明", 電話="0922333600"),
    ])
    assert len(m) == 3 and not log
    assert len(review) == 1
    assert review[0]["疑似原因"] == "電話相同，姓名相近"


@pytest.fixture(scope="module")
def result(tmp_path_factory):
    out = tmp_path_factory.mktemp("out") / "result.xlsx"
    before = {p.name: p.read_bytes() for p in (ROOT / "input").iterdir()}
    r = run([ROOT / "input"], out)
    return r, load_workbook(out), before


def test_sample_output_workbook(result):
    r, wb, before = result
    assert wb.sheetnames == ["整理後客戶", "重複確認", "統計摘要", "合併紀錄"]
    assert r["counts"] == {"輸入筆數": 30, "整理後客戶": 24, "自動合併": 6, "疑似重複": 4, "待確認客戶": 5}
    c = r["counts"]
    assert c["輸入筆數"] == c["整理後客戶"] + c["自動合併"]
    ws = wb["整理後客戶"]
    assert ws.freeze_panes == "A4"
    assert ws.auto_filter.ref.startswith("A3:")
    assert ws["A3"].value == "客戶編號"
    phone = ws["C4"]
    assert isinstance(phone.value, str) and phone.value.startswith("0")
    assert wb["重複確認"].data_validations.count == 1
    assert before == {p.name: p.read_bytes() for p in (ROOT / "input").iterdir()}
    assert r["total"] == 28820


def test_formula_like_text_stays_text(tmp_path):
    p = tmp_path / "a.csv"
    p.write_text('姓名,電話\n=1+1,0912345601\n', encoding="utf-8")
    out = tmp_path / "o.xlsx"
    run([p], out)
    cell = load_workbook(out)["整理後客戶"]["B4"]
    assert cell.value == "=1+1" and cell.data_type == "s"


def test_errors_and_overwrite_protection(tmp_path, capsys):
    p = tmp_path / "bad.xlsx"
    wb = Workbook()
    wb.active.append(["甲", "乙"])
    wb.save(p)
    assert main(["merge", str(p), "-o", str(tmp_path / "o.xlsx")]) == 1
    assert "找不到可辨識的表頭" in capsys.readouterr().err
    x = ROOT / "input/kaohsiung-store.xlsx"
    with pytest.raises(ValueError, match="不能和輸入檔相同"):
        run([x], x)


def test_cli_merge(tmp_path, capsys):
    out = tmp_path / "o.xlsx"
    assert main(["merge", str(ROOT / "input"), "-o", str(out), "--production"]) == 0
    assert out.exists()
    assert "示範作品" not in (load_workbook(out)["整理後客戶"]["A2"].value or "")
