# 冒險英語「持續回來下載」流量機制規劃

> 日期：2026-12-13　狀態：規劃，尚未實作　對象：Vega
> 目標：讓家長每週固定回到 english.chparenting.com 下載一份「給孩子印出來用」的素材，同時替每份素材建立一個可被 Google 索引的獨立網址。

---

## 0. 一頁摘要

- **兩條線、兩個入口**：下載頁分「我是老師」與「我是家長」。Vega 2026-12-13 補充：網站要針對職業來寫，回訪才快；她的基督教網站開放下載教案後流量就上來了。老師是「每週都要備課」的人，回訪理由最強，所以**第一版以老師那條線優先**。
- **老師端四種素材**都能從現有資料產出：每課「教案＋課堂流程」PDF、閃卡大圖版、課堂音檔 zip（現有 R2 音檔打包，不需新錄）、聽寫評量單。
- **家長端**：著色圖（唯一需要新產圖的素材，用 Canva 或 AI 批次做）、「本週回家練習」一頁（含 QR 帶回網站），加上原本規劃的單字卡、連連看類學習單、家長教案、注音單字表、進度貼紙表。
- **產出方式**：建置時用 Python（reportlab，Mac 與 GitHub Actions 都具備）讀 missions.ts 產 PDF；音檔 zip 用腳本從 R2 公開網址抓檔打包後放回 R2。不需要新主機。
- **節奏**：每週固定上新一「週包」（老師包＋家長包），沿用部落格排程建置的 `NEXT_PUBLIC_BUILD_DATE` 機制。
- **第一版（MVP）順序**：老師教案 PDF → 課堂音檔 zip → 老師閃卡 → 著色圖，加上雙入口下載頁與每份素材的獨立頁，約 5–6 個工作天（著色圖另需 Vega 產圖時間）。單字卡、連連看、家長教案移到第二版。
- **量測**：下載事件寫 Cloudflare D1（與 Supabase 搬遷計畫對齊），用 Pages Function 收，能看老師與家長各自的週回訪。
- **已定案**（第 5.4 節）：全部免登入、週四上新、白底印刷風、每頁印 QR、第一版不做 LINE／Email、12 級同步各一課、Vega 寫 L3 教案範本、著色圖 AI 批次先做 L1–L4、授權文字「可課堂使用與影印、不得販售或上傳」、年級三段對應、整島合集第二版、首頁底部加老師小卡。

## 1. 網站現況盤點：哪些東西已經可以直接變成下載素材

### 1.1 課程資料 `src/data/missions.ts`（16,534 行，240 課）

每一課（`Mission`）固定有這些欄位，全部 240 課都有：

| 欄位 | 內容 | 可以做成 |
|---|---|---|
| `words[]`（每課 8–10 個） | `en`、`zh`、`image`（emoji）、`kk` 音標、`phonics`、`phonicsSound`、`exampleSentence`／`exampleZh`（全站共 2,329 組例句） | 單字卡、單字學習單、描寫練習 |
| `sentences[]`（每課約 6 句） | `en`、`zh` | 句型卡、親子對話卡 |
| `videoScript[]`（228 課有，L2 起） | 4 行角色對話，`speaker`／`line`／`lineZh` | 親子對話卡（爸媽一角、孩子一角） |
| `talkTimePrompts[]`（241 處） | 口說提示 | 對話卡背面的「開口任務」 |
| `story[]` | 5 格角色對白、`dialogueZh`、`highlightWords` | 讀本（第二階段） |
| `focus`、`tip`、`goal` | 該課重點與小老師提醒 | 學習單上的「給爸媽的一句話」 |
| `phonicsLetters[]` | 該課自然發音重點 | 學習單標頭 |
| `challenges[]`／`reviewQuiz[]` | 題目（`spell`、`fill-blank`、`match` 題型） | 紙本小測驗（第二階段；`spell` 與 `fill-blank` 可直接印） |

匯出方式：`export const MISSIONS`、`getMissionsByLevel(level)`。課程 slug 在 `src/data/courses.ts`（`l1-letter-island` … `l12-victory-summit`），島名、世界名、島嶼圖（`public/images/islands/`）也在那裡，可以直接當 PDF 封面元素。

### 1.2 圖片素材

| 位置 | 數量 | 說明 |
|---|---|---|
| `public/words/*.png` | 897 張 | 去背單字圖，檔名＝`wordSlug(en)`（見 `src/lib/audio.ts`）。網站邏輯是「有 PNG 就用圖、沒有就用 emoji」，PDF 可以沿用同一條規則。 |
| `public/scenes/*.png` | 97 張 | 場景圖，以 emoji codepoint 命名（如 `1f308.png` ＝ 🌈），對應 `story[].image`。 |
| `public/characters/{finn,coco,polly,ruby,benny,vega}/` | 六個角色多種表情 | 對話卡的角色頭像、學習單角落裝飾。 |
| `public/images/islands/`、`public/images/worlds/` | 12 島＋6 世界 | PDF 封面。 |
| `public/images/certs/`（3 張）、`public/images/rewards/`、`public/images/badges/` | 證書、星星、寶箱、徽章 | 進度貼紙表、完課證書。 |

### 1.3 注音資料 `src/data/zhuyin.json`（今天剛加的）

L1–L2 題目的國字注音，由 `scripts/gen_zhuyin.py` 用 pypinyin 產生，有 `OVERRIDES` 破音字表。同一支工具可以替 L1–L2 的 `words[].zh`、`sentences[].zh` 標注音，做成「注音單字表」。注意：目前 `gen_zhuyin.py` 只處理題目文字，要擴到單字與句子得加一段。

### 1.4 既有 Python 工具（`scripts/`）

- `gen_zh_questions.py`：已經會用正規表示式從 missions.ts 抓題目，`ROOT`／`SRC` 常數可以直接共用；新的 PDF 腳本可以 import 它的解析邏輯，或改用 Node（下面 2.6 比較）。
- `make_calendar.py`、`make_numbers.py`、`make_blog_cover.py`：用 Pillow 畫圖，證明「程式產圖」的美術風格與字型選擇在這個 repo 已有前例。
- 本機已安裝 Pillow 11.3、reportlab 4.4、pypinyin。GitHub Actions 的 ubuntu runner 自帶 Python 3，`pip install reportlab pypinyin` 約 10 秒。

### 1.5 家長頁與導流位置

