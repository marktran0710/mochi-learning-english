# Mochi prototype evaluation / 課堂展示與評估

## A. 示範腳本（約 3–5 分鐘）

1. 選 G9，匿名代號 DEMO。完成前測（可故意答錯一題以觀察記錄，不會收到提示）。
2. 練習第一題：店員問 “Hi! Welcome! What would you like to eat?”，回答 “I don't know.” → 概念檢查；再次回答 “I don't know.” → L1；再點提示進入 L2、L3；再次失敗後可顯示 L4；最後回答 “I would like a burger, please.” → 成功，下一題 L0。
3. 售完情境：“Could I have some pasta instead?” → 獨立完成；特殊需求 “Could you make it without onions?”；確認 “Yes, that is right. Thank you!”。
4. 後測新菜單，無提示完成。開啟學習紀錄、匯出 CSV，展示 peak、hint、fade 和 assessment mode。
5. 點朗讀；語音輸入後核對轉錄文字。拒絕麥克風權限，觀察錯誤不計為作答。

## B. 測試情境（研究者實測表）

| Case | 操作 | 預期觀察 | 實測結果（請填） |
|---|---|---|---|
| Strong | 正確首答 | L0、獨立首次成功 | |
| Uncertain | I don't know | 概念確認，後續失敗升級 | |
| Developing | 關鍵字後仍答錯 | L2、L3；完整示範有門檻 | |
| Fading | 有提示後答對，再做下一題 | fade 事件、下一題回 L0 | |
| Transfer | 後測新菜單 | 無提示、獨立達成 | |
| Speech error | 拒絕權限或辨識失敗 | 錯誤事件，不扣分、可鍵盤 | |
| Model failure | API key 無效或斷網 | local-fallback 記錄 | |
| Paraphrase | 語意正確但非預設句 | AI 模式應接受；人工核對 | |

## C. 人工口說規準（建議草案，未整合自動評分）

每項 0/1/2，前後測採同規準，研究者依實際錄音或現場表現評分（音檔取得須另行同意）。不把語音辨識置信度當作發音分數。

| 構面 | 0 | 1 | 2 |
|---|---|---|---|
| Task achievement | 未達成 | 部分達成 | 完整達成 |
| Language appropriateness | 難理解 | 有錯但可理解 | 清楚且適切 |
| Interaction | 無法回應 | 需追問協助 | 能適當回應追問 |
| Intelligibility | 難以理解 | 部分需重複 | 容易理解 |
| Fluency | 長時間中斷 | 有停頓但能繼續 | 能連貫完成 |

獨立性與提示層級另外用系統事件紀錄，不重複計入口說分數。此草案不是已驗證量表；至少兩位評分者校準與盲評，回報一致性及評分限制。

## D. 反思問題

- 哪個提示最有幫助？為什麼？
- 在沒有提示的情況下，你能否將同一表達運用到新菜單？
- 有哪些情境你仍希望 Mochi 提供幫助？

## E. 理論對應（待與 NotebookLM 原始文獻核對）

- ZPD：以學生當前作答與後續支持反應作為暫時判斷依據。
- Contingency：依當前錯誤與需要升級提示，使用固定代碼聚焦一個問題。
- Reducing degrees of freedom：句型開頭和填空減少語言產出負擔。
- Modeling：多次嘗試後才完整示範。
- Marking critical features：針對目標餐點、數量、價格、排除成分、確認等提示。
- Direction maintenance：任務目標和當前進度可見。
- Frustration control：鼓勵語句、可重試、可跳過、辨識錯誤不扣分。
- Fading / transfer of responsibility：成功後撤除支持，新餐廳無提示作答。
