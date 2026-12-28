# UrFinance / UrAccounting — Beta Version

> **目前版本：Beta Version（測試版）**  
> 本應用程式目前處於測試版（Beta Version）階段，所有功能持續優化調整中。

支援 **Google 帳號登入、Firestore 雲端跨裝置同步、本機 IndexedDB 快取秒開、多國語言、深淺主題與響應式桌面／手機介面** 的個人收支記帳 Progressive Web App。

- 正式測試網址：https://uraccounting.cloud.run/

## 核心功能（Beta Version）

- **PWA 離線安裝與快速啟動**：支援 iOS / Android 主畫面與桌面安裝、Service Worker 快取更新管理。
- **本機快取優先 + 開啟時自動同步雲端**：
  - 啟動時從本機 IndexedDB 快照快速載入資料，不需等待雲端下載。
  - 啟用 Firestore `persistentLocalCache`，新增／編輯／刪除立即寫入本機、支援離線記帳。
  - 提供 **「開啟時同步（預設）」** 與 **「即時同步」** 兩種模式及手動「立即同步」按鈕。
- **Google 帳號登入與雲端同步**：透過 Firebase Authentication 與 Firestore 安全規則隔離每位使用者的個人帳目。
- **主分類／子分類與圖示自訂**：支出與收入分類獨立管理，支援自由新增、改名、批次刪除、自動配對 Emoji 或上傳自訂圖片圖示。
- **定期收支管理**：定期支出與定期收入分區顯示，支援線上編輯、刪除與自動入帳。
- **月份／年度統計分析**：支出收入比例、儲蓄率、趨勢長條圖與分類圓餅圖。
- **備份與資料管理**：支援 `.json` 完整備份與 `.csv`（相容 Toshl 匯出格式）匯入／匯出、單獨移除 CSV 匯入紀錄與一鍵清空資料。
- **個人化與多語系**：支援自訂記帳本名稱與左上角圖片圖示、深色／淺色／跟隨系統主題、4 段字體大小切換（小／標準／大／特大），以及繁體中文、簡體中文、English、日本語、한국어 5 種語言。

## 專案結構

- `index.html` — 主介面、響應式 CSS（桌面三欄獨立捲動＋手機底部導覽）與 PWA 設定
- `src/app.js` — 主應用程式邏輯、分類管理、圖表繪製、CSV/JSON 匯入匯出與同步狀態管理
- `src/firebase-client.js` — Firebase Auth 與 Firestore 離線持久化快取／本機優先寫入封裝
- `src/local-cache.js` — 本機 IndexedDB 啟動快照快取模組
- `src/i18n.js` — 5 國語言翻譯字典與語系偵測
- `public/app.js` — esbuild 編譯產出的前端 bundle
- `server.js` — Node.js 靜態伺服器（含快取標頭控制）
- `sw.js` — Service Worker（導覽與程式檔 Network-First，圖示資產 Stale-While-Revalidate）
- `firestore.rules` — Firestore 資料庫存取安全規則
- `icons/` — PWA 應用程式圖示組

## 本機開發與建置

```bash
npm install
npm run build
npm start
```

預設會在 `http://localhost:8080` 啟動伺服器。

## Beta Version 更新歷程（測試版）

- **Beta Version — 測試版標示**：統一所有版本名稱與標籤為 `Beta Version`（測試版），並於介面顯示測試版徽章。
- **Beta Version — 本機快取與開啟時同步**：新增本機 IndexedDB 啟動快照快取與 Firestore `persistentLocalCache`；支援本機優先寫入、開啟程式時自動同步備份雲端、切換「開啟時同步／即時同步」與手動立即同步。
- **Beta Version — 字體大小切換**：桌面版與手機版新增四段字體大小切換（小 `14.5px`／標準 `16px`／大 `18px`／特大 `20px`）並於大字體下自動微調桌面三欄寬度。
- **Beta Version — 快取更新修復**：修正 `server.js` 與 `sw.js` 舊版 JS 快取問題（改為 `no-cache` 搭配版本查詢參數與 `skipWaiting`）。
- **Beta Version — 定期收支分區與編輯**：定期收支頁改為「定期支出／定期收入」各自獨立分區顯示，並新增定期項目編輯功能。
- **Beta Version — CSV 匯入強化**：強化 CSV 匯入相容性（支援 `DD/MM/YYYY`、Toshl 雙金額欄位、標籤／備註解析與批次匯入進度提示）。
- **Beta Version — 桌面右側獨立捲動**：桌面版（`>= 1101px`）右側明細欄改為獨立捲動區域，搜尋與分頁列固定於頂部。
- **Beta Version — 個人化與多語系**：新增左上角品牌圖示上傳更換、移除預算區吉祥物圖示、深淺／跟隨系統主題切換、全英文子分類與 5 國語言切換。
- **Beta Version — 統計與定期收入**：統計頁支援「月份統計／年度統計」切換、定期頁支援定期收入、明細頁依建立時間排序、分類圖示自動配對與圖片上傳。
- **Beta Version — 主子分類與明細編輯**：新增支出／收入獨立主子分類管理、明細獨立編輯修改與 iOS Web App 模式頂部間距調整。
- **Beta Version — Google 登入與雲端同步**：整合 Google 帳號登入與 Firestore 雲端同步、初次使用自訂記帳本名稱、手機響應式介面與自訂網域 `uraccounting.cloud.run`。
- **Beta Version — 初始 PWA 建置**：由單檔 HTML 轉為 PWA、加入自訂與刪除分類、年度統計、CSV 匯入匯出、移除 CSV 紀錄與一鍵清空功能。