- `/parents`（`src/app/parents/page.tsx`）有「家長補給站」`SUPPLY` 卡片陣列，加一張「本週下載」卡即可。
- `/parents/companion` 是一頁式陪玩指南，文末 CTA 可以多一個「下載這一站的單字卡」。
- `MissionComplete.tsx` 過關頁已經用 `postsForLevel()` 推給爸媽一篇文章，同一個位置可以放「列印這課的單字卡」。
- 部落格文章有 `levels[]` 欄位，文章尾可以依 level 帶出對應下載。
- `Footer.tsx` 的「學習資源」清單可加「免費下載」。

### 1.6 事件追蹤 `src/lib/analytics.ts`

`track()` 寫 Supabase `ae_events`，欄位有 `kind`、`level`、`mission`、`step`、`item`、`meta`。`EventKind` 是封閉的 union type，要加 `'download'`。**重要限制**：`track()` 在家長沒勾研究同意（`hasConsent()`）時完全不送。下載行為不是學習研究資料，建議另開一個不受同意閘門限制、也不帶 `device_id` 以外身分的輕量事件（見第 4 節）。

### 1.7 建置與排程

- `next.config.ts`：`output: "export"`，建置時烘入 `NEXT_PUBLIC_BUILD_DATE`（台北日期），部落格靠它判斷哪些文章已到期。
- `.github/workflows/scheduled-publish.yml`：每天台北 00:10 用 `grep "date: \"$TODAY\""` 掃 `blog-posts*.ts`，有到期文章才建置。下載素材只要放進同一個判斷即可。
- `src/app/sitemap.ts`：手動列出各類頁面，新增下載頁要在這裡加一段。
- `public/_headers`：Cloudflare Pages 標頭，可以替 `/downloads/*.pdf` 加 `Content-Disposition` 與快取規則。

---

## 2. 可下載內容的種類與自動產出方式

分兩條線。**2A 老師端**是第一版主力（回訪最快）；**2B 家長端**是原本的規劃加上著色圖與回家練習單。每項都標「資料是否現成」。

### 2A. 老師端（第一版優先）

#### 2A.1 每課「教案＋課堂流程」PDF — 第一版第 1 順位

- **內容**：每課 2 頁 A4。第 1 頁課堂流程表，四段共 35 分鐘：暖身 5 分鐘（放影片或故事對白，`videoUrl`／`story[]`；問「你聽到哪個字」）、單字 10 分鐘（`words[]` 8–10 個，附 KK、中文、自然發音重點 `phonicsSound`，教法用固定句型：出示閃卡→全班唸→個別唸→造句）、對話 10 分鐘（`videoScript[]` 四行分角色演，`sentences[]` 六句替換練習）、遊戲 10 分鐘（從 2B.2 連連看類題型挑一個改成全班版，如 Word Search 投影或圈字搶答）。第 2 頁：單字與句型總表、`focus`（文法／發音重點）、`tip.zh` 改寫為「教學提醒」、課後作業建議（指向家長端的回家練習單）、本課網站頁 QR。
- **資料來源**：全部來自 missions.ts；每段的「怎麼帶」是固定文字，Vega 寫一次（約 10 段，比家長版多「全班／個別」的分工描述）。
- **為什麼第 1 順位**：老師每週備課一定要找素材，一份照著上就能用的教案是最強的回訪理由；也是「英文教案 下載」「國小英語 教案 pdf」這類搜尋的落地頁。
- **與家長教案（2B.3）的關係**：同一份資料、同一支腳本、不同的固定文字與時間配置，兩個版型共用八成程式。

#### 2A.2 單字閃卡大圖版 — 第一版第 3 順位

- **內容**：A4 一字一張，橫式。正面：單字圖（`public/words/<slug>.png`）放大至整頁、下方英文大字；背面：中文、KK、例句。給老師舉著用或貼白板，與家長端的 2×4 小單字卡（2B.1）分開輸出。
- **資料來源**：`words[]`，每課一份 8–10 頁，另出「整島合集」給老師一次印完。
- **無圖單字處理**：約三分之一單字沒有去背圖，閃卡版面改成「大字＋KK＋例句」的純文字卡，仍可用。

#### 2A.3 課堂用音檔打包 zip — 第一版第 2 順位

- **內容**：每課一個 zip，內含該課單字音（`lessons/L{n}/words/<slug>.mp3`）、拆讀音（`<slug>-blend.mp3`，音→音節→字）、例句音（`<slug>-ex.mp3`）、對話（`L{n}/m{id}/d{i}.mp3`）、句型帶讀（`s{i}.mp3`），加一份 `README.txt` 列出每個檔案對應的文字與中文、以及授權文字。老師在教室沒網路或投影機不方便時直接放。
- **資料來源**：全部已在 R2 公開 bucket `adventure-audio`（`src/lib/audio.ts` 的 `lessonPath` 定義路徑），**不需要新錄**。
- **產出方式**：`scripts/build_audio_zips.py` 讀 missions JSON，依 `lessonPath` 規則組出網址清單，HEAD 檢查哪些檔案存在（拆讀音目前只確定 L2 有，高年級要跑一次才知道覆蓋率），下載後 zip，上傳到 R2 `adventure-audio/downloads/L{n}/m{id}-audio.zip`。網站只放連結，不進 `public/`（240 個 zip 估 1–3 GB，不能放 Pages）。只在 missions.ts 或音檔更新時重跑，不綁每日建置。
- **大小**：每課約 30–60 個 mp3，約 3–8 MB，手機也能下。

#### 2A.4 評量單／聽寫單 — 第一版候補，第二版確定

- **內容**：每課一頁。① 聽音寫字：老師播 `<slug>-blend.mp3`（音→音節→字）或念單字，學生寫在四線格；題號對應 zip 裡的檔名，老師不用自己排序。② 聽句選圖／填空：從 `challenges[]` 的 `listen-pick`、`fill-blank` 挑 5 題，答案頁另附。③ 口說評分欄：`talkTimePrompts` 當口試題，三格勾選。
- **資料來源**：`words[]`、`challenges[]`、`talkTimePrompts[]`，加 zip 檔名對照。
- **為什麼候補**：版型簡單，但要跟 2A.3 的 zip 檔名綁在一起，等 zip 做完再做最省事。

### 2B. 家長端

優先順序依「現有資料是否足夠」與「家長會不會每週想要」排。

#### 2B.1 單字卡 PDF（Flashcards）— 第二版（原第一優先，依 Vega 指示讓老師線先上）

