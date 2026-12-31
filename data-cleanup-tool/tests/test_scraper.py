from pathlib import Path

import pytest
import requests
from openpyxl import load_workbook

from data_cleanup.cli import main
from data_cleanup.scraper import PoliteScraper, ScrapeError, scrape, serve_folder

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "listing-site"


class Clock:
    def __init__(self):
        self.now = 0.0
        self.sleeps = []

    def time(self):
        return self.now

    def sleep(self, n):
        self.sleeps.append(n)
        self.now += n


def session():
    s = requests.Session()
    s.trust_env = False
    return s


def test_crawl_pages_rate_limit_and_robots():
    clock = Clock()
    with serve_folder(SITE) as base:
        s = PoliteScraper(base + "index.html", delay=0.2, session=session(), sleep=clock.sleep, clock=clock.time)
        items = s.crawl()
    assert len(items) == 9  # 網站上重複列出的 H01 只留一筆
    assert [l[0] for l in s.log if l[1] == "已抓取"] == ["index.html", "second.html", "third.html"]
    assert ["internal/staff.html", "略過", "robots.txt 禁止抓取"] in s.log
    assert s.delay == 1.0  # robots.txt 的 Crawl-delay 比指定間隔長
    assert len(clock.sleeps) == 3 and all(n == pytest.approx(1.0) for n in clock.sleeps)
    tai = next(i for i in items if i["編號"] == "H03")
    assert tai["縣市"] == "臺東縣" and tai["價格起"] == 450
    tc = next(i for i in items if i["編號"] == "H04")
    assert tc["電話"] == "04-23457704"


def test_disallowed_start_page_is_not_requested(tmp_path):
    (tmp_path / "robots.txt").write_text("User-agent: *\nDisallow: /\n")
    (tmp_path / "index.html").write_text("<html></html>")
    with serve_folder(tmp_path) as base:
        s = PoliteScraper(base + "index.html", delay=0, session=session())
        assert s.crawl() == []
    assert s.log[0][1] == "略過"


def test_max_pages_and_external_links(tmp_path):
    (tmp_path / "index.html").write_text(
        '<html><article class="listing" data-id="1"><h2>測試店</h2></article>'
        '<a rel="next" href="https://example.org/other.html">下一頁</a></html>', encoding="utf-8")
    with serve_folder(tmp_path) as base:
        s = PoliteScraper(base + "index.html", delay=0, session=session())
        assert len(s.crawl()) == 1
    assert s.log[-1][2] == "不是同一個網站"
    with serve_folder(SITE) as base:
        s = PoliteScraper(base + "index.html", delay=0, max_pages=1, session=session())
        s.load_original = s.load_robots

        def fast():
            s.load_original()
            s.delay = 0
        s.load_robots = fast
        assert len(s.crawl()) == 4


def test_robots_server_error_stops(monkeypatch):
    class Resp:
        status_code = 503
        headers = {}
    clock = Clock()
    s = PoliteScraper("https://example.com/", session=session(), sleep=clock.sleep, clock=clock.time)
    monkeypatch.setattr(s.session, "get", lambda *a, **k: Resp())
    with pytest.raises(ScrapeError, match="已停止抓取"):
        s.crawl()


def test_redirect_to_disallowed_path_is_blocked(monkeypatch):
    calls = []

    class Resp:
        def __init__(self, code, content=b"", headers=None):
            self.status_code = code
            self.content = content
            self.headers = headers or {"Content-Type": "text/html"}
            self.is_redirect = code in (301, 302)

    def get(url, **kw):
        calls.append(url)
        if url.endswith("/robots.txt"):
            return Resp(200, b"User-agent: *\nDisallow: /private/\n")
        if url.endswith("/start"):
            return Resp(302, headers={"Location": "/private/page"})
        raise AssertionError("不應該抓取 " + url)

    s = PoliteScraper("https://example.com/start", delay=0, session=session())
    monkeypatch.setattr(s.session, "get", get)
    assert s.crawl() == []
    assert not any("/private/" in c for c in calls)


def test_scrape_exports_excel(tmp_path, monkeypatch):
    monkeypatch.setattr("data_cleanup.scraper.time.sleep", lambda n: None)
    # sleep 的預設值在建立函式時已綁定，改用自訂的爬蟲物件不方便；這裡只確認匯出
    from data_cleanup import scraper as mod
    real = mod.PoliteScraper.load_robots

    def fast(self):
        real(self)
        self.delay = 0
    monkeypatch.setattr(mod.PoliteScraper, "load_robots", fast)
    out = tmp_path / "s.xlsx"
    r = scrape(out, local=SITE, delay=0)
    wb = load_workbook(out)
    assert wb.sheetnames == ["合作據點", "抓取紀錄"]
    assert wb["合作據點"]["B4"].value == "禾安茶莊 永康店"
    assert len(r["items"]) == 9


def test_cli_requires_source(tmp_path):
    with pytest.raises(SystemExit):
        main(["scrape", "-o", str(tmp_path / "x.xlsx")])
