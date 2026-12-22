# 線上預約系統：GitHub Pages + Google Apps Script

GitHub Pages 負責顯示網頁，Google Apps Script（GAS）負責讀取時段、儲存預約及寄送通知。訪客使用 GitHub Pages 網址；不需要開啟 GAS 網頁應用程式的網址。

## 1. 部署 GAS 後端

1. 到 [Google Apps Script](https://script.google.com/) 建立新專案。
2. 將本資料夾的 `Code.gs` 貼入專案的指令碼檔並儲存。這個 GAS 專案不需要建立 HTML 檔。
3. 將專案時區設為 `Asia/Taipei`。
4. 在函式選單選取 `setupBookingSystem`，按「執行」，並以專案擁有者身分授權試算表及寄信權限。系統會在擁有者的 Google Drive 建立「線上預約資料」試算表。
5. 按「部署」→「新增部署作業」→ 選取「網頁應用程式」；執行身分選「我」，存取權選「所有人」，然後部署。
6. 複製部署完成後顯示、結尾為 `/exec` 的網頁應用程式網址。

## 2. 設定前端並發布

1. 開啟 `index.html`，找到 `GAS_API_URL`，將右側文字替換為剛才複製的 GAS 網址，例如：

   ```js
   const GAS_API_URL = "https://script.google.com/macros/s/部署識別碼/exec";
   ```

2. 將 `6/index.html` 和 `6/Code.gs` 的變更提交並推送到 GitHub。
3. 在 GitHub 專案的 **Settings → Pages**，確認 Pages 已從包含 `6` 資料夾的分支發布。
4. 開啟 `https://10358011-gif.github.io/6/` 使用預約系統。

若修改了 GAS 程式，請在 GAS 的「部署」→「管理部署作業」編輯現有部署，選取新版並重新部署。使用者仍可使用原本的 GitHub Pages 網址。

## 無法載入時檢查

- 如果頁面顯示「無法載入預約時段」，先確認 GAS 網頁應用程式部署的是目前這份 `Code.gs`，不是舊版仍會顯示預約 HTML 的程式。
- 修改程式後，必須到「部署」→「管理部署作業」→ 編輯部署 → 版本選「新增版本」→「部署」。只按儲存不會更新已部署版本。
- 用瀏覽器開啟 GAS `/exec` 網址，應顯示 `Appointment API is ready.`。如果仍看到舊的「線上預約」頁面，請重新部署最新版本，並確認 `index.html` 的 `GAS_API_URL` 使用該部署的 `/exec` 網址。
- 新部署若產生不同網址，請同步更新 `GAS_API_URL`，再將 `6/index.html` 推送到 GitHub。

## 預約設定

管理者通知寄至 `10358011@gm.ptivs.tn.edu.tw`。每天提供 11 個一小時時段：10:00–12:00、13:00–22:00；12:00–13:00 午休不開放。預約者可從各日期的下拉選單選擇時段。時段可在 `Code.gs` 的 `BOOKING_START_HOURS` 調整。預約資料以表單 POST 傳送，不會放在網址列。