- **內容**：每課一份，A4 直式，每頁 8 張（2×4），正面：單字圖（`public/words/<slug>.png`，無圖用大字 emoji 的替代：印刷時 emoji 字型不穩，建議無圖時改印單字首字母大寫＋彩色底）＋英文單字；背面：中文、KK 音標、例句中英。沿摺線對摺就是雙面卡。
- **資料來源**：`words[]` 全部欄位，一行都不用新寫。
- **變化**：同一份資料另輸出「圖卡／字卡分開」版，給低年級配對遊戲用。
- **產出量**：240 課 × 1 份＝240 份，另加 12 份「整站單字卡」（每島 160–200 字）。

#### 2B.2 單字學習單 PDF（Worksheet）— 併入 2B.6 連連看類學習單的第 2 頁

- **內容**：每課一頁 A4，四區：① 看圖寫字（圖＋四線格描寫，L1–L4 給虛線字母描寫，L5 起只給空格）② 連連看（英文↔中文，順序打亂）③ 句子填空（從 `challenges[]` 挑 `fill-blank` 題型 3 題，去掉選項）④ 給爸媽的一句話（`tip.zh` 或 `focus`）。
- **資料來源**：`words[]`、`challenges[]`、`tip`／`focus`。
- **為什麼第一優先**：這是台灣家長 Google 搜尋量最大的那類東西（「國小英文學習單 下載」「英文單字 練習 pdf」），且每課一份就有 240 個獨立 SEO 落地頁。

#### 2B.3 親子對話卡（Talk Cards）— 第二階段優先

- **內容**：每課一張 A4 橫式，左欄爸媽台詞、右欄孩子台詞（從 `videoScript[]` 4 行對話拆角色），下方 `sentences[]` 六句當「今天的六句話」，再加 `talkTimePrompts` 當開口任務；每行附中文。
- **資料來源**：`videoScript[]`（228 課有，L1 有 12 課沒有，改用 `story[]` 對白代替）。
- **為什麼值得**：直接對應 Vega 部落格一直在講的「每天 10 分鐘、爸媽先示範一次」。對話卡是「不會英文的爸媽也能照念」的具體工具，分享到社群的意願高。

#### 2B.4 注音單字表（L1–L2）— 第二階段

- **內容**：每島一份，單字的中文旁標注音、英文旁標 KK；孩子還不識字時，爸媽不在也能自己對照。
- **資料來源**：`words[]` ＋ `gen_zhuyin.py` 擴充。
- **工作量**：主要是擴 `gen_zhuyin.py` 的輸入範圍與破音字校對；版面可共用 2.1 的模板。
- **為什麼第二階段**：只有 L1–L2 共 40 課適用，但這群家長（幼兒園到小一）正是最需要「印出來貼在冰箱」的人，而且注音是台灣獨有，SEO 競爭少。

#### 2B.5 進度貼紙表／完課證書 — 第二階段

- **內容**：每島一張 20 格貼紙表（每課一格，格內印 `themeEmoji` 與課名），完成 20 課印出「XX 島畢業證書」（素材已有 `public/images/certs/`）。
- **資料來源**：`getMissionsByLevel()` 的 `title`／`themeEmoji`，證書加孩子姓名欄留白。
- **變化（之後）**：登入家長的「個人化證書」可以在前端用 Canvas 把 Supabase 進度與孩子名字畫上去再存 PNG，不用後端。這一項比較適合當「登入才有」的誘因。

#### 2B.6 連連看類遊戲學習單（Vega 指定，第二版）

「連連看之類」在這裡指不用寫字、用線條與圈選就能完成的紙上遊戲。這類最適合低年級，也是家長搜尋量最大的「英文學習單」類型。從 missions.ts 可以自動產出的題型與可行性：

| 題型 | 資料來源 | 自動產出可行性 | 說明 |
|---|---|---|---|
| **英文↔中文連連看** | `words[].en`／`zh` | ◎ 全自動 | 左欄英文、右欄中文打亂順序，8–10 組。 |
| **英文↔圖連連看** | `words[].en` ＋ `public/words/<slug>.png` | ○ 有圖的字才行 | 897 張圖約覆蓋三分之一單字；一課至少 4 個字有圖才產這題，不夠就退回英中版。 |
| **圈出正確的字（三選一）** | `words[]`，干擾項取同課其他字或換一個字母的錯拼 | ◎ 全自動 | 圖＋三個候選字，圈一個。錯拼用程式換母音（cat→cet、cot），L2 自然發音課效果特別好。 |
| **找一找（Word Search）** | `words[].en` | ◎ 全自動 | 10×10 字母格藏 6–8 個字，程式隨機排、保證可解。L3 起單字變長要放大到 12×12。 |
| **單字迷宮／走對路** | `words[]` 與 `challenges[]` 的 `listen-pick` 選項 | ○ 要設計一次模板 | 從起點依「對的拼法」走到終點。版型固定、填字自動。 |
| **句子重組（剪下排好）** | `sentences[].en` | ◎ 全自動 | 一句切成字塊、打亂印在虛線格裡，孩子剪下排序。L3 起句子夠長才有意思。 |
| **配對卡（圖卡／字卡）** | 同單字卡 | ◎ 已在 2B.1 | 剪下來玩記憶配對。 |
| **填空選字（圈選版）** | `challenges[]` 的 `fill-blank`（全站 1,215 題，含選項） | ◎ 全自動 | 把題目與四個選項直接印出來圈選，不用抄寫。 |
| **拼拼看（補字母）** | `challenges[]` 的 `spell`（654 題，題目本身就是「c _ t」） | ◎ 全自動 | 題幹已經寫好空格，唯一要寫字的題型，低年級可改成「圈出缺的字母」三選一。 |
| **配對題** | `challenges[]` 的 `match`（663 題） | △ 要過濾 | 很多 `match` 題的選項是 emoji（如 `fork-🍴`），印刷不穩，只取純文字選項的題。 |

**版面建議**：每課一份 2 頁。第 1 頁三個遊戲（英中連連看、圈出正確的字、找一找），第 2 頁兩個（句子重組或填空圈選、拼拼看），右下角「貼紙格」讓家長貼獎勵。L1–L2 不出句子重組，改成英圖連連看。答案頁另附一頁（家長要）。

**實作重點**：每種題型寫成一個 reportlab 函式（輸入一課的 `Mission` JSON，輸出一個區塊），`gen_downloads.py` 依級數組合。打亂順序要用固定種子（`seed = level*100 + mission`），每次建置產出的 PDF 才會一樣，不然每次部署檔案都變、瀏覽器快取全失效。

#### 2B.7 給家長的教案（Vega 指定，第二版；與老師教案 2A.1 共用八成程式）

