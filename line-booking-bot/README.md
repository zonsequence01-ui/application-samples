# 月桃美甲 LINE 圖文選單與預約示範

示範作品｜虛構品牌。設計：ZØN。

這組作品以虛構的台灣美甲工作室「月桃美甲」為例，展示大型、小型圖文選單、關鍵字自動回覆，以及從預約到提醒的完整流程。

互動示範：https://zonsequence01-ui.github.io/application-samples/line-booking-bot/

## 適用案件

- LINE 官方帳號圖文選單設計，包含大型六格與小型三格選單。
- 美甲、美髮、美容、餐飲等店家的聊天室預約流程。
- LINE 關鍵字自動回覆、會員集點查詢與轉接真人客服。
- 預約資料寫入 Google 試算表、店家通知與到店前提醒。
- 需要視覺設計與前端互動示範的小型接案。

## 提案時可附上的檔案

- 只附一個檔案：`line-case.pdf`，共 4 頁 A4，包含兩種選單、點擊區規格、流程與手機畫面。
- LINE 圖文選單設計案：`rich-menu-large.png`、`rich-menu-compact.png`、`tap-areas.png`。
- 自動回覆或預約系統案：`chat-overview.png`、`booking-flow.png`，並附上互動示範連結。
- 自動化或試算表整合案：`interactive-demo.png`、`line-booking-demo.mp4`。
- 交給開發人員：`rich-menu-large.json`、`rich-menu-compact.json`，分別對應兩張圖文選單。

## 全部檔案

| 檔案 | 說明 |
| --- | --- |
| `rich-menu-large.png` | 大型圖文選單，2500 × 1686 px，6 個點擊區 |
| `rich-menu-compact.png` | 小型圖文選單，2500 × 843 px，3 個點擊區 |
| `rich-menu-large.json` | 大型選單的座標與動作設定 |
| `rich-menu-compact.json` | 小型選單的座標與動作設定 |
| `tap-areas.png` | 點擊區規格圖，列出座標與 URI、message、postback 動作 |
| `booking-flow.png` | 各選單的後續流程、預約流程與關鍵字表 |
| `chat-main.png` | 手機聊天室顯示大型圖文選單 |
| `chat-booking.png` | 手機聊天室選擇服務與時間 |
| `chat-confirmation.png` | 手機聊天室的預約確認與提醒 |
| `chat-faq.png` | 手機聊天室的常見問題自動回覆 |
| `chat-overview.png` | 四個手機畫面的合輯 |
| `line-case.pdf` | 4 頁 A4 繁體中文案例 |
| `interactive-demo.png` | 互動示範的桌面截圖 |
| `interactive-demo-mobile.png` | 互動示範的手機截圖 |
| `line-booking-demo.mp4` | 約 83 秒無聲操作影片，含繁體中文字幕 |
| `index.html`、`demo.css`、`demo.js` | 互動示範網頁 |
| `fonts/` | 網頁使用的繁體中文字型子集與授權 |

## 使用說明

預約、試算表、店家通知及提醒都在瀏覽器內模擬，不會傳送資料或訊息。重新整理或點選「重新開始」即可清除紀錄。

實際導入時，需要串接 LINE Messaging API 與後端試算表，並設定排程傳送提醒。請先將 JSON 中的示範網址換成店家的網址。

圖文選單規格依據：[LINE Developers Messaging API reference](https://developers.line.biz/en/reference/messaging-api/#upload-rich-menu-image)。圖片為 JPEG 或 PNG，寬 800–2500 px、高至少 250 px、寬高比至少 1.45、檔案上限 1 MB；每個選單最多 20 個點擊區。
