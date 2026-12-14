# Mochi | English Café — 完整可執行教學原型 v1.0

G7–G9 · Ordering Food at a Restaurant · Adaptive Scaffolding

本專案根據先前 Mochi 提案、課程討論與後續原型要求重建。指定 NotebookLM 連結無法直接讀取，`SYSTEM_PROMPT.md` 是重建的可編輯版，不是 NotebookLM 原文。教材情境、UI、門檻、前後測與資料格式為此版本新增的實作決策。

## 1. 最快展示（無 API、無安裝）

解壓縮後用 Chrome 或 Edge 開啟 `Mochi_Demo.html`。這是單檔規則式展示版，可跑完整三階段流程，無須網路服務。若語音辨識或本機儲存受瀏覽器安全限制，改用下列 localhost 方式；語音辨識可能需要網路。此版非生成式 AI。

## 2. VS Code 正式開發方式（建議）

1. 安裝 Python 3.10+（https://www.python.org/downloads/）及 VS Code（https://code.visualstudio.com/）。
2. 解壓 `Mochi_VSCode.zip`，VS Code → File → Open Folder → 選 `Mochi` 資料夾。
3. VS Code → Terminal → New Terminal，在 macOS/Linux 執行：

   ```bash
   python3 server.py
   ```

   Windows 可執行 `python server.py`。不需要 pip install。
4. Chrome 開啟 http://127.0.0.1:8000 。保持 Terminal 運行；停止按 Ctrl+C。
5. 如 8000 被占用，複製 `.env.example` 成 `.env`，將 PORT 改成 8001 並重新啟動。

修改 `public/` 中的教材、程式或樣式後，localhost 版重新整理瀏覽器即可；若使用單檔 `Mochi_Demo.html`，請在專案資料夾執行 `python build_demo.py` 重新產生。

## 3. 啟用真實 AI 語意評估（選用）

Codex 是開發工具，並不是本程式自動取得的推論服務。規則版已可操作；要使用生成式模型判斷自然英文回覆，可接 OpenAI Responses API。

- 建立 API 專案並取得 API key（https://platform.openai.com/api-keys）。API 用量可能收費，與 ChatGPT 訂閱分開。
- 在專案根目錄複製 `.env.example` 為 `.env`（Mac `cp .env.example .env`；Windows PowerShell `Copy-Item .env.example .env`）。
- 填 `OPENAI_API_KEY=你的金鑰` 和 `OPENAI_MODEL=你的API專案可用且支援Structured Outputs的模型ID`，不要加引號、不要把金鑰放入前端或上傳 Git。模型 ID 可在 https://platform.openai.com/docs/models 查詢。
- 重啟 server。右上顯示 AI evaluator 代表已設定（並不等於連線成功）；開始學習時會詢問是否同意傳輸作答。
- API 回傳僅限 pass/retry 與單一錯誤代碼；實際對話、提示與控制流程仍由引擎負責，避免模型直接揭露解答。API 失敗自動回退規則判定，事件 CSV 的 mode 區分 ai / local-fallback / local。
- API 未於本次環境以真實金鑰測試。正式研究前須確認模型、費用、隱私、評估一致性。

## 4. 學習流程與教學設計

| 階段 | 餐廳 | 規則 |
|---|---|---|
| Pre-test | Sunny Café | 每題一次，無提示，當下不公布正誤 |
| Practice | Mochi Bistro | 可重試、提示自適應、每次聚焦一項問題 |
| Transfer | Maple Café | 新菜單與平行任務，每題一次，無提示 |

G7：餐點、飲品、確認（每階段 3 題）。G8：數量、價格、特殊需求、確認（每階段 4 題）。G9：點餐、售完替代、特殊需求、確認與感謝（每階段 4 題）。總計 33 個任務配置。評估目標為溝通任務達成，非完整語法或 CEFR 認證。

| 鷹架 | UI | 規則 |
|---|---|---|
| L0 | Independent | 每題先獨立；練習第一次答錯且尚無提示時先進行概念確認 |
| L1 | Keywords | 關鍵字 |
| L2 | Sentence starter | 句型開頭 |
| L3 | Fill-in frame | 填空框架 |
| L4 | Worked example | 完整示範；至少兩次失敗，且先到 L3 |

學生可主動要求提示（L1–3），失敗後自動提高支持；成功後記錄 fade 事件，下一題回到 L0。若再次遇到困難可恢復支持。此為以任務反應為基礎的初版 ZPD 操作化，不是經驗證的 ZPD 測量。固定課程與受控分支避免 AI 取代學習者思考。不同年級及任務未做難度等化，前後測差異僅供探索。

## 5. 語音功能

- 店員問題可按「朗讀」使用 Web Speech TTS。
- 「語音輸入」使用瀏覽器 SpeechRecognition，推薦 Chrome/Edge（需麥克風權限及可能的網路）。可修正辨識文字再送出；辨識錯誤不計為答錯，會記錄錯誤事件。
- 不錄存音檔；辨識可能經瀏覽器廠商服務處理，與 OpenAI API 模式是不同的資料處理路徑。本版未進行真實麥克風測試、無發音音素或流暢度評分。語音輸入的文字不能等同口語能力。