「教案」是給家長在家帶孩子複習的一頁式流程：不會英文的家長照著唸就能帶 10–15 分鐘。這一類**不是**把資料排進表格，而是把資料「套進固定的教學腳本」，所以要分「固定文字」與「自動填入」兩部分：

| 教案段落 | 固定文字（Vega 寫一次） | 自動填入（missions.ts） |
|---|---|---|
| **今天學什麼** | — | `title`／`titleEn`、`focus`（228 課有）、`goal.zh`（221 課有，故事任務目標，很適合當開場） |
| **暖身 2 分鐘：先聽** | 「打開網站這一課，一起看一次影片／聽一次故事。問孩子：你聽到哪個字？」 | 課程頁連結＋QR、`videoUrl` 有的課寫「有影片」 |
| **單字 4 分鐘：看圖說字** | 「你指圖、孩子說英文；說不出來你先說一次，他跟一次。不糾正發音。」 | `words[]` 8–10 個，每字附中文、KK、有圖就印小圖；家長用的「怎麼唸」用 KK 加一句中文提示（`phonicsSound`，如「/æ/ 像張大嘴說『欸』」需 Vega 寫一張對照表，約 40 個音） |
| **句型 3 分鐘：你問我答** | 「你唸中文，孩子說英文；或你唸英文上半句，他接下半句。」 | `sentences[]` 六句中英對照；`videoScript[]` 四行對話標好「家長角」「孩子角」 |
| **遊戲 3 分鐘** | 「選一個：」 | 從 2B.6 的遊戲中挑一題印在這裡（找一找或圈字），或指向同課的遊戲學習單（2B.6） |
| **開口任務** | 「請孩子完成下面任務，做到就貼一張貼紙。」 | `talkTimePrompts[]` |
| **給爸媽的小提醒** | — | `tip.zh`（46 課有）；沒有的課用該島的通用提醒（Vega 寫 12 段，一島一段） |
| **今天做到了嗎** | 三格打勾：聽了、說了、玩了 | — |

**可行性評估**：

- **資料端：高。** 每課都有 `words`、`sentences`、`talkTimePrompts`；`focus`／`goal` 覆蓋 9 成以上，`tip` 只有 46 課，缺的用島級通用文字補，不會有空段落。
- **內容端：中，取決於 Vega 的一次性投入。** 需要她寫三組固定文字：① 每個教案段落的「怎麼帶」指令（約 8 段，可直接改寫自 `/parents/companion` 與「低年級小孩學英文，家長怎麼陪？」那篇）；② 12 島的通用提醒各一段；③ 約 40 個 `phonicsSound` 的中文發音提示（L1–L4 用得到，L5 起可省略）。合計約半天的寫作。
- **分級差異**：L1–L2 教案要用 2B.4 的注音標中文、刪掉「句型你問我答」改成「跟著唸」；L7 起文法課（`focus` 是文法點）把「單字」段縮短、加「句型比一比」段（`sentences[]` 裡通常是肯定／否定／問句成對出現，程式可以依句首詞分組）。這些規則寫在腳本裡，不用人工分課。
- **與部落格的關係**：每週的配套文章可以直接引用那週教案的內容，教案是「做」、文章是「為什麼這樣做」，兩者互連。

**版面建議**：A4 直式一頁（兩面：正面流程、背面單字與句型表），標頭印島名與課名、右上角 QR 連到課程頁、頁尾印「下一課：{下一課課名}」製造回來的理由。

#### 2B.8 著色圖 — 第一版第 4 順位（唯一要新產圖的素材）

- **內容**：每課一張 A4 線稿，主題是該課 1–2 個代表單字（`words[0..1]`）或 `story[]` 場景，下方印英文單字與中文、四線格描寫一行、本課 QR。低年級家長最常搜「英文 著色 下載」，也是最容易被分享到社群的素材。
- **為什麼不能全自動**：現有 897 張 `public/words` 是彩色去背圖，用 Pillow 邊緣偵測轉線稿品質參差，Vega 之前也判斷不可行。要新產線稿。
- **產出方式（Vega 已定 A 案，先做 L1–L4；B 案保留備用）**：
  - A. **AI 批次生圖**：沿用 repo 既有的生圖指令文件（`單字圖生成指令.md`、`課程介紹頁生圖指令.md`）風格，寫一份「兒童著色線稿」提示詞模板，由腳本依 240 課的代表單字批次送出，產 `public/coloring/l{n}-m{id}.png`；Vega 抽查替換不好的。成本看模型，240 張約數百元台幣。
  - B. **Canva 批次**：用 Canva 的線稿元素與批次建立功能，一島 20 張一次做；品質穩但手工多，適合先做 L1–L4 的 80 張。
- **PDF 組版**：有線稿檔後，排版（加單字、四線格、QR、頁尾）由同一支 `gen_downloads.py` 自動做。
- **先做哪些**：L1–L4（低年級，著色需求最高）80 張先上，L5 以上看下載數據再決定。

#### 2B.9 「本週回家練習」一頁 — 第一版第 5 順位（隨老師教案一起出）

- **內容**：一頁 A4，給老師發回家、或家長自己印：本課單字表（英中）、三句句型、一個小任務（`talkTimePrompts[0]`）、家長簽名欄、**大 QR code 連到本課網站頁**（紙本把人帶回網站，是整個機制的回流點）。
- **資料來源**：全部 missions.ts；QR 用 reportlab 內建。
- **定位**：老師端與家長端都列這一份，是兩條線的交會點。

### 2C. 技術方案：怎麼從 missions.ts 自動產 PDF

**建議：Python ＋ reportlab，建置時執行。**

```
scripts/gen_downloads.py
  ├─ 讀 src/data/missions.ts  → 用 Node 一行把 MISSIONS 轉成 JSON（最穩）：
  │     node -e "require('ts-node/register'); ..." 太重；
  │     改用 npx tsx scripts/dump-missions.ts > .cache/missions.json（tsx 要新增為 devDependency，執行約 1 秒）
  ├─ 讀 .cache/missions.json
  ├─ 字型：Noto Sans TC（repo 內放一份 .otf，約 8MB；GitHub runner 沒有中文字型，不放就全是方塊）
  ├─ 每課產（老師端）：public/downloads/l{level}/m{id}-lesson-plan.pdf、m{id}-flashcards-large.pdf、m{id}-quiz.pdf
  ├─ 每課產（家長端）：m{id}-homework.pdf（回家練習）、m{id}-coloring.pdf、m{id}-flashcards.pdf、m{id}-games.pdf、m{id}-parent-guide.pdf、m{id}-talk-cards.pdf
  ├─ 音檔 zip 另由 scripts/build_audio_zips.py 產到 R2（不進 public/）
  ├─ 每島產：public/downloads/l{level}/all-flashcards.pdf
  └─ 寫 src/data/downloads.json（清單：路徑、標題、頁數、檔案大小、所屬課、上架日期）
```

