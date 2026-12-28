# UrFinance / UrAccounting — Beta V30

> **目前版本：Beta V30（測試版）**  
> 本應用程式目前處於測試版階段，版本編號依序由 `Beta V1` 累計至 `Beta V30`（後續更新依序為 `Beta V31`、`Beta V32`⋯⋯）。

支援 **Google 帳號登入、Firestore 雲端跨裝置同步、本機 IndexedDB 快取秒開、多國語言、深淺主題與響應式桌面／手機介面** 的個人收支記帳 Progressive Web App。

- 正式測試網址：https://uraccounting.cloud.run/

## 核心功能（Beta V30）

- **PWA 離線安裝與快速啟動**：支援 iOS / Android 主畫面與桌面安裝、Service Worker 快取更新管理，手機版禁止雙擊放大以提升連點手感。
- **本機快取優先 + 手動／即時雲端同步**：
  - 啟動時從本機 IndexedDB 快照快速載入資料，不需等待雲端下載。
  - 啟用 Firestore `persistentLocalCache`，新增／編輯／刪除立即寫入本機、支援離線記帳。
  - 提供 **「手動同步（預設）」** 與 **「即時同步」** 兩種模式及手動「立即同步」按鈕。
- **Google 帳號登入與雲端同步**：透過 Firebase Authentication 與 Firestore 安全規則隔離每位使用者的個人帳目。
- **主分類／子分類與圖示自訂**：支出與收入分類獨立管理，支援自由新增、改名、批次刪除、自動配對 Emoji 或上傳自訂圖片圖示。
- **每月預算管理版面**：採用 Neo-Brutalist 粗框立體卡片設計，即時顯示預算進度條、剩餘可用額度、每日建議額度、常用金額快選與各分類佔預算比例。
- **年份／月份快速自由選擇**：點擊總覽、預算、明細或統計頁面的年份／月份按鈕，即可透過彈窗自由切換任意年份與月份或一鍵回到本月。
- **定期收支管理**：定期支出與定期收入分區顯示，支援線上編輯、刪除與自動入帳（僅處理設定後往後到期日，不補入過去月份）。
- **月份／年度統計分析**：支出收入比例、儲蓄率、趨勢長條圖與高解析 Retina 圓餅圖。
- **備份與資料管理**：支援 `.json` 完整備份與 `.csv`（相容 Toshl 匯出格式）匯入／匯出、單獨移除 CSV 匯入紀錄與一鍵清空資料。
- **個人化與多語系**：Neo-Brutalist 粗框立體卡片設計（完整保留原有綠／紅金額字色）、深色低調灰框＋白字與淺色暖白雙主題、自訂記帳本名稱與左上角圖片圖示、4 段字體大小切換（小／標準／大／特大），以及 5 種介面語言。

## 專案結構

- `index.html` — 主介面、Neo-Brutalist 響應式 CSS（桌面三欄獨立捲動＋手機底部導覽）與 PWA 設定
- `src/app.js` — 主應用程式邏輯、分類管理、Retina 高解析圖表繪製、CSV/JSON 匯入匯出與同步狀態管理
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

## 版本更新歷程（Beta V1 – Beta V30）

