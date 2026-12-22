# 線上預約系統（Google Apps Script）

## 部署方式

1. 在 [Google Apps Script](https://script.google.com/) 建立新專案，將 `Code.gs` 貼入指令碼檔。
2. 新增 HTML 檔案並命名為 `index`，將 `index.htm` 的完整內容貼入。Apps Script HTML Service 需要 HTML 檔名；此資料夾保留 `index.htm` 作為前端原始檔。
3. 將專案時區設為 `Asia/Taipei`。
4. 部署為「網頁應用程式」，選擇「以我執行」，並設定預約者可存取的權限。
5. 首次使用時，系統會在專案擁有者的 Google Drive 自動建立「線上預約資料」試算表；首次寄信時需授權存取試算表及寄送 Email。

管理者通知寄至 `10358011@gm.ptivs.tn.edu.tw`。每週一至週日每天有早上、下午、晚上三個時段；時段時間與台灣時區設定可在 `Code.gs` 的 `TIME_SLOTS` 和 `TIME_ZONE` 調整。
