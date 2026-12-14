# Sitemap 提交與加速收錄步驟

> 對象：Vega　適用：每次新增一批頁面（下載頁、主題素材、節慶頁、新文章）之後。
> 網站的 sitemap 由 `src/app/sitemap.ts` 在建置時產生，網址固定是 `https://english.chparenting.com/sitemap.xml`，`public/robots.txt` 已宣告 `Sitemap:` 那一行，所以 Google 遲早會自己抓到；下面的步驟是「讓它早一點」。

## 0. 先確認部署後 sitemap 是對的（1 分鐘）

1. 瀏覽器開 `https://english.chparenting.com/sitemap.xml`，應該看到 XML，不是 404。
2. 搜尋一下新網址有沒有在裡面，例如 `downloads/teachers/verb-forms`、`downloads/teachers/holidays/christmas`、`blog/how-to-teach-english-verb-forms-elementary`。
3. 沒看到的話，多半是 `NEXT_PUBLIC_BUILD_DATE` 還沒到那篇文章或那份素材的上架日（排程機制），不是壞掉。

本機也可以先檢查：`npm run build` 後開 `out/sitemap.xml`。

## 1. Google Search Console（最重要，只做這一個也夠）

網址：https://search.google.com/search-console

### 1.1 第一次：新增資源（已經做過就跳到 1.2）

1. 左上「新增資源」→ 選左邊的 **網域**，輸入 `chparenting.com`（會一次涵蓋 english.、learn. 等所有子網域），或選右邊「網址前置字元」輸入 `https://english.chparenting.com/` 只管這一站。
2. 網域方式要驗證 DNS：Google 會給一筆 `google-site-verification=…` 的 TXT 紀錄 → 到 Cloudflare 的 DNS 頁，新增 TXT 紀錄，名稱 `@`，內容貼上 → 回 Search Console 按「驗證」。通常幾分鐘內通過。
3. 網址前置字元方式可以改用 HTML 標籤驗證：把 Google 給的 `<meta name="google-site-verification" …>` 內容填進 `src/app/layout.tsx` 的 `metadata.verification.google`，部署後按驗證。

### 1.2 提交 sitemap（每次改版做一次，重複提交沒關係）

1. 左側「索引」→「Sitemap」。
2. 「新增 Sitemap」欄位輸入 `sitemap.xml`（網域資源要輸入完整網址 `https://english.chparenting.com/sitemap.xml`）→「提交」。
3. 狀態會先是「無法擷取」或「待處理」，幾小時到一天後變「成功」，並顯示「已探索的網頁」數量。
4. 數量明顯少於 sitemap 裡的條目（目前約 240 課＋下載頁＋文章，超過 600 筆）是正常的，Google 會慢慢抓；過一兩週再看「網頁」報表的「已建立索引」。

### 1.3 要求建立索引（新頁面想在幾天內出現就做這個）

1. 最上方的網址檢查欄位，貼上一個完整網址，例如 `https://english.chparenting.com/downloads/teachers/verb-forms`。
2. 等它檢查完，顯示「網址不在 Google 服務中」→ 按「要求建立索引」。
3. 一天大約可以送 10 個左右，超過會說「已達配額」。建議順序：
   - `/downloads/teachers/verb-forms`
   - `/downloads/teachers/holidays`
   - `/downloads/teachers/holidays/christmas`（最近的節慶先）
   - `/blog/how-to-teach-english-verb-forms-elementary`
   - `/blog/christmas-english-lesson-for-elementary`
   - `/downloads/teachers`、`/downloads/parents`
   - 其他五個節慶頁隔天再送。
4. 已經收錄的頁面改了內容（換標題、加段落）也可以再按一次，會重新抓。

### 1.4 之後每週看一眼

- 「索引」→「網頁」：看「為何網頁未編入索引」。常見的「已找到，目前尚未建立索引」是排隊中，不用處理；「已檢索，目前尚未建立索引」代表 Google 覺得內容太薄，去補內文。
- 「成效」：篩選「網頁」包含 `downloads`，可以看到老師是用哪些字搜到的；標題和文章小標照那些字去調。
- 「強化項目」裡若出現「學習影片」「問答」之類的項目，是 JSON-LD 被讀到了，紅字再修。

## 2. Bing Webmaster Tools（5 分鐘，順手做）

網址：https://www.bing.com/webmasters

1. 登入後選「匯入」→ 從 Google Search Console 匯入，授權一次就把資源和 sitemap 一起帶過來，不用再驗證。
2. 沒用匯入的話，「Sitemaps」→ 提交 `https://english.chparenting.com/sitemap.xml`。
3. Bing 的「URL 提交」一天可送 10 個網址，和 Google 一樣先送下載頁。

Bing 的量在台灣不大，但 DuckDuckGo、Yahoo、以及部分 AI 搜尋用的是 Bing 的索引。

## 3. 排程上新之後要不要重送？

不用。`scheduled-publish.yml` 每天 00:10 建置時 `sitemap.ts` 會自動把到期的文章和週包加進去，Google 會定期重抓 sitemap（Search Console 的 Sitemap 頁面會顯示「上次讀取」時間）。只有「想讓某一頁幾天內就出現」才需要回到 1.3 手動要求。

## 4. 常見狀況

| 狀況 | 原因 | 處理 |
|---|---|---|
| Sitemap 頁面顯示「無法擷取」超過一天 | 部署還沒完成，或 robots.txt 擋住 | 直接開 sitemap.xml 看得到就等；看不到檢查 Cloudflare Pages 部署 |
| 已探索的網頁數一直是 0 | 剛提交 | 等 24 小時 |
| 網址檢查說「已被 robots.txt 封鎖」 | 網址在 `/api/` 或 `/preview/` 下 | 這兩個路徑本來就不給抓，正常 |
| 搜尋結果出現的是 PDF 不是頁面 | Google 也會索引 PDF | 先觀察；若頁面一直輸給 PDF，在 `public/_headers` 對 `/downloads/*.pdf` 加 `X-Robots-Tag: noindex` |
| 文章收錄了但沒有縮圖 | 文章沒有 OG 圖 | 不影響收錄；要分享到 FB／LINE 再補 `cover.image` |
