"""重新產生示範用的輸入檔與虛構列表網站。"""
from __future__ import annotations

import csv
import html
from datetime import datetime
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Font

ROOT = Path(__file__).resolve().parent

# 全部是虛構資料
TAIPEI = [
    ["禾安茶莊　台北門市客戶名冊", "", "", "", "", "", "", ""],
    ["客戶姓名", "聯絡電話", "電子信箱", "通訊地址", "消費日期", "消費金額", "付款方式", ""],
    ["林雅婷", "0912-345-601", "Yating.Lin@example.com", "台北市大安區和平東路二段 118 號", "115/01/05", "NT$1,280", "現金", ""],
    ["陳志明", "0922 333 602", "zhiming.chen@example.com", "新北市板橋區文化路一段 56 號", "115/01/08", "860", "刷卡", ""],
    ["黃淑芬", "（０２）２３４５－６０３３", "", "臺北市中正區羅斯福路一段 7 號", "民國 115 年 1 月 12 日", "2,450", "現金", ""],
    ["王建宏先生", "0933-444-604", "jianhong@example.com", "台北市信義區松仁路 20 號", "115/02/30", "640", "現金", ""],
    ["張　美玲", "0945-555-605", "meiling.chang@", "桃園市桃園區中正路 321 號", "115/01/20", "1,020", "刷卡", ""],
    ["劉冠廷", "+886 955 666 606", "guanting@example.com", "新北市新店區北新路三段 88 號", "115/01/22", "750", "現金", ""],
    ["吳佩珊", "0966-777-607", "peishan.wu@example.com", "台北市內湖區成功路四段 12 號", "115/01/25", "3,180", "刷卡", ""],
    ["蔡宗翰", "0977-888-608", "", "台北市松山區民生東路四段 9 號", "115/02/02", "480", "現金", ""],
    ["", "", "", "", "", "", "", ""],
    ["許家豪", "0988-999-609", "jiahao.hsu@example.com", "基隆市仁愛區愛三路 15 號", "115/02/06", "920", "現金", ""],
    ["合計", "", "", "", "", "11,900", "", ""],
]

TAICHUNG = [
    ["Customer Name", "Mobile", "E-mail", "City", "Address", "Order Date", "Amount"],
    ["林雅婷", "０９１２３４５６０１", "yating.lin@example.com", "臺北市", "大安區和平東路二段118號", "2026-02-14", "640"],
    ["楊淑惠", "0911-234-610", "shuhui.yang@example.com", "台中", "西區台灣大道二段 300 號", "2026/01/11", "$1,560"],
    ["鄭宇軒", "886912111611", "yuxuan@example.com", "臺中市", "北區三民路三段 45 號", "20260115", "380"],
    ["謝佳蓉", "0905 222 612", "jiarong@example.com", "彰化縣", "彰化市中山路二段 18 號", "2026-01-18", "2,200"],
    ["陳志明", "0922-333-603", "zhiming.chen@example.com", "新北市", "板橋區文化路一段56號", "2026-02-01", "520"],
    ["郭文傑", "0918-333-613", "", "南投縣", "草屯鎮中正路 66 號", "下個月", "700"],
    ["洪靜宜", "0925 444 614", "jingyi.hong@example.com", "台中市", "南屯區公益路二段 101 號", "2026-02-03", "1,340"],
    ["吳佩珊", "0966777607", "peishan.wu@example.com", "臺北市", "內湖區成功路四段 12 號", "2026-02-10", "300"],
    ["曾俊傑", "", "junjie@example.com", "台中市", "西屯區文心路三段 27 號", "2026-02-16", "無"],
]

KAOHSIUNG = [
    ["會員姓名", "手機", "Email", "縣市", "地址", "來店日期", "金額"],
    ["蘇怡安", 933000615, "yian.su@example.com", "高雄市", "前金區中正四路 211 號", datetime(2026, 1, 9), 1180],
    ["呂宗翰", "(07) 234-6166", "", "高雄市", "左營區博愛二路 366 號", "1150114", "NT$ 2,000"],
    ["林雅婷小姐", "0912345601", "", "臺北市", "", datetime(2026, 2, 20), 480],
    ["黃淑吩", "02 2345 6033", "", "台北市", "中正區羅斯福路一段7號", "115/02/04", 560],
    ["潘冠宇", "0955-121-617", "guanyu.pan@example.com", "屏東縣", "屏東市自由路 33 號", datetime(2026, 2, 5), 900],
    ["謝佳蓉", "0905-222-612", "jiarong@example.com", "彰化縣", "彰化市中山路二段18號", datetime(2026, 2, 5), 360],
    ["葉家瑋", "0913 555 618", "jiawei@example.com", "台南市", "中西區民族路二段 70 號", "115010218", 450],
    ["劉冠廷", "0955-666-606", "", "新北市", "新店區北新路三段88號", datetime(2026, 2, 8), 620],
    ["周雅婷", "0912-345-601", "", "臺北市", "大安區和平東路二段 118 號", datetime(2026, 2, 11), 300],
    ["許家豪", "0988-999-609", "jiahao.hsu@example.com", "基隆市", "仁愛區愛三路 15 號", "115/02/06", 920],
    ["楊淑惠", "0911 234 610", "shuhui.yang@example.com", "高雄市", "鼓山區博愛二路 8 號", datetime(2026, 2, 22), 780],
    ["鐘　啟文", "0987-000-619", "qiwen@example.com", "臺南市", "東區中華東路一段 25 號", datetime(2026, 2, 25), 1050],
]

