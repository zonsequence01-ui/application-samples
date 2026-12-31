# 嶼光髮廊 WordPress 預約與通知外掛

示範作品｜虛構品牌。設計：ZØN。

嶼光髮廊是虛構的髮廊，示範顧客如何在 WordPress 網站送出預約，以及店家如何收到 Email 和 LINE 通知。畫面中的顧客、電話與預約資料皆為虛構。

展示頁：https://zonsequence01-ui.github.io/application-samples/wp-booking-notify/

## 適用案件

- WordPress 表單串接 LINE 或 Email 通知。
- 髮廊、美容、診所與工作室的預約或詢價欄位。
- WordPress 短代碼、區塊與後台預約管理。

## 安裝與使用

需要 WordPress 6.3 以上、PHP 7.4 以上。

1. 在 WordPress 後台的「外掛」上傳 `yuguang-booking.zip` 並啟用。
2. 到「預約管理」的「設定」，調整服務項目、可預約時段與通知方式。
3. 在頁面插入「沙龍預約表單」區塊，或加入短代碼 `[yuguang_booking]`。

預約表單包含服務項目、日期、時段、姓名、電話、LINE ID 和備註。預設週二至週日營業，每個時段只接受一筆預約。將預約改為「已取消」後，該時段會重新開放。店家在後台可依狀態、服務、日期或顧客資料篩選，更新狀態並匯出 CSV。

表單使用 WordPress nonce 驗證、輸入清理、隱藏欄位防垃圾訊息，以及依網路位址計算的送出次數限制，預設每小時 5 次。

## 通知設定

Email 透過 `wp_mail` 寄送 HTML 通知。網站需要能正常寄信，建議使用網站原有的 SMTP 設定。

LINE 通知使用 [LINE Messaging API 的推送訊息](https://developers.line.biz/en/docs/messaging-api/sending-messages/)，傳送至 `https://api.line.me/v2/bot/message/push`。在設定頁填入 LINE 官方帳號的 Channel access token，以及接收通知的使用者、群組或聊天室 ID。接收者須先加入官方帳號為好友，或將官方帳號加入群組。已儲存的權杖不會顯示在設定頁。LINE Notify 已於 2025 年 3 月 31 日停止服務，本外掛不使用該服務。

通知失敗時，預約仍會保留，管理員可在預約詳細資料中重新傳送。LINE 推送訊息可能計入官方帳號的訊息額度。

本示範預設顯示繁體中文，翻譯檔為 `yuguang-booking/languages/yuguang-booking-zh_TW.po` 與同名的 `.mo`。若要用於實際店家，請修改店家設定及 `includes/plugin.php` 中的示範標示。

停用外掛會保留資料。從 WordPress 刪除外掛時，會移除所有預約、設定與暫存資料，請先匯出需要保留的紀錄。

## 測試

不需要 WordPress，執行以下指令即可測試純邏輯：

```sh
php tests/logic-test.php
```

- 單元測試：47/47 通過。
- 本機 WordPress 與 SQLite：表單及通知整合測試 15/15 通過，後台與手機版測試 15/15 通過。
- 停用外掛後資料保留；解除安裝後，資料表、設定、暫存資料與排程均已移除。
- 使用 WordPress 官方 Plugin Check 檢查，0 個錯誤、0 個警告。

本機測試時攔截 Email 與 LINE 請求，沒有實際寄出通知。

## 檔案

| 檔案 | 說明 |
| --- | --- |
| `index.html` | 截圖展示頁 |
| `yuguang-booking/` | 外掛原始碼與繁體中文翻譯 |
| `yuguang-booking.zip` | 可直接上傳至 WordPress 的外掛壓縮檔 |
| `tests/logic-test.php` | 獨立執行的 PHP 單元測試 |
| `booking-form.png` | 前台預約表單 |
| `booking-success.png` | 預約送出成功 |
| `admin-bookings.png` | 後台預約清單 |
| `admin-settings.png` | 後台設定 |
| `notification-email.png`、`notification-email.html` | 通知信範例 |
| `fonts/` | 展示頁使用的字型與授權 |
