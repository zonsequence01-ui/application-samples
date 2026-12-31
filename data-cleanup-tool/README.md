# 客戶資料整理與網頁抓取工具

示範作品｜虛構品牌。製作：ZØN。

禾安茶莊是虛構的連鎖茶莊。這個 Python 工具把各分店的 Excel、CSV 客戶名單合併成一份 Excel，也能把公開的分頁列表網頁抓下來存成 Excel。所有客戶、電話、Email 和店家都是示範用的虛構資料。

線上示範：https://zonsequence01-ui.github.io/application-samples/data-cleanup-tool/

## 安裝

需要 Python 3.10 以上。進入這個資料夾後執行：

```bash
pip install -r requirements.txt
```

也可以用 `pip install .` 安裝，之後直接使用 `data-cleanup` 指令。

## 合併與整理客戶資料

```bash
python -m data_cleanup merge input -o output/customers-cleaned.xlsx
```

輸入可以是一個資料夾，也可以逐一指定檔案。原始檔案不會被覆寫。

| 範例輸入 | 內容 |
| --- | --- |
| `input/taipei-store.csv` | Big5 編碼，9 筆，開頭有標題列，結尾有合計列 |
| `input/taichung-online.csv` | UTF-8（含 BOM）編碼，9 筆，使用英文欄位名稱 |
| `input/kaohsiung-store.xlsx` | Excel，12 筆，有些手機號碼被 Excel 存成數字，少了開頭的 0 |

工具會自動判斷編碼和表頭位置，把「客戶姓名」「Mobile」等欄位對照成統一欄位。接著將全形英數轉成半形、民國日期轉成西元、統一台灣電話和縣市寫法，並拿掉名字後面的「先生」「小姐」。無法辨識的日期或金額會保留原文，寫在「待確認」欄。

姓名與電話相同、其他聯絡資料沒有衝突時，會合併成一位客戶。合併後消費金額加總，來店日期取最近一次。姓名相近、共用電話或地址不同的客戶會兩筆都保留，列在「重複確認」工作表。

修改 `data_cleanup/normalize.py` 裡的 `ALIASES` 可以增加新的欄位名稱。`--threshold` 可調整疑似重複的姓名相似度門檻，預設為 0.6。

範例結果是 30 筆輸入整理成 24 位客戶，自動合併 6 筆，另有 4 組疑似重複。`output/customers-cleaned.xlsx` 包含：

- 整理後客戶
- 重複確認：可用下拉選單記錄處理結果
- 統計摘要：各檔筆數、欄位修改次數、縣市統計
- 合併紀錄：每一筆自動合併的來源與依據

## 抓取公開列表網頁

```bash
python -m data_cleanup scrape --local listing-site -o output/listings-scraped.xlsx
```

`--local` 會在本機暫時開啟 `listing-site/`，結束後自動關閉。範例網站有三頁，會取得 9 個合作據點。`robots.txt` 禁止抓取的 `internal/staff.html` 不會開啟，原因會記在「抓取紀錄」工作表。

改用網址時，指定 `--url`。以線上的示範網站為例：

```bash
python -m data_cleanup scrape --url https://zonsequence01-ui.github.io/application-samples/data-cleanup-tool/listing-site/index.html --robots-url https://zonsequence01-ui.github.io/application-samples/data-cleanup-tool/listing-site/robots.txt -o output/listings-scraped.xlsx
```

預設會讀取網域根目錄的 `robots.txt`。上面的示範網站放在 GitHub Pages 的子路徑，所以另外用 `--robots-url` 指定示範網站自己的規則。讀不到 `robots.txt` 或伺服器回應錯誤時，工具會停止抓取；回應 404 或 410 則視為沒有限制。

每次請求預設至少間隔 1 秒，可用 `--delay` 調整。網站的 Crawl-delay 若較長，會依網站設定。工具只抓同一個網站，轉址時也會重新檢查 `robots.txt`，預設最多 20 頁，可用 `--max-pages` 調整。

要套用到其他網站，請修改 `data_cleanup/scraper.py` 中的 HTML 選擇器。示範網站的每一筆是 `article.listing`，下一頁連結是 `a[rel="next"]`。

輸出檔預設帶有示範標記。處理自己的正式資料時加上 `--production`，就不會加入這個標記。

## 測試與重新產生範例

```bash
pip install -r requirements-test.txt
python -m pytest -q
python generate_samples.py
```

測試中的網頁抓取只使用本機的示範網站。

## 網頁

`index.html` 是靜態介紹頁，可直接放到靜態網站上。頁面內的 CSV 小工具支援 UTF-8 和 Big5，最多處理 500 筆，資料不會上傳。它只匯出 CSV；需要完整的 Excel 和抓取功能時，請使用 Python 工具。網頁版和 Python 版判斷姓名相似度的算法略有不同，疑似重複的結果可能不完全相同。

`media/` 內有整理前後的示意圖、流程圖，以及無聲、含中文字幕的示範影片。