LISTINGS = [
    ("H01", "禾安茶莊 永康店", "直營門市", "臺北市大安區永康街 32 號", "02-2345-7001", "週一至週日 10:00–20:00", "115/01/05", "NT$ 280"),
    ("H02", "禾安茶莊 板橋店", "直營門市", "新北市板橋區府中路 15 號", "(02)2345-7002", "週二至週日 11:00–19:30", "115/01/08", "NT$ 280"),
    ("H03", "鹿野山房", "合作據點", "台東縣鹿野鄉中華路 88 號", "089-345-703", "週四至週一 09:00–17:00", "2026-01-12", "NT$ 450"),
    ("H04", "禾安茶莊 台中店", "直營門市", "臺中市西區美村路一段 120 號", "+886 4 2345 7704", "週一至週日 10:30–20:30", "115年1月15日", "NT$ 300"),
    ("H05", "梅山青嵐茶園", "合作據點", "嘉義縣梅山鄉太平村 18 號", "05-250-7705", "週五至週日 09:00–16:00", "2026/01/20", "NT$ 600"),
    ("H06", "南街烘焙", "合作據點", "台南市中西區南門路 46 號", "06-223-7706", "週三至週日 12:00–19:00", "115/01/24", "NT$ 180"),
    ("H07", "禾安茶莊 高雄店", "直營門市", "高雄市前金區中山二路 88 號", "07-241-7707", "週一至週日 11:00–21:00", "115/02/01", "NT$ 300"),
    ("H08", "霧峰選物所", "季節快閃", "臺中市霧峰區中正路 736 號", "0912-000-708", "週六、週日 10:00–17:00", "2026-02-07", "NT$ 350"),
    ("H09", "坪林茶席", "合作據點", "新北市坪林區水德街 21 號", "02-2665-7709", "週三至週一 09:30–17:30", "115/02/14", "NT$ 400"),
    ("H01", "禾安茶莊 永康店", "直營門市", "臺北市大安區永康街 32 號", "02-2345-7001", "週一至週日 10:00–20:00", "115/01/05", "NT$ 280"),
]


def write_csv(path, rows, enc):
    with open(path, "w", encoding=enc, newline="") as f:
        csv.writer(f).writerows(rows)


def page(title, body):
    return f"""<!doctype html>
<html lang="zh-Hant" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}｜禾安茶莊</title>
<link rel="icon" href="../../favicon.ico" sizes="any">
<link rel="stylesheet" href="site.css">
</head>
<body>
<header><div class="bar"><a class="brand" href="{{ROOT}}index.html">禾安茶莊</a><span>示範作品｜虛構品牌</span><span>製作：ZØN</span></div></header>
<main>{body}</main>
<footer>示範作品｜虛構品牌　頁面上的店家、地址與電話都是虛構的。　製作：ZØN　<a href="{{ROOT}}../index.html">回到資料整理示範</a></footer>
</body>
</html>
"""