- **為什麼不用 Node 產 PDF**：pdfkit／pdf-lib 處理中文字型與排版比 reportlab 麻煩，且 repo 內 Pillow 工具鏈已經成熟。只用 Node 做「TS → JSON」這一步，避免用正規表示式解析 16,000 行的 TS。
- **為什麼建置時產而不是先產好 commit 進 repo**：240 課 × 多種 ≈ 1,500–2,000 個 PDF，約 400–800 MB，commit 進 git 會讓 repo 膨脹，Cloudflare Pages 也有單檔 25 MB 與總檔數 20,000 的限制（檔數沒問題，大小要注意「整島單字卡」別超過 25 MB）。建置時產出 1–2 分鐘可接受。
- **替代方案（如果建置時間介意）**：產好後上傳 R2（`adventure-audio` bucket 已有，或新開 `adventure-downloads`），網站只放連結。缺點是「排程露出」要自己管 R2 的檔名，建議第一版先放 `public/downloads/`，之後再搬。
- **PDF 內嵌版權與來源**：每頁頁尾印「english.chparenting.com ｜ 冒險英語 ｜ 可用於課堂教學與影印，不得販售或上傳到其他平台」（Vega 已定），分享出去的 PDF 本身就是導流。

---

## 3. 「持續回來」的節奏設計

### 3.1 每週固定上新：週四 00:10 一個「週包」

- 一個週包＝「本週推薦課」的老師包（教案、音檔 zip、閃卡大圖版）＋家長包（著色圖、回家練習單；第二版加入單字卡、連連看、家長教案）＋ 一篇配套文章（現有排程文章已是每週兩篇，週四那篇可以直接對應）。
- **為什麼週四**：老師多在週末或週日晚上備下週課，家長週末才有時間印，週四上新給兩邊都有兩三天看到。可改，見第 5 節。
- **怎麼決定「本週推薦課」**：建一張時間表 `src/data/download-schedule.ts`，每週對應 12 級各一課（12 份），第 1 週 L1–L12 的 m1，第 2 週 m2…20 週走完一輪。這樣每個級數的家長每週都有新的，而不是「這週只有 L3 的家長有東西」。
- **排程露出**：PDF 一次全產好，`downloads.json` 裡每份帶 `publishAt`；下載頁只列 `publishAt <= NEXT_PUBLIC_BUILD_DATE` 的，sitemap 同樣過濾。`scheduled-publish.yml` 的判斷多一行：`grep "publishAt: \"$TODAY\"" src/data/download-schedule.ts`，有到期就建置。這與部落格排程完全同一套機制。
- **為什麼不一次全開放**：全開放只有一次流量；分週開放才會有「每週回來」的理由，也讓 Google 看到持續更新。但「已經學到 L5 的孩子，L5 的卡還沒上」會被家長抱怨，所以折衷：**依孩子目前所在的課，過關頁永遠可印「這一課」的三份**（不受排程限制，因為網址不在公開下載頁、也不進 sitemap）；公開下載頁與 SEO 落地頁才照週排程。

### 3.2 依孩子級數推送（家長端）與依任教級數推送（老師端）

- 老師端：第一次進老師總覽問「你教幾年級」，對應到島（小一二→L1–L4、小三四→L5–L8、小五六→L9–L12），存 localStorage；之後總覽第一區塊顯示該範圍本週上新的教案。不需登入。

- 本機已有 `loadProgress()`、`currentIsland()`（`src/lib/missionProgress.ts`）與多孩子檔案（`src/lib/kids.ts`）。下載總覽頁第一區塊「給 {孩子名} 的本週素材」：讀 active kid 的 island，顯示該島本週上新的三份；沒有進度的訪客顯示 L1。
- `/parents` 的 `SUPPLY` 卡片加「本週下載」，副標動態寫「{島名}・第 X 課 單字卡已上新」。
- 過關頁 `MissionComplete.tsx`：在 `parentPost` 旁加「🖨 印這課的單字卡」，點了直接開 PDF。這是「下載」最自然的時機（孩子剛過關、家長在旁邊）。

### 3.3 下載頁「老師／家長」雙入口、「本週新上」與 SEO 結構

```
/downloads                         入口頁：兩張大卡「我是老師」「我是家長」＋本週新上（兩邊各列）
/downloads/teachers                老師總覽：本週老師包（NEW 標）、依島分類；每島列教案／音檔 zip／閃卡／評量單
/downloads/parents                 家長總覽：本週家長包、依孩子級數推送（讀本機進度）、依種類分類
/downloads/teachers/l3-market-street            老師島頁：20 課 × 老師端素材，未上架的顯示「X 月 X 日上新」
/downloads/parents/l3-market-street             家長島頁：同上，家長端素材
/downloads/teachers/l3-market-street/m5-lesson-plan     單份素材獨立頁（SEO 落地頁）
/downloads/parents/l3-market-street/m5-coloring
```

- **為什麼分兩個入口**：老師與家長搜尋的字不同（「教案」「學習單」「課堂活動」對「著色」「單字卡」「在家練習」），頁面標題與文案要分開寫才會被對到；兩邊看到的清單也不同，不分開會互相干擾。入口選擇存 localStorage（`ae_download_role`），下次直接進對應總覽。
- **每份素材一個獨立頁**：老師端 `title` 格式「{課名中文} 英語教案 PDF 免費下載｜{島名} 第 {n} 課｜35 分鐘課堂流程」，家長端「{課名中文} 英文著色圖／單字卡 PDF 免費下載｜{島名} 第 {n} 課」。`description` 寫出這課的 8 個單字（Google 會拿去配長尾字）。頁面放 PDF 第一頁預覽圖（建置時另畫一張 PNG，1200×630 兼 OG 圖）、單字列表（HTML 文字，不只圖）、下載按鈕、「這課在網站上怎麼玩」連到課程頁、同課的其他素材（老師頁連到家長端的回家練習單，反之亦然）。
- **結構化資料**：每頁加 `LearningResource` JSON-LD，`audience` 老師端填 `teacher`、家長端填 `parent`，`learningResourceType` 填 `lesson plan`／`worksheet`／`flashcards`／`audio`。
- **「未上架」頁面策略**：未到 `publishAt` 的素材頁**不產生**（`generateStaticParams` 過濾），避免 Google 索引空頁。島頁上只顯示「即將上新」文字，不給連結。
- **sitemap**：`sitemap.ts` 加一段跑 `downloads.json`，`lastModified` 用 `publishAt`，`changeFrequency: 'weekly'`。
- **下載頁的 `_headers`**：

  ```
  /downloads/*.pdf
    Cache-Control: public, max-age=604800
    Content-Disposition: inline
  ```
  用 `inline` 讓手機點了直接預覽，再由瀏覽器分享或列印。音檔 zip 在 R2，用 R2 自己的 `Content-Disposition: attachment` 設定。

