"""命令列介面：python -m data_cleanup --help"""
from __future__ import annotations

import argparse
import sys

from .pipeline import run
from .scraper import scrape


def build_parser():
    p = argparse.ArgumentParser(prog="data-cleanup", description="合併、整理客戶資料，或把公開列表網頁匯出成 Excel。")
    sub = p.add_subparsers(dest="command", required=True)
    m = sub.add_parser("merge", help="合併並整理 Excel / CSV 客戶資料")
    m.add_argument("inputs", nargs="+", help="Excel、CSV 檔案，或放這些檔案的資料夾")
    m.add_argument("-o", "--output", required=True, help="輸出的 .xlsx 檔案")
    m.add_argument("--threshold", type=float, default=0.6, help="疑似重複的姓名相似度門檻，0 到 1，預設 0.6")
    m.add_argument("--production", action="store_true", help="正式使用時不在檔案上加示範標記")
    s = sub.add_parser("scrape", help="抓取公開列表網頁並匯出 Excel")
    g = s.add_mutually_exclusive_group(required=True)
    g.add_argument("--url", help="列表第一頁的網址")
    g.add_argument("--local", help="本機的靜態列表資料夾，例如 listing-site")
    s.add_argument("-o", "--output", required=True, help="輸出的 .xlsx 檔案")
    s.add_argument("--delay", type=float, default=1.0, help="每次請求至少間隔幾秒，預設 1 秒")
    s.add_argument("--max-pages", type=int, default=20, help="最多抓幾頁，預設 20 頁")
    s.add_argument("--robots-url", help="網站放在子路徑時，指定要遵守的 robots.txt")
    s.add_argument("--production", action="store_true", help="正式使用時不在檔案上加示範標記")
    return p


def main(argv=None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if not args.output.lower().endswith(".xlsx"):
        parser.error("輸出檔名要以 .xlsx 結尾")
    try:
        if args.command == "merge":
            if not 0 <= args.threshold <= 1:
                parser.error("--threshold 要介於 0 和 1 之間")
            r = run(args.inputs, args.output, demo=not args.production, threshold=args.threshold)
            for rd in r["reads"]:
                print(f"讀取 {rd.file}：{rd.kind}，{len(rd.records)} 筆")
            c = r["counts"]
            print(f"輸入 {c['輸入筆數']} 筆，整理後 {c['整理後客戶']} 位客戶")
            print(f"自動合併 {c['自動合併']} 筆，疑似重複 {c['疑似重複']} 組，待確認 {c['待確認客戶']} 位")
        else:
            r = scrape(args.output, url=args.url, local=args.local, delay=args.delay,
                       max_pages=args.max_pages, robots_url=args.robots_url, demo=not args.production)
            for u, status, note in r["log"]:
                print(f"{status} {u}" + (f"（{note}）" if note else ""))
            print(f"共取得 {len(r['items'])} 筆，請求間隔至少 {r['delay']:g} 秒")
        print(f"已輸出 {args.output}")
        return 0
    except (OSError, ValueError, RuntimeError) as e:
        print(f"錯誤：{e}", file=sys.stderr)
        return 1
    except Exception as e:
        import requests
        if isinstance(e, requests.RequestException):
            print(f"網路錯誤：{e}", file=sys.stderr)
            return 1
        raise
