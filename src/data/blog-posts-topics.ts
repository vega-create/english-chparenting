import type { BlogPost } from './blog-posts';
import { POST as CHRISTMAS_POST } from './blog-posts-holiday-christmas';
import { POST as LUNAR_NEW_YEAR_POST } from './blog-posts-holiday-lunar-new-year';
import { POST as EASTER_POST } from './blog-posts-holiday-easter';
import { POST as FAMILY_DAY_POST } from './blog-posts-holiday-family-day';
import { POST as HALLOWEEN_POST } from './blog-posts-holiday-halloween';
import { POST as THANKSGIVING_POST } from './blog-posts-holiday-thanksgiving';

/**
 * 主題素材的配套文章：動詞三態一篇、六個節慶各一篇（節慶文章的 date 排在節慶前 4 週）。
 * 檔名以 blog-posts 開頭，scheduled-publish.yml 的 grep 才抓得到到期日。
 */
const VERB_FORMS_POST: BlogPost = {
  slug: 'how-to-teach-english-verb-forms-elementary',
  title: '國小英文動詞三態怎麼教、怎麼背？規則分四類、不規則分四組，附 111 個動詞總表免費下載',
  description: '動詞三態是國小高年級到國中的第一道牆。這篇把規則動詞的四種拼法、不規則動詞的四組記憶法、課堂上怎麼帶（不要一次背 60 個）講清楚，並附 111 個國小常用動詞的三態總表、學生練習版與小考卷 PDF，都附 KK 與例句，免費下載。',
  date: '2026-12-15',
  category: 'vocabulary',
  tags: ['動詞三態', '不規則動詞', '過去式', '國小英文文法', '免費下載'],
  readTime: 9,
  levels: [9],
  cover: { emoji: '📊', gradient: 'from-emerald-500 via-teal-500 to-sky-500', subtitle: '規則分四類、不規則分四組' },
  content: `孩子在國小五、六年級碰到過去式，第一個卡住的地方幾乎都一樣：昨天明明會說「I go to school」，今天要改成 went，後天又多一個 gone。然後老師發一張 60 個不規則動詞的表叫他回家背，三天後考試，錯一半。

這篇寫給國小英語老師，也寫給在家陪孩子的家長：動詞三態到底是什麼、規則的有幾種拼法、不規則的要怎麼分組才背得起來、課堂上一週要帶幾個，最後附一份可以直接印的總表、練習版與小考卷。

👉 直接下載：[國小常用動詞三態總表、學生練習版、小考卷（PDF，附解答）](/downloads/teachers/verb-forms)

## 動詞三態是什麼：三個樣子，不是三個字

同一個動詞有三個樣子：**原形**（base）、**過去式**（past）、**過去分詞**（past participle，簡稱 p.p.）。

| | 原形 | 過去式 | 過去分詞 | 用在哪 |
|---|---|---|---|---|
| 規則 | play | played | played | I play every day. ／ I played yesterday. ／ I have played. |
| 不規則 | go | went | gone | I go to school. ／ I went yesterday. ／ I have gone. |

國小階段真正會用到的是前兩個：原形用在現在式，過去式用在「昨天、上週、去年」。過去分詞要等完成式（冒險英語的 [L9 時光道](/courses/l9-time-travel-path)第 11 課起）才用得到，但三態一起背比較省力，因為很多字的過去式和過去分詞長得一樣。

## 規則動詞：只有四種拼法

規則動詞的過去式和過去分詞相同，都是原形加 -ed。孩子容易錯的不是「加 -ed」這件事，是拼法。總共只有四種，教的時候一次講完：

1. **直接加 -ed**：play → played、want → wanted、help → helped。大多數都是這種。
2. **字尾已經是 e，只加 -d**：like → liked、live → lived、dance → danced。
3. **重複字尾子音再加 -ed**：stop → stopped、plan → planned、hug → hugged。條件是「短母音＋一個子音結尾的短字」，低年級可以先只記 stop、shop、plan 三個。
4. **子音＋y，y 改 i 再加 -ed**：study → studied、cry → cried、try → tried。注意 play、stay、enjoy 是「母音＋y」，不改，直接加 -ed。

發音也只有三種，順便教完孩子就不會把 played 唸成「played-ed」：字尾是 /t/ 或 /d/ 的唸 /ɪd/（wanted、needed），無聲子音後唸 /t/（helped、watched），其他唸 /d/（played、cleaned）。

## 不規則動詞：分四組背，不要照字母順序背

不規則動詞沒有規則可循，但**有模式**。照字母順序背是最累的背法，因為相鄰的字毫無關係。把它們依「三態長得像不像」分成四組，每組一起唸出聲，記憶負擔差很多：

### A–A–A 三態同形
cut–cut–cut、put–put–put、read–read–read、let、hit、hurt、cost。最輕鬆的一組，先背，讓孩子有信心。唯一要提醒的是 read 的過去式拼法一樣但唸 /rɛd/。

### A–B–B 過去式等於過去分詞
最大的一組，也是最有效率的一組：記住過去式就等於記住過去分詞。裡面又有小模式：
- **-ought／-aught**：buy–bought、bring–brought、think–thought、teach–taught、catch–caught
- **字尾 -t**：sleep–slept、keep–kept、feel–felt、meet–met、leave–left、send–sent、spend–spent、build–built
- **其他**：make–made、say–said、have–had、get–got、find–found、tell–told、sell–sold、sit–sat、stand–stood、win–won

### A–B–A 原形等於過去分詞
只有三個：come–came–come、become–became–become、run–ran–run。一起背，兩分鐘。

### A–B–C 三態都不同
最難的一組，但母音會「跳」，跳法也有模式：
- **i–a–u**：sing–sang–sung、swim–swam–swum、drink–drank–drunk、begin–began–begun
- **過去分詞 -en／-n**：eat–ate–eaten、write–wrote–written、give–gave–given、take–took–taken、speak–spoke–spoken、break–broke–broken、know–knew–known、grow–grew–grown
- **要單獨記的**：go–went–gone、be–was/were–been、do–did–done、see–saw–seen

總表 PDF 的第 2 頁就是照這四組排的，可以直接貼教室。

## 課堂上怎麼帶：一週 8 個，六週一輪

一次發 60 個字叫孩子背，是最常見也最沒效的做法。建議的節奏：

1. **第 1 週先教規則動詞的四種拼法**，用 20 個規則動詞練拼寫，讓孩子先建立「過去式就是加 -ed」的直覺。
2. **第 2 週起每週 8 個不規則動詞**，依上面的分組順序：A–A–A 一週、A–B–B 兩週、A–B–A 加 A–B–C 的 i–a–u 一週、-en 一週、單獨記的一週。六週走完約 50 個，剛好是國小階段會碰到的量。
3. **每次上課前 3 分鐘「三態接龍」**：老師說原形，全班說過去式，再說過去分詞；錯的字寫上白板，下課前再唸一次。
4. **用句子，不用單字**：每個字配一句現在式、一句過去式，同一個情境（I play basketball every day. → I played basketball yesterday.），孩子看得出哪個字變了。總表的附錄就是這樣排的。
5. **時間線畫在白板上**：昨天指後面、現在指下面、明天指前面，配合動作說句子，這是時光道那一島的教法，在教室一樣有效。

### 課堂活動三個

- **三態賓果**：發 3×3 空格，孩子自己填 9 個過去式；老師唸原形，有對應過去式的就圈起來。
- **句子改過去式接力**：一組一張練習版第 3 頁，一人改一句，限時 3 分鐘，交換組互改。
- **找錯字**：老師在白板寫 goed、eated、finded 這類錯誤，請孩子找出來並寫對。這些「錯誤」正是孩子自己會犯的，拿出來講一次，印象比對的還深。

## 在家怎麼陪

家長不用會英文也能做兩件事：一是陪孩子用總表「一組一組唸出聲」，每天三分鐘，唸的是聲音不是拼字；二是用練習版第 1 頁「三態填空」玩猜謎，家長指一格給的字，孩子說另外兩個。總表上每個字都有 KK 音標，不確定怎麼唸的字可以掃 QR 到[動詞三態查詢頁](/verbs)點喇叭聽。

## 常見問題

### 孩子把 goed、eated 寫出來，要糾正嗎？
要，但先誇他：寫出 goed 代表他已經學會「過去式加 -ed」的規則，只是還不知道 go 是例外。糾正的方式是帶他唸一次 go–went–gone，再寫一次，不要扣分扣到他不敢猜。

### 國小要背到幾個不規則動詞？
課綱沒有明訂數量。以市面教材與英檢初級的範圍來看，國小畢業前會碰到的約 50 個，總表裡的 67 個已經涵蓋，多出來的是國中第一年會用到的常用字。

### 過去分詞國小用不到，為什麼也要背？
因為 A–B–B 這一組（最大的一組）過去式和過去分詞一樣，一起背不多花時間；等國中碰到完成式，孩子只要補 A–B–C 那二十幾個字就好，不用全部重來。

### 總表上的 KK 音標孩子看不懂怎麼辦？
KK 是給老師和家長確認發音用的，孩子不用會看。掃總表右上角的 QR 到查詢頁，每個字可以點喇叭聽三態連著唸。

## 下載的三份 PDF 裡有什麼

| 素材 | 頁數 | 內容 |
|---|---|---|
| 總表 | 8 頁 | 第 1 頁規則 44 個（依四種拼法分組）、第 2 頁不規則 67 個（依四組分）、第 3 頁起附錄：每個字的 KK 與現在式／過去式對照例句 |
| 學生練習版 | 4 頁 | 三態填空 30 題、看中文寫三態 20 題、句子改過去式 12 題，第 4 頁解答 |
| 小考卷 | 2 頁 | 選擇 10 題（句子選過去式）＋填寫 10 題（寫過去式與過去分詞），滿分 100，附解答 |

全部免登入、免費，可貼教室、可影印；授權是「可用於課堂教學與影印，不得販售或上傳到其他平台」。

👉 [動詞三態總表、練習版、小考卷下載頁](/downloads/teachers/verb-forms)
👉 其他老師素材：[每課教案、閃卡、課堂音檔](/downloads/teachers)、[節慶教案包](/downloads/teachers/holidays)（感恩節那一包的故事是過去式寫的，剛好接著用）
`,
};

export const TOPIC_POSTS: BlogPost[] = [
  VERB_FORMS_POST, CHRISTMAS_POST, LUNAR_NEW_YEAR_POST, EASTER_POST, FAMILY_DAY_POST, HALLOWEEN_POST, THANKSGIVING_POST,
];