### 3.4 Email／LINE 提醒的可行性（Vega 已定：第一版都不做，保留為第二版選項）

| 方案 | 可行性 | 成本 | 說明 |
|---|---|---|---|
| **LINE 官方帳號 ＋ 每週一則圖文訊息** | 高，**建議第一步** | 免費方案每月 200 則訊息（好友數 200 以下免費；超過要付費方案）；人工發送 | 台灣家長最有效。網站放「加 LINE 每週收單字卡」QR；每週四 Vega 手動發一則，內容就是週包頁的連結。不需要寫程式，但訊息額度跟好友數綁定，要看成長速度決定升級。 |
| **LINE Messaging API 自動推播** | 中 | 需要一個 Cloudflare Worker ＋ 排程，好友 ID 存 Supabase | 等好友數超過人工發送能負荷再做。 |
| **Email 電子報** | 中 | 現有登入已收 Email，但**沒有行銷同意**，不能直接拿來發電子報 | 要另外加「訂閱每週教案／單字卡」勾選框，存 D1 `ae_subscribers` 表（老師端尤其值得做：備課老師最願意留 Email）；寄送用 Cloudflare Email Service（repo 有 cloudflare-email-service skill 可參考）或 Resend 免費額度 3,000 封/月。每週四由 GitHub Actions 排程觸發一個 Worker 寄出。工作量約 2 天。 |
| **瀏覽器推播（Web Push）** | 低 | 已有 `sw.js`／PWA，但 iOS 家長裝 PWA 的比例低 | 不建議。 |

第二版若要做，建議順序：LINE 官方帳號人工發 → Email 訂閱（D1 存名單，老師端最願意留 Email）→ LINE API（好友過 200 再評估）。

### 3.5 讓家長「回來」的其他小機制

- **下載頁顯示「下週預告」**：下週要上的課名與單字，製造期待。
- **收集進度**：每島 20 課的貼紙表讓家長有理由每週回來印下一張貼紙（2.5）。
- **社群素材**：每週四同一天在 FB／IG 發「本週單字卡」貼文，圖就用 PDF 預覽圖。這與現有 `social-post` 流程可以合併。

---

## 4. 流量與轉換的量測

### 4.1 事件設計

**存放處改為 Cloudflare D1**（Vega 2026-12-13：其他站都已搬到 Cloudflare，冒險英語的 Supabase 搬遷另有計畫 `docs/cloudflare-migration-plan.md`）。下載事件是新東西，直接寫在對的地方，不要再往 Supabase 加表。

1. Pages Function `functions/api/events.ts`：`POST`，寫入 D1 表 `ae_public_events`（`device_id`、`kind`、`role`、`level`、`mission`、`item`、`meta`、`created_at`），不讀 cookie、不收個資。若搬遷計畫先完成，就用它建好的 D1 與同一支 `POST /api/events`，加 `role` 欄位即可。
2. 前端 `src/lib/analytics.ts` 新增 `trackPublic(e)`：**不檢查 `hasConsent()`**，用 `fetch` 打上面的 API，失敗就算了。`EventKind` 加 `'download'`。
3. 隱私頁 `/privacy` 補一句「下載行為會匿名記錄以統計受歡迎的素材」。

事件：

| kind | step | item | meta | 觸發點 |
|---|---|---|---|---|
| `download` | `view` | `l3/m5-lesson-plan` | `{ role: 'teacher' \| 'parent', from: 'downloads-page' \| 'mission-complete' \| 'parents' \| 'blog' }` | 開啟素材獨立頁 |
| `download` | `file` | 同上 | `{ role, from, week: '2026-W51', kind: 'pdf' \| 'zip' }` | 點下載按鈕 |
| `download` | `week-hub` | `2026-W51` | `{ role }` | 開啟本週週包頁 |
| `download` | `role-pick` | `teacher` \| `parent` | – | 入口頁選身分 |

### 4.2 回訪定義與 SQL

- **週回訪率**：某週有 `download/file` 的 `device_id`，在下一週又有任何 `download` 事件的比例。**老師與家長分開算**（`role`），預期老師的回訪率明顯高於家長，這是驗證「針對職業」假設的關鍵數字。
- **素材→學習轉換**：有 `download/file` 的 `device_id`，7 天內有 `lesson_start`（`ae_events`，需同意）的比例。這一項只能看有同意的子集，寫報表時要註明。
- **來源拆解**：`meta.from` 看下載是從過關頁、家長頁、部落格還是 Google 直接進來（Google 直進會沒有 `from`，用 `document.referrer` 補 `meta.ref`）。

```sql
-- 每週下載數與不重複裝置數
select date_trunc('week', created_at) w, count(*) files, count(distinct device_id) devices
from ae_public_events where kind='download' and step='file' group by 1 order by 1;
-- （D1 是 SQLite：date_trunc 改用 strftime('%Y-%W', created_at)）

-- 週回訪：上週下載過、本週又回來
with wk as (
  select distinct device_id, date_trunc('week', created_at) w
  from ae_public_events where kind='download')
select a.w, count(*) returned
from wk a join wk b on a.device_id=b.device_id and b.w = a.w + interval '1 week'
group by 1 order by 1;
```

### 4.3 搜尋端

Google Search Console 替 `/downloads/` 路徑建一個篩選器，每月看曝光與點擊；目標是三個月內看到「學習單」「單字卡」相關查詢進入前 20 名。另外 Cloudflare Pages 的 Web Analytics 可看 PDF 檔的請求數，跟 `download/file` 事件交叉驗證（PDF 直接被分享出去的下載不會有事件，兩者的差就是「口碑外溢」）。

---

## 5. 實作順序、要改的檔案、工作量、決定紀錄

### 5.1 第一版（MVP）：約 5–6 個工作天，老師線優先

順序依 Vega 指示：老師教案 PDF → 課堂音檔 zip → 老師閃卡 → 著色圖。單字卡、連連看類、家長教案移到第二版。

