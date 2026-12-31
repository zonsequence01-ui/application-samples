# Google 表單與試算表自動化｜示範作品

示範作品｜虛構品牌　製作：ZØN

線上示範：https://zonsequence01-ui.github.io/application-samples/form-sheet-automation/

## 這是什麼

以虛構的「拾光文理補習班」為例，示範家長送出 Google 表單預約試聽後的自動化流程：

- 表單回覆整理成一致格式（電話、Email、日期），寫進「預約整理」工作表並加上編號
- 同一位學生重複送出時不新增一列，只在原資料備註記下再次送出
- 寄 HTML 通知信給班主任，寄確認信給家長
- 每天 9:00 提醒兩天內的試聽，寄出後不會重複提醒
- 每週一 8:00 產生週報工作表並寄出

線上頁面是在瀏覽器裡模擬這套流程，用的是和 Apps Script 相同的整理、去重與信件函式，不會真的寄信。

## 適合附在哪些案件

- Google 表單串接 Google 試算表、表單送出後自動寄通知信或確認信
- Google Apps Script 撰寫、試算表資料整理、去除重複資料
- 預約、報名、詢價、客服表單的資料整理與後台列表
- 定期報表、每週摘要、到期或回訪提醒
- 網頁表單寫入試算表再寄信通知的小型自動化

## 提案可以附的檔案

| 檔案 | 用途 |
| --- | --- |
| 線上示範連結 | 讓案主直接操作表單，看工作表、信件和列表的變化 |
| `media/form-sheet-automation-demo.mp4` | 約 87 秒操作影片，無聲，繁體中文字幕 |
| `media/sheet-before.png`、`media/sheet-after.png` | 整理前後的試算表對照 |
| `media/weekly-report.png` | 週報工作表 |
| `media/flow.png` | 流程圖 |
| `source.zip` | Apps Script 程式、設定說明與本機測試 |

## 資料夾內容

- `index.html`、`style.css`、`demo.js`：線上示範頁
- `apps-script/`：clasp 格式的 Apps Script 專案（`Core.gs`、`Code.gs`、`appsscript.json`、`.clasp.json`）與 `README.md` 設定說明
- `tests/`：本機測試，執行 `node tests/run-tests.js`
- `media/`：截圖、流程圖、影片、影片封面與字幕檔
- `fonts/`：頁面使用的 Noto Sans TC 子集字型（SIL Open Font License，見 `fonts/OFL.txt`）

頁面上的補習班名稱、人名、電話與 Email 都是虛構的。