- **Beta V30**：手機版全面禁止雙擊放大（Viewport `maximum-scale=1.0, user-scalable=no` ＋ 全域 `touch-action: manipulation` ＋ 智慧非按鈕雙擊防呆，同時保留按鈕快速連點）；全站 4 處年份／月份按鈕（每月總覽、每月預算、手機明細、統計分析）改為可點擊開啟 Neo-Brutalist 年份／月份自由選擇彈窗。
- **Beta V29**：新增 Neo-Brutalist 風格獨立「每月預算」管理版面（含進度條、4 項 KPI、常用金額快選、即時試算與各分類佔預算比例）；雲端同步將「開啟時同步」按鈕改為「手動同步」（預設僅本機讀寫，手動按「立即同步」才同步雲端）；定期收支頁面顯示設定生效日與不補入過去月份提示。
- **Beta V28**：修復 `Beta V27` 在渲染當月（2026 年 12 月）時因 `year`／`monthIdx` 未宣告導致明細版面（`#txScroll`）中斷無法顯示的錯誤。
- **Beta V27**：修正定期支出與定期收入自動入帳邏輯，改為僅處理當月且在建立日期當日及之後的到期日，不再補入過去月份，並加入同日同項防重複入帳保護。
- **Beta V26**：將手機版 Web App（standalone 模式）頂部留白間距調整為 `25px + safe-area-inset-top`。
- **Beta V25**：手機版「更多功能」移除「名稱與左上角圖示」快捷磚（其餘 4 張整齊 2×2 排列），並將手機版頂部留白調整為 `20px + safe-area-inset-top`。
- **Beta V24**：手機版頂部留白微調為 `15px + safe-area-inset-top`；桌面版「外觀與字體」改名為「更多功能」並移除重複的功能快捷磚（僅保留外觀、字體、語言與雲端同步設定）；手機版「更多功能」移除分類圓餅圖快捷磚；全面換上新版 Neo-Brutalist 錢包圖示作為網站 Favicon 與手機主畫面 App 圖示。
- **Beta V23**：大幅縮減手機版頂部與底部過多留白（收緊 iOS Web App 狀態列與底部 Home Indicator 安全間距及底部導覽列高度），讓可視內容區域更緊湊舒適。
- **Beta V22**：手機版頂部記帳本標題、帳號卡片與雲端同步列改為僅顯示於「每月總覽」版面，切換至明細、統計、分類圖表、定期收支與匯出／匯入頁面時自動移除並重整頂部介面空間（含 iOS Web App 安全區域避讓）。
- **Beta V21**：全面升級 Neo-Brutalist 粗框立體卡片 UI（淺色暖紙底＋深色低調灰框與純白文字，保留原有綠／紅金額字色），分類圖表改為資料夾分頁卡片外框，並將圓餅圖與內圈文字全面升級為 Retina 高解析度繪製。
- **Beta V20**：統一所有版本名稱與測試版標籤為 `Beta V1`–`Beta V20` 遞增命名，並於桌面左側導覽欄與更多功能面板顯示 `Beta V20` 徽章。
- **Beta V19**：新增本機 IndexedDB 啟動快照快取與 Firestore `persistentLocalCache`；支援本機優先寫入、開啟程式時自動同步備份雲端、切換「開啟時同步／即時同步」與手動立即同步。
- **Beta V18**：桌面版與手機版新增四段字體大小切換（小 `14.5px`／標準 `16px`／大 `18px`／特大 `20px`）並於大字體下自動微調桌面三欄寬度。
- **Beta V17**：修正 `server.js` 與 `sw.js` 舊版 JS 快取問題（改為 `no-cache` 搭配版本查詢參數與 `skipWaiting`）。
- **Beta V16**：定期收支頁改為「定期支出／定期收入」各自獨立分區顯示，並新增定期項目編輯功能。
- **Beta V15**：強化 CSV 匯入相容性（支援 `DD/MM/YYYY`、Toshl 雙金額欄位、標籤／備註解析與批次匯入進度提示）。
- **Beta V14**：桌面版（`>= 1101px`）右側明細欄改為獨立捲動區域，搜尋與分頁列固定於頂部。
- **Beta V13**：新增左上角品牌圖示上傳更換、移除預算區吉祥物圖示、深淺／跟隨系統主題切換、全英文子分類與 5 國語言切換。
- **Beta V12**：統計頁支援「月份統計／年度統計」切換、定期頁支援定期收入、明細頁依建立時間排序、分類圖示自動配對與圖片上傳。
- **Beta V10–Beta V11**：新增支出／收入獨立主子分類管理、明細獨立編輯修改與 iOS Web App 模式頂部間距調整。
- **Beta V5–Beta V9**：整合 Google 帳號登入與 Firestore 雲端同步、初次使用自訂記帳本名稱、手機響應式介面與自訂網域 `uraccounting.cloud.run`。
- **Beta V1–Beta V4**：由單檔 HTML 轉為 PWA、加入自訂與刪除分類、年度統計、CSV 匯入匯出、移除 CSV 紀錄與一鍵清空功能。