## 6. 學習紀錄與研究

匿名代號、時間、階段、任務、學生原始送出文字、輸入來源、評估模式、提示升降、提示次數、嘗試次數、任務達成與首次獨立成功。學習報表提供前/後測任務達成差、三階段與任務表格。可匯出 JSON（完整對話與事件）和 CSV（逐事件）。資料保存在當前瀏覽器 localStorage，完整 session 會進入本地歷史，無教師帳號或雲端資料庫。更換瀏覽器/網址或清除網站資料可能失去紀錄，研究前務必匯出。開始新 session 會覆蓋未完成紀錄。

研究前建議：請先使用匿名成人測試資料；與未成年學生實測前取得適當同意與校方/研究倫理許可，說明 API 和語音服務資料流、保存方式及退出權利。任務成績由規則或 AI 產生，請人工複核。口說規準另見 `EVALUATION.md`。

## 6.1 排行榜、教師後台與評分方式（v1.1）

- **學號**：開始學習須輸入學號（英數字），進度會同步到伺服器的 SQLite 檔 `mochi.db`（單檔 `Mochi_Demo.html` 無伺服器，不支援排行榜）。
- **排行榜**（右上 🏆）：各年級分開，依「從開始到完成三階段的總時間」排名，時間由伺服器時鐘記錄。上榜條件：沒有跳過任何任務，且遷移後測全部達成；同一學號取最佳成績。
- **教師後台**：在 `.env` 設定 `ADMIN_PASSWORD=...` 後開啟 `/admin.html`。可看即時進度（10 秒自動更新）、三個年級排行榜、每位學生每題結果與原始作答、匯出全部 CSV/JSON、刪除單筆或全部資料（新班級開始前可清空）。
- **評分（語意優先）**：是否達成只看意思是否正確（品項、數量、否定、確認），容許小拼字錯誤與口語說法（例如 "I want a burger"、"Yeah"、"Hold the onions"）。是否使用目標關鍵字（任務的 L1 keywords，定義於 `curriculum.js` 的 `target`）另外檢查：練習階段（Practice）必須意思正確**且**使用關鍵字才算完成；意思正確但未用關鍵字時，Mochi 提示 "Your meaning is clear — nice! Now try again using the target words: please" 並要求重試（記錄為 `keyword_retry` 事件）。前測／後測不給回饋也不要求重試：意思正確即算達成，並在紀錄中標示「未使用關鍵字」。
- **菜單選擇與對話狀態**：點餐與飲料題接受菜單中同類別的任一品項；替代餐點不接受已售完品項。系統會記住學生選的餐點、飲料、數量與特殊要求，價格題和覆誦確認會使用學生實際選擇。確認時學生可回答「No」並指出要修改的品項，Mochi 更新訂單後再次確認。練習階段仍需達成任務意思並使用本題目標字詞；前後測不回饋，但會記錄目標字詞是否使用。
- **部署**：`.env` 的 `HOST` 預設 `127.0.0.1`；部署讓其他裝置連線時改 `0.0.0.0`，並需 HTTPS 才能在手機/其他電腦使用麥克風。學生端送出的結果未做防竄改驗證，適合課堂競賽，不適合高風險評量。

## 7. 檔案架構

```
Mochi/
  Mochi_Demo.html        單檔展示版（規則引擎）
  server.py             Python 本機伺服器及選用 AI API
  SYSTEM_PROMPT.md      可編輯語意評估提示（重建版）
  .env.example          API 設定範本（無金鑰）
  public/
    index.html          網頁入口
    style.css           響應式 UI 與 Mochi 吉祥物
    curriculum.js       教材、不同年級及三情境
    engine.js           評估、鷹架升降與資料記錄
    app.js              對話、語音、報表、CSV/JSON 匯出、排行榜
    admin.html/admin.js 教師後台
  build_demo.py         修改前端後可重新產生單檔 HTML
  tests/                自動測試
  EVALUATION.md         課堂測試腳本與研究規準
  README.md             本操作說明
```

## 8. 測試

可選安裝 Node.js 後 `node tests/engine.test.js`（66 個教材判斷 + 狀態轉換檢查）。`python3 -m py_compile server.py` 檢查後端語法。瀏覽器測試需要 Playwright 與 Chromium；`pip install playwright`、`playwright install chromium`，然後 `python3 tests/browser_test.py`。本次實際通過隔離瀏覽器測試（`MOCHI_TEST_ISOLATED=1`；以模擬儲存/API 狀態、攔截下載驗證 CSV 內容，非 localhost 端到端連線測試）。正式開發機請跑正常測試，並手動測麥克風、網路、API 及真實瀏覽器持久化。

安全限制：伺服器僅綁定 127.0.0.1，適用本機開發，未設登入、資料庫、跨裝置同步、正式部署的存取控制或限流。不要直接開放公網。
# mochi-learning-english