def make_site(site):
    site.mkdir(parents=True, exist_ok=True)
    (site / "internal").mkdir(exist_ok=True)
    names = ["index.html", "second.html", "third.html"]
    chunks = [LISTINGS[:4], LISTINGS[4:7], LISTINGS[7:]]

    def card(x):
        e = [html.escape(v) for v in x]
        return (f'<article class="listing" data-id="{e[0]}" id="{e[0]}"><p class="category">{e[2]}</p>'
                f'<h2>{e[1]}</h2><dl><div><dt>地址</dt><dd class="address">{e[3]}</dd></div>'
                f'<div><dt>電話</dt><dd class="phone">{e[4]}</dd></div>'
                f'<div><dt>營業時間</dt><dd class="hours">{e[5]}</dd></div>'
                f'<div><dt>上架日期</dt><dd class="listed">{e[6]}</dd></div>'
                f'<div><dt>茶葉價格</dt><dd class="price">{e[7]} 起</dd></div></dl></article>')

    for i, (name, chunk) in enumerate(zip(names, chunks)):
        nav = '<nav aria-label="分頁">'
        if i:
            nav += f'<a href="{names[i-1]}">上一頁</a>'
        nav += f'<span>第 {i+1} 頁，共 {len(names)} 頁</span>'
        if i < len(names) - 1:
            nav += f'<a rel="next" href="{names[i+1]}">下一頁</a>'
        nav += "</nav>"
        body = (f'<h1>禾安茶莊合作據點</h1><p class="intro">直營門市、合作茶園與季節快閃店。</p>'
                f'<section class="list">{"".join(card(x) for x in chunk)}</section>{nav}'
                '<p class="extra"><a data-crawl href="internal/staff.html">內部排班表</a>（robots.txt 不允許抓取）</p>')
        (site / name).write_text(page("合作據點", body).replace("{ROOT}", ""), encoding="utf-8")
    internal = page("內部排班表", '<h1>內部排班表</h1><p>這個資料夾在 robots.txt 中設定為禁止抓取。</p>')
    (site / "internal" / "staff.html").write_text(internal.replace("{ROOT}", "../").replace('href="../../favicon.ico"', 'href="../../../favicon.ico"').replace('href="site.css"', 'href="../site.css"').replace('href="../index.html">回到', 'href="../../index.html">回到'), encoding="utf-8")
    (site / "robots.txt").write_text(
        "User-agent: *\nDisallow: /internal/\nDisallow: /application-samples/data-cleanup-tool/listing-site/internal/\nCrawl-delay: 1\n",
        encoding="utf-8")
    (site / "site.css").write_text("""*{box-sizing:border-box}
body{margin:0;background:#f7f5ef;color:#28312b;font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;font-size:16px;line-height:1.75;line-break:strict}
.bar{max-width:1000px;margin:auto;padding:12px 20px;display:flex;flex-wrap:wrap;gap:8px 24px;align-items:center;justify-content:space-between;font-size:14px}
header{background:#fff;border-bottom:1px solid #dcd8cc}
.brand{font-family:"Noto Serif TC","Songti TC",serif;font-size:22px;font-weight:700;color:#6b3f2a;text-decoration:none}
main{max-width:1000px;margin:auto;padding:40px 20px}
h1{font-family:"Noto Serif TC","Songti TC",serif;font-size:36px;line-height:1.35;margin:0}
.intro{color:#565e56;margin:8px 0 28px}
.list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
article{background:#fff;border:1px solid #dcd8cc;border-radius:6px;padding:22px}
.category{margin:0;color:#6b3f2a;font-size:14px;font-weight:700}
h2{font-size:21px;line-height:1.4;margin:4px 0 14px}
dl{margin:0;display:grid;gap:6px}
dl div{display:grid;grid-template-columns:5em minmax(0,1fr);gap:8px}
dt{color:#565e56}dd{margin:0;overflow-wrap:anywhere}
nav{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:28px}
a{color:#234e70}
nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border:1px solid #8c887a;border-radius:4px;text-decoration:none;background:#fff}
.extra{margin-top:24px;color:#565e56;font-size:15px}
footer{max-width:1000px;margin:auto;padding:20px;border-top:1px solid #dcd8cc;color:#565e56;font-size:14px}
@media(max-width:640px){.list{grid-template-columns:1fr}h1{font-size:29px}}
""", encoding="utf-8")


def main():
    inp = ROOT / "input"
    inp.mkdir(exist_ok=True)
    write_csv(inp / "taipei-store.csv", TAIPEI, "big5")
    write_csv(inp / "taichung-online.csv", TAICHUNG, "utf-8-sig")
    wb = Workbook()
    ws = wb.active
    ws.title = "高雄門市"
    for row in KAOHSIUNG:
        ws.append(row)
        for c in ws[ws.max_row]:
            if isinstance(c.value, datetime):
                c.number_format = "yyyy/mm/dd"
    for c in ws[1]:
        c.font = Font(name="Microsoft JhengHei", bold=True)
    for col, w in zip("ABCDEFG", [16, 22, 28, 12, 36, 16, 12]):
        ws.column_dimensions[col].width = w
    wb.properties.creator = "ZØN"
    wb.properties.lastModifiedBy = "ZØN"
    wb.properties.description = "示範作品｜虛構品牌　製作：ZØN"
    ws.oddHeader.center.text = "示範作品｜虛構品牌　製作：ZØN"
    wb.save(inp / "kaohsiung-store.xlsx")
    make_site(ROOT / "listing-site")


if __name__ == "__main__":
    main()