| 步 | 做什麼 | 檔案 | 預估 |
|---|---|---|---|
| 1 | TS → JSON：`npm i -D tsx`；`scripts/dump-missions.ts` 用 tsx 把 `MISSIONS`、`COURSES` 輸出到 `.cache/missions.json`；`package.json` 加 `"predownloads"` 與 `"downloads"` script，`build` 前串接 | `scripts/dump-missions.ts`、`package.json`、`.gitignore`（加 `.cache/`、`public/downloads/`） | 0.5 天 |
| 2 | **老師教案 PDF**（2A.1）：`scripts/gen_downloads.py` 的第一個版型，四段課堂流程＋單字句型總表＋QR；放字型 `scripts/fonts/NotoSansTC-*.otf`；輸出 `public/downloads/...` 與 `src/data/downloads.json` | `scripts/gen_downloads.py`、`scripts/fonts/`、`scripts/requirements.txt` | 1.5 天 |
| 2b | 教案固定文字：**Vega 先寫 L3 一課完整教案當範本**，實作者抽成四段「怎麼帶」約 10 段與 12 島教學提醒，存成資料檔；範本到手前用佔位文字跑版型 | `src/data/lesson-plan-text.ts` | Vega 半天＋抽句型 0.25 天 |
| 3 | **課堂音檔 zip**（2A.3）：`scripts/build_audio_zips.py` 依 `lessonPath` 規則組網址、HEAD 檢查覆蓋率、下載、zip（含 README.txt）、`wrangler r2 object put` 上傳；輸出覆蓋率報表給 Vega 看哪些級沒有拆讀音 | `scripts/build_audio_zips.py`、`downloads.json` 加 zip 連結 | 1 天 |
| 4 | **老師閃卡大圖版**（2A.2）＋**回家練習單**（2B.9）：兩個簡單版型加進 `gen_downloads.py` | `scripts/gen_downloads.py` | 0.5 天 |
| 5 | **著色圖**（2B.8）：已定 A 案，AI 批次生 L1–L4 共 80 張線稿到 `public/coloring/`，Vega 抽查；腳本做排版（單字、四線格、QR） | `public/coloring/`、`scripts/gen_coloring_prompts.py`、`scripts/gen_downloads.py` | 提示詞與批次 0.5 天、排版 0.25 天、Vega 抽查另計 |
| 6 | 排程表：`src/data/download-schedule.ts`，20 週 × 12 級；`publishAt` 從 Vega 決定的起始週四開始 | `src/data/download-schedule.ts` | 0.25 天 |
| 7 | 頁面：雙入口 `/downloads`、`/downloads/teachers`、`/downloads/parents`、各自的島頁與素材獨立頁；metadata、JSON-LD、預覽圖；老師端「你教幾年級」、家長端讀孩子進度 | `src/app/downloads/**`、`src/lib/downloads.ts` | 1.25 天 |
| 8 | 導流入口：`/parents` 的 `SUPPLY` 加卡；`MissionComplete.tsx` 加「印這課的回家練習單」；`Footer.tsx` 加「老師資源」「家長下載」；首頁**底部**加一張「給老師」小卡（不動主視覺） | `src/app/parents/page.tsx`、`src/components/mission/MissionComplete.tsx`、`src/components/Footer.tsx`、`src/app/home/page.tsx` | 0.25 天 |
| 9 | 量測：Pages Function `functions/api/events.ts` 寫 D1；`analytics.ts` 加 `trackPublic`；`/privacy` 補說明 | `functions/api/events.ts`、`wrangler.jsonc`（D1 binding）、`src/lib/analytics.ts`、`src/app/privacy/page.tsx` | 0.5 天（若搬遷計畫已建好 D1 與 API，降為 0.25） |
| 10 | 建置與排程：兩個 workflow 加 `setup-python` ＋ `pip install -r scripts/requirements.txt` ＋ `npm run downloads`；`scheduled-publish.yml` 到期判斷加 `download-schedule.ts`；`sitemap.ts` 加下載頁；`_headers` 加 PDF 規則 | `.github/workflows/deploy.yml`、`.github/workflows/scheduled-publish.yml`、`src/app/sitemap.ts`、`public/_headers` | 0.25 天 |

注意：`MissionComplete.tsx` 今天另一個 session 剛改過練習體驗，步驟 8 的改動要等那邊穩定後再做，且只加一個連結區塊。步驟 9 與 Supabase 搬遷 session 有重疊，實作前先看 `docs/cloudflare-migration-plan.md` 進度，避免兩邊各建一個 D1。

### 5.2 第二階段（MVP 上線兩週後，看數據再排）

- 老師評量單／聽寫單（2A.4）：0.5 天，綁 zip 檔名。
- 家長端原第一版項目：單字卡 2×4（2B.1）0.5 天、連連看類學習單五個題型（2B.6）1.5 天、家長教案（2B.7）1 天。

- 親子對話卡（2B.3）：版型 0.5 天，接進既有流程 0.25 天。
- 連連看類進階題型（2B.6 的單字迷宮、句子重組、英圖連連看）：各 0.25–0.5 天。
- 注音單字表（2B.4）：擴 `gen_zhuyin.py` 到 `words`／`sentences` 0.5 天，校對破音字由 Vega 看 `zhuyin-review.md`，版型 0.5 天。
- 進度貼紙表與證書（2B.5）：0.5 天。
- Email 訂閱（3.4）：訂閱表單＋D1 表＋Cloudflare Email Service Worker＋每週排程，約 2 天。
- 每週 FB／IG 貼文自動產圖：用 PDF 預覽圖，0.5 天。

### 5.3 風險與限制

- **建置時間**：目前 Next 建置約數分鐘；第一版約 1,200 個 PDF 預估多 2–3 分鐘。超過可改成只在 `download-schedule.ts` 或 `missions.ts` 有變動時才重產（用 hash 快取進 GitHub Actions cache）。
- **Cloudflare Pages 檔案限制**：單檔 25 MB，整島單字卡 PDF 要壓圖（PNG 轉 JPEG 85%，長邊 600px）。
- **字型授權**：Noto Sans TC 是 SIL Open Font License，可內嵌 PDF 與商用，沒問題。
- **emoji 在 PDF**：reportlab 不會畫彩色 emoji。沒有 `public/words/` 圖的單字（約 1/3），學習單要有替代設計（彩色首字母圓標或留白讓孩子自己畫），這也是個「親子互動」賣點。
- **內容正確性**：PDF 把 missions.ts 的錯字放大印出來給老師與家長，老師會比家長更挑，上線前至少看完 L1–L3 的輸出。既有 `scripts/audit-content.ts` 可以先跑一次。
- **音檔覆蓋率**：拆讀音 `-blend.mp3` 目前只確定 L2 有（`L2-拆音音檔清單.md`），其他級要跑腳本才知道；zip 的 README 要如實列「本課沒有拆讀音」，不要留空檔名。
- **音檔授權**：ElevenLabs 合成語音的商用授權允許散布音檔，但 zip 流到外面後無法控制用途，授權文字要寫清楚「限課堂教學、不得販售或上傳到其他平台」。
- **著色圖品質**：AI 線稿常有斷線、閉合不全，印出來孩子不好塗；每張都要 Vega 看過，這是第一版唯一無法全自動的環節。

