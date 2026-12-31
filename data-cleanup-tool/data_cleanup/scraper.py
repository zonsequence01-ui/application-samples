"""抓取公開的分頁列表。遵守 robots.txt，限制同一網站的請求間隔，只走同一個網站。"""
from __future__ import annotations

import functools
import re
import threading
import time
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urldefrag, urljoin, urlsplit
from urllib.robotparser import RobotFileParser

import requests
from bs4 import BeautifulSoup

from . import excel
from .normalize import clean_address, clean_phone, clean_text, parse_date

USER_AGENT = "DataCleanupTool/1.0 (+public demo; polite crawler)"
COLUMNS = ["編號", "店名", "類別", "縣市", "地址", "電話", "營業時間", "上架日期", "價格起", "網址"]


class ScrapeError(RuntimeError):
    pass


def origin(url):
    p = urlsplit(url)
    return p.scheme, p.netloc.lower()


class PoliteScraper:
    def __init__(self, start_url, delay: float = 1.0, max_pages: int = 20, robots_url: str | None = None,
                 session=None, sleep=time.sleep, clock=time.monotonic, timeout: float = 15):
        if urlsplit(start_url).scheme not in ("http", "https"):
            raise ScrapeError("只支援 http 或 https 網址")
        if delay < 0:
            raise ScrapeError("間隔秒數不能是負數")
        if max_pages < 1:
            raise ScrapeError("最多頁數至少要 1 頁")
        self.start = start_url
        self.delay = delay
        self.max_pages = max_pages
        p = urlsplit(start_url)
        self.robots_url = robots_url or f"{p.scheme}://{p.netloc}/robots.txt"
        self.session = session or requests.Session()
        self.session.headers.update({"User-Agent": USER_AGENT})
        self.sleep = sleep
        self.clock = clock
        self.timeout = timeout
        self.last = None
        self.robots = RobotFileParser()
        self.log = []

    def _wait(self):
        if self.last is not None:
            remain = self.delay - (self.clock() - self.last)
            if remain > 0:
                self.sleep(remain)
        self.last = self.clock()

    def _get(self, url):
        self._wait()
        for attempt in range(3):
            if attempt:
                self.sleep(self.delay * (2 ** attempt))
                self._wait()
            resp = self.session.get(url, timeout=self.timeout, allow_redirects=False)
            self.last = self.clock()
            if resp.status_code not in (429, 500, 502, 503, 504):
                return resp
            retry = resp.headers.get("Retry-After", "")
            if retry.isdigit() and attempt < 2:
                self.sleep(min(int(retry), 60))
        return resp

    def load_robots(self):
        try:
            resp = self._get(self.robots_url)
        except requests.RequestException as e:
            raise ScrapeError(f"無法讀取 robots.txt，已停止抓取：{e}") from e
        self.robots.set_url(self.robots_url)
        if resp.status_code == 200:
            self.robots.parse(resp.content.decode("utf-8-sig", errors="replace").splitlines())
        elif resp.status_code in (404, 410):
            self.robots.parse([])  # 沒有 robots.txt，視為沒有限制
        else:
            raise ScrapeError(f"robots.txt 回應 HTTP {resp.status_code}，已停止抓取")
        crawl = self.robots.crawl_delay(USER_AGENT) or self.robots.crawl_delay("*")
        if crawl:
            self.delay = max(self.delay, float(crawl))
        rate = self.robots.request_rate(USER_AGENT)
        if rate and rate.requests:
            self.delay = max(self.delay, rate.seconds / rate.requests)

    def fetch(self, url):
        """回傳 (最終網址, HTML)。robots.txt 禁止時回傳 None。每次轉址都會重新檢查。"""
        for _ in range(5):
            if origin(url) != origin(self.start):
                self.log.append([self.public(url), "略過", "不是同一個網站"])
                return None
            if not self.robots.can_fetch(USER_AGENT, url):
                self.log.append([self.public(url), "略過", "robots.txt 禁止抓取"])
                return None
            resp = self._get(url)
            if resp.is_redirect:
                url = urljoin(url, resp.headers.get("Location", ""))
                continue
            if resp.status_code != 200:
                raise ScrapeError(f"{self.public(url)} 回應 HTTP {resp.status_code}")
            ctype = resp.headers.get("Content-Type", "")
            if "html" not in ctype.lower():
                raise ScrapeError(f"{self.public(url)} 不是 HTML 網頁（{ctype}）")
            self.log.append([self.public(url), "已抓取", ""])
            return url, resp.content
        raise ScrapeError("轉址次數過多")

    def public(self, url):
        # 輸出的本機網址只保留相對路徑，方便重新執行時結果一致
        local = urlsplit(url).hostname in ("127.0.0.1", "localhost")
        if local:
            p = urlsplit(url)
            return p.path.lstrip("/") + (("?" + p.query) if p.query else "")
        return url

    def crawl(self):
        self.load_robots()
        items, seen_pages, seen_ids = [], set(), set()
        url = self.start
        pages = 0
        extra = []
        while url and pages < self.max_pages:
            url = urldefrag(url)[0]
            if url in seen_pages:
                break
            seen_pages.add(url)
            got = self.fetch(url)
            if got is None:
                break
            final, html = got
            pages += 1
            soup = BeautifulSoup(html, "html.parser")
            for card in soup.select("article.listing"):
                item = parse_listing(card)
                link = card.select_one("a.detail")
                item["網址"] = self.public(urljoin(final, link["href"])) if link and link.get("href") else self.public(final)
                key = item["編號"] or item["網址"]
                if key in seen_ids:
                    continue
                seen_ids.add(key)
                items.append(item)
            # 列表頁另外標出的其他列表入口，也依 robots.txt 檢查
            for a in soup.select("a[data-crawl]"):
                extra.append(urljoin(final, a.get("href", "")))
            nxt = soup.select_one('a[rel~="next"]')
            url = urljoin(final, nxt["href"]) if nxt and nxt.get("href") else None
        for u in dict.fromkeys(extra):
            if pages >= self.max_pages:
                break
            if u in seen_pages:
                continue
            seen_pages.add(u)
            got = self.fetch(u)
            if got:
                pages += 1
                soup = BeautifulSoup(got[1], "html.parser")
                for card in soup.select("article.listing"):
                    item = parse_listing(card)
                    link = card.select_one("a.detail")
                    item["網址"] = self.public(urljoin(got[0], link["href"])) if link and link.get("href") else self.public(got[0])
                    key = item["編號"] or item["網址"]
                    if key not in seen_ids:
                        seen_ids.add(key)
                        items.append(item)
        return items


def text(card, selector):
    el = card.select_one(selector)
    return clean_text(el.get_text(" ", strip=True)) if el else ""


def parse_listing(card) -> dict:
    city, address, _ = clean_address("", text(card, ".address"))
    phone_raw = text(card, ".phone")
    phone, problem = clean_phone(phone_raw) if phone_raw else ("", "")
    if problem:
        phone = phone_raw
    day_raw = text(card, ".listed")
    try:
        day = parse_date(day_raw)
    except ValueError:
        day = day_raw
    price_digits = re.sub(r"[^\d]", "", text(card, ".price"))
    return {
        "編號": card.get("data-id", ""),
        "店名": text(card, "h2"),
        "類別": text(card, ".category"),
        "縣市": city,
        "地址": address,
        "電話": phone,
        "營業時間": text(card, ".hours"),
        "上架日期": day,
        "價格起": int(price_digits) if price_digits else None,
        "網址": "",
    }


class _QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextmanager
def serve_folder(folder):
    """在本機暫時開一個網站，讓示範列表資料夾就是網站根目錄。"""
    folder = Path(folder)
    if not folder.is_dir():
        raise ScrapeError(f"找不到資料夾：{folder}")
    handler = functools.partial(_QuietHandler, directory=str(folder.resolve()))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()
    try:
        yield f"http://127.0.0.1:{server.server_address[1]}/"
    finally:
        server.shutdown()
        server.server_close()
        t.join(timeout=5)


def scrape(output, url=None, local=None, delay=1.0, max_pages=20, robots_url=None, demo=True):
    if local:
        with serve_folder(local) as base:
            s = requests.Session()
            s.trust_env = False  # 本機示範不經過代理伺服器
            scraper = PoliteScraper(urljoin(base, "index.html"), delay=delay, max_pages=max_pages, session=s)
            items = scraper.crawl()
    else:
        scraper = PoliteScraper(url, delay=delay, max_pages=max_pages, robots_url=robots_url)
        items = scraper.crawl()
    wb = excel.new_book("公開列表抓取結果", demo)
    excel.add_table(wb, "合作據點", COLUMNS, [[it[c] for c in COLUMNS] for it in items], demo=demo, note=f"共 {len(items)} 筆")
    excel.add_table(wb, "抓取紀錄", ["網址", "結果", "說明"], scraper.log, demo=demo)
    excel.finish(wb, output)
    return {"items": items, "log": scraper.log, "delay": scraper.delay}