### 5.4 決定紀錄（Vega 2026-12-13 已定案）

| # | 事項 | 決定 | 對實作的影響 |
|---|---|---|---|
| 1 | 下載要不要登入／留 Email | **全部免登入**，含老師端音檔 zip | 不做訂閱表單；zip 之後再視數據當訂閱誘因 |
| 2 | 每週上新日 | **週四** 台北 00:10 | `download-schedule.ts` 的 `publishAt` 全部落在週四；第一個上新日＝MVP 上線後第一個週四 |
| 3 | PDF 美術方向 | **白底印刷風**，標頭用島嶼色，單字圖彩色 | `gen_downloads.py` 不載入羊皮紙背景圖，省墨也省檔案大小 |
| 4 | PDF 印 QR 連回課程頁 | **要**，每份都印 | reportlab 內建 QR，老師教案、回家練習單、著色圖都放 |
| 5 | 提醒管道（LINE／Email） | **第一版都不做**，先靠 SEO 與社群貼文 | 3.4 節保留為第二版選項；每週四的 FB／IG 貼文仍建議做 |
| 6 | 隱私頁文字 | 採用：「下載行為會以匿名方式記錄，用來統計受歡迎的素材，不含任何個人資料」 | 直接寫進 `src/app/privacy/page.tsx` |
| 7 | 本週推薦課範圍 | **12 級同步各一課**，20 週走完一輪 | 排程表 20 × 12 |
| 8 | 老師教案固定文字 | **Vega 自己寫 L3 一課的完整教案當範本**，再由實作者抽成固定句型與 12 島提醒 | 步驟 2b 改為「等 Vega 的 L3 範本」；範本到手前先用佔位文字跑版型 |
| 9 | 著色圖線稿 | **AI 批次生圖，先做 L1–L4 共 80 張**，Vega 抽查替換 | 新增 `scripts/gen_coloring_prompts.py` 產提示詞；L5 以上看數據再補 |
| 10 | 授權文字 | 白話一句：**「可用於課堂教學與影印，不得販售或上傳到其他平台」** | 印在每頁頁尾與 zip 的 README.txt |
| 11 | 老師端年級對應 | **小一二→L1–L4、小三四→L5–L8、小五六→L9–L12** | `src/lib/downloads.ts` 的 `gradeToLevels()` |
| 12 | 老師整島合集 | **要，第二版再做** | 第一版只出每課單檔 |
| 13 | 首頁老師入口 | **底部加一張小卡**（「給爸媽的文章」區旁），不動主視覺；Footer 也加連結 | 步驤 8 的 `src/app/home/page.tsx` 改動限底部 |

未定、第二版再問：連連看類第一版要收哪幾個題型（已整個移到第二版）、老師端評量單是否要答案頁分開下載。

## 附錄 A：PDF 版面草稿（文字示意）

```
┌──────────── 老師教案＋課堂流程 A4 直式 第 1 頁 ────────────┐
│ [島色標頭] 市場街・第 5 課  Colors Everywhere   35 分鐘   [QR 本課網頁] │
│ 學習目標：{focus}  ／ 單字 8 個 ／ 句型 6 句                        │
│ ┌──────┬──────────────────────────────────────────────┐ │
│ │ 暖身 5' │ 播影片一次（或老師唸故事對白）。問：你聽到哪個字？   │ │
│ │ 單字 10'│ 出示閃卡→全班唸→個別唸→造句。red 紅色 [rɛd] /ɛ/ …  │ │
│ │ 對話 10'│ 分角色：Finn／Polly 四行；替換練習六句               │ │
│ │ 遊戲 10'│ Word Search 投影搶答（題目見第 2 頁）                │ │
│ └──────┴──────────────────────────────────────────────┘ │
│ 教學提醒：{tip.zh 改寫}    課後作業：回家練習單（家長端 m5-homework）│
└──────────────────────────────────────────────────────────────┘
```

```
┌──────────────── 單字卡 A4 直式（2×4，對摺雙面）────────────────┐
│ [島色標頭] 市場街・第 5 課  Colors Everywhere   english.chparenting.com │
│ ┌────────┬────────┐                                                  │
│ │  [圖]  │  [圖]  │   正面：圖 + 英文                                  │
│ │  red   │  blue  │                                                  │
│ ├────────┼────────┤                                                  │
│ │  紅色   │  藍色   │   背面（翻頁後對齊）：中文 + KK + 例句             │
│ │ [rɛd]  │ [blu]  │                                                  │
│ │ It's red. 它是紅色的。                                              │
│ └────────┴────────┘                                                  │
│ 頁尾：冒險英語 免費素材・請勿販售・[QR 連回課程頁]                      │
└──────────────────────────────────────────────────────────────────────┘

┌──────────────── 學習單 A4 直式 ────────────────┐
│ 標頭：島名・課名・日期＿＿  姓名＿＿                     │
│ ① 看圖寫字：[圖] r _ d   [圖] b l _ _  （L1–L4 虛線描寫）│
│ ② 連連看：red ─── 藍色 / blue ─── 紅色 …               │
│ ③ 句子填空：The apple is ____.（紅色）                   │
│ ④ 給爸媽的一句話：{tip.zh}                              │
│ 頁尾：角色小圖 + QR                                      │
└─────────────────────────────────────────────────────────┘
```

## 附錄 B：`downloads.json` 一筆的樣子

```json
{
  "id": "l3-market-street/m5-flashcards",
  "kind": "flashcards",
  "level": 3, "mission": 5,
  "courseSlug": "l3-market-street",
  "title": "Colors Everywhere 顏色單字卡",
  "words": ["red", "blue", "yellow", "green", "black", "white", "pink", "purple"],
  "file": "/downloads/l3-market-street/m5-flashcards.pdf",
  "preview": "/downloads/l3-market-street/m5-flashcards.png",
  "pages": 2, "bytes": 412833,
  "publishAt": "2027-01-28"
}
```