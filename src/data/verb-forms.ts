/**
 * 動詞三態變化表（下載素材「主題素材・動詞三態」的資料來源）。
 *
 * 約 100 個國小常見動詞：規則 40、不規則 60。單字盡量取自 L9 時間島（過去式、完成式）
 * 與 L4–L8 出現過的動詞（見 src/data/verbs.ts 的 VERBS），不足的補國小課綱常用字。
 * 每個字：原形／過去式／過去分詞、中文、三態 KK、例句（現在式一句、過去式一句）。
 *
 * 由 scripts/dump-missions.ts 倒進 .cache/topics.json，scripts/gen_topics.py 產 PDF：
 *   總表（規則／不規則分頁）、學生練習版（三態填空、看中文寫三態、句子改過去式＋解答）、小考卷（20 題＋解答）。
 * /verbs 查詢頁用的是 verbs.ts（228 字、可聽發音）；這份是「給老師印」的精選版，欄位較多。
 */

/** 規則動詞的變化類型 */
export type RegularGroup =
  | 'ed'      // 直接加 -ed：play → played
  | 'd'       // 字尾 e 加 -d：like → liked
  | 'double'  // 重複字尾子音再加 -ed：stop → stopped
  | 'ied';    // 子音 + y → -ied：study → studied

/** 不規則動詞的記憶分組（A 原形、B 過去式、C 過去分詞） */
export type IrregularGroup =
  | 'aaa'     // 三態同形：cut cut cut
  | 'abb'     // 過去式＝過去分詞：buy bought bought
  | 'aba'     // 原形＝過去分詞：come came come
  | 'abc';    // 三態都不同：go went gone

export interface VerbForm {
  base: string;
  past: string;
  pp: string;
  zh: string;
  /** 三態 KK 音標，依序原形、過去式、過去分詞 */
  kk: [string, string, string];
  regular: boolean;
  group: RegularGroup | IrregularGroup;
  /** 例句：現在式一句、過去式一句（同一個情境，方便對照） */
  ex: { present: string; presentZh: string; past: string; pastZh: string };
}

export const REGULAR_GROUP_INFO: Record<RegularGroup, { title: string; rule: string; example: string }> = {
  ed:     { title: '直接加 -ed', rule: '大多數動詞直接在字尾加 -ed。', example: 'play → played、want → wanted' },
  d:      { title: '字尾 e 只加 -d', rule: '字尾已經是 e，只加 d。', example: 'like → liked、live → lived' },
  double: { title: '重複字尾子音再加 -ed', rule: '短母音＋一個子音結尾的短字，先重複最後一個子音。', example: 'stop → stopped、plan → planned' },
  ied:    { title: '子音 + y 改 -ied', rule: '字尾是「子音＋y」，把 y 改成 i 再加 -ed；母音＋y（play）不改。', example: 'study → studied、cry → cried' },
};

export const IRREGULAR_GROUP_INFO: Record<IrregularGroup, { title: string; hint: string; example: string }> = {
  aaa: { title: 'A–A–A 三態同形', hint: '最省力的一組，三個都一樣，唸的時候注意 read 過去式發音變 /rɛd/。', example: 'cut – cut – cut、put – put – put' },
  abb: { title: 'A–B–B 過去式＝過去分詞', hint: '最大的一組。記住過去式就等於記住過去分詞，很多是 -ought／-aught 或字尾 -t。', example: 'buy – bought – bought、make – made – made' },
  aba: { title: 'A–B–A 原形＝過去分詞', hint: '只有三個字，一起背：come、become、run。', example: 'come – came – come、run – ran – run' },
  abc: { title: 'A–B–C 三態都不同', hint: '母音會「跳」：i–a–u（sing sang sung）、o–e–o（go went gone）、過去分詞常以 -en／-n 結尾。', example: 'go – went – gone、eat – ate – eaten' },
};

export const VERB_FORMS: VerbForm[] = [
  // ───────────────── 規則動詞：直接加 -ed ─────────────────
  { base: 'play', past: 'played', pp: 'played', zh: '玩', kk: ['[ple]', '[pled]', '[pled]'], regular: true, group: 'ed',
    ex: { present: 'I play basketball every day.', presentZh: '我每天打籃球。', past: 'I played basketball yesterday.', pastZh: '我昨天打了籃球。' } },
  { base: 'want', past: 'wanted', pp: 'wanted', zh: '想要', kk: ['[wɑnt]', '[ˈwɑntɪd]', '[ˈwɑntɪd]'], regular: true, group: 'ed',
    ex: { present: 'She wants a new bag.', presentZh: '她想要一個新書包。', past: 'She wanted a new bag last year.', pastZh: '她去年想要一個新書包。' } },
  { base: 'help', past: 'helped', pp: 'helped', zh: '幫助', kk: ['[hɛlp]', '[hɛlpt]', '[hɛlpt]'], regular: true, group: 'ed',
    ex: { present: 'We help Mom in the kitchen.', presentZh: '我們在廚房幫媽媽。', past: 'We helped Mom last night.', pastZh: '我們昨晚幫了媽媽。' } },
  { base: 'walk', past: 'walked', pp: 'walked', zh: '走路', kk: ['[wɔk]', '[wɔkt]', '[wɔkt]'], regular: true, group: 'ed',
    ex: { present: 'He walks to school.', presentZh: '他走路上學。', past: 'He walked to school this morning.', pastZh: '他今天早上走路上學。' } },
  { base: 'talk', past: 'talked', pp: 'talked', zh: '說話', kk: ['[tɔk]', '[tɔkt]', '[tɔkt]'], regular: true, group: 'ed',
    ex: { present: 'They talk about the game.', presentZh: '他們在聊那場比賽。', past: 'They talked for an hour.', pastZh: '他們聊了一小時。' } },
  { base: 'look', past: 'looked', pp: 'looked', zh: '看', kk: ['[lʊk]', '[lʊkt]', '[lʊkt]'], regular: true, group: 'ed',
    ex: { present: 'Look at the bird!', presentZh: '看那隻鳥！', past: 'I looked at the bird.', pastZh: '我看了那隻鳥。' } },
  { base: 'watch', past: 'watched', pp: 'watched', zh: '觀看', kk: ['[wɑtʃ]', '[wɑtʃt]', '[wɑtʃt]'], regular: true, group: 'ed',
    ex: { present: 'We watch TV after dinner.', presentZh: '我們晚餐後看電視。', past: 'We watched a movie last night.', pastZh: '我們昨晚看了一部電影。' } },
  { base: 'wash', past: 'washed', pp: 'washed', zh: '洗', kk: ['[wɑʃ]', '[wɑʃt]', '[wɑʃt]'], regular: true, group: 'ed',
    ex: { present: 'I wash my hands before lunch.', presentZh: '我午餐前洗手。', past: 'I washed the dishes.', pastZh: '我洗了碗。' } },
  { base: 'clean', past: 'cleaned', pp: 'cleaned', zh: '打掃', kk: ['[klin]', '[klind]', '[klind]'], regular: true, group: 'ed',
    ex: { present: 'She cleans her room on Sunday.', presentZh: '她星期天打掃房間。', past: 'She cleaned her room yesterday.', pastZh: '她昨天打掃了房間。' } },
  { base: 'cook', past: 'cooked', pp: 'cooked', zh: '煮', kk: ['[kʊk]', '[kʊkt]', '[kʊkt]'], regular: true, group: 'ed',
    ex: { present: 'Dad cooks dinner.', presentZh: '爸爸煮晚餐。', past: 'Dad cooked noodles last night.', pastZh: '爸爸昨晚煮了麵。' } },
  { base: 'open', past: 'opened', pp: 'opened', zh: '打開', kk: ['[ˈopən]', '[ˈopənd]', '[ˈopənd]'], regular: true, group: 'ed',
    ex: { present: 'Please open the door.', presentZh: '請開門。', past: 'He opened the gift.', pastZh: '他打開了禮物。' } },
  { base: 'start', past: 'started', pp: 'started', zh: '開始', kk: ['[stɑrt]', '[ˈstɑrtɪd]', '[ˈstɑrtɪd]'], regular: true, group: 'ed',
    ex: { present: 'School starts at eight.', presentZh: '學校八點開始上課。', past: 'The game started at nine.', pastZh: '比賽九點開始了。' } },
  { base: 'finish', past: 'finished', pp: 'finished', zh: '完成', kk: ['[ˈfɪnɪʃ]', '[ˈfɪnɪʃt]', '[ˈfɪnɪʃt]'], regular: true, group: 'ed',
    ex: { present: 'I finish my homework at seven.', presentZh: '我七點寫完功課。', past: 'I finished my homework early.', pastZh: '我早早寫完了功課。' } },
  { base: 'visit', past: 'visited', pp: 'visited', zh: '拜訪', kk: ['[ˈvɪzɪt]', '[ˈvɪzɪtɪd]', '[ˈvɪzɪtɪd]'], regular: true, group: 'ed',
    ex: { present: 'We visit Grandma every month.', presentZh: '我們每個月去看奶奶。', past: 'We visited Grandma last weekend.', pastZh: '我們上週末去看了奶奶。' } },
  { base: 'jump', past: 'jumped', pp: 'jumped', zh: '跳', kk: ['[dʒʌmp]', '[dʒʌmpt]', '[dʒʌmpt]'], regular: true, group: 'ed',
    ex: { present: 'The frog jumps high.', presentZh: '青蛙跳得很高。', past: 'The frog jumped into the pond.', pastZh: '青蛙跳進了池塘。' } },
  { base: 'rain', past: 'rained', pp: 'rained', zh: '下雨', kk: ['[ren]', '[rend]', '[rend]'], regular: true, group: 'ed',
    ex: { present: 'It rains a lot in May.', presentZh: '五月常下雨。', past: 'It rained all day yesterday.', pastZh: '昨天下了一整天的雨。' } },
  { base: 'call', past: 'called', pp: 'called', zh: '打電話、叫', kk: ['[kɔl]', '[kɔld]', '[kɔld]'], regular: true, group: 'ed',
    ex: { present: 'I call my grandpa on Sunday.', presentZh: '我星期天打電話給爺爺。', past: 'I called him last night.', pastZh: '我昨晚打了電話給他。' } },
  { base: 'ask', past: 'asked', pp: 'asked', zh: '問', kk: ['[æsk]', '[æskt]', '[æskt]'], regular: true, group: 'ed',
    ex: { present: 'She asks a lot of questions.', presentZh: '她問很多問題。', past: 'She asked the teacher a question.', pastZh: '她問了老師一個問題。' } },
  { base: 'listen', past: 'listened', pp: 'listened', zh: '聽', kk: ['[ˈlɪsn̩]', '[ˈlɪsn̩d]', '[ˈlɪsn̩d]'], regular: true, group: 'ed',
    ex: { present: 'We listen to music in the car.', presentZh: '我們在車上聽音樂。', past: 'We listened to a story.', pastZh: '我們聽了一個故事。' } },
  { base: 'paint', past: 'painted', pp: 'painted', zh: '畫（顏料）', kk: ['[pent]', '[ˈpentɪd]', '[ˈpentɪd]'], regular: true, group: 'ed',
    ex: { present: 'He paints pictures in art class.', presentZh: '他在美術課畫畫。', past: 'He painted a big sun.', pastZh: '他畫了一個大太陽。' } },
  { base: 'learn', past: 'learned', pp: 'learned', zh: '學習', kk: ['[lɝn]', '[lɝnd]', '[lɝnd]'], regular: true, group: 'ed',
    ex: { present: 'We learn English at school.', presentZh: '我們在學校學英文。', past: 'We learned a new song today.', pastZh: '我們今天學了一首新歌。' } },
  { base: 'need', past: 'needed', pp: 'needed', zh: '需要', kk: ['[nid]', '[ˈnidɪd]', '[ˈnidɪd]'], regular: true, group: 'ed',
    ex: { present: 'I need a pencil.', presentZh: '我需要一支鉛筆。', past: 'I needed help with math.', pastZh: '我數學需要幫忙。' } },
  { base: 'enjoy', past: 'enjoyed', pp: 'enjoyed', zh: '享受、喜愛', kk: ['[ɪnˈdʒɔɪ]', '[ɪnˈdʒɔɪd]', '[ɪnˈdʒɔɪd]'], regular: true, group: 'ed',
    ex: { present: 'They enjoy the park.', presentZh: '他們很喜歡那座公園。', past: 'They enjoyed the party.', pastZh: '他們在派對上玩得很開心。' } },
  { base: 'stay', past: 'stayed', pp: 'stayed', zh: '停留、待', kk: ['[ste]', '[sted]', '[sted]'], regular: true, group: 'ed',
    ex: { present: 'We stay home on rainy days.', presentZh: '下雨天我們待在家。', past: 'We stayed at a hotel.', pastZh: '我們住了飯店。' } },

  // ───────────────── 規則動詞：字尾 e 只加 -d ─────────────────
  { base: 'like', past: 'liked', pp: 'liked', zh: '喜歡', kk: ['[laɪk]', '[laɪkt]', '[laɪkt]'], regular: true, group: 'd',
    ex: { present: 'I like apples.', presentZh: '我喜歡蘋果。', past: 'I liked the movie.', pastZh: '我喜歡那部電影。' } },
  { base: 'live', past: 'lived', pp: 'lived', zh: '住', kk: ['[lɪv]', '[lɪvd]', '[lɪvd]'], regular: true, group: 'd',
    ex: { present: 'She lives in Taipei.', presentZh: '她住在台北。', past: 'She lived in Tainan before.', pastZh: '她以前住在台南。' } },
  { base: 'love', past: 'loved', pp: 'loved', zh: '愛', kk: ['[lʌv]', '[lʌvd]', '[lʌvd]'], regular: true, group: 'd',
    ex: { present: 'We love our dog.', presentZh: '我們愛我們的狗。', past: 'Grandpa loved this song.', pastZh: '爺爺很愛這首歌。' } },
  { base: 'use', past: 'used', pp: 'used', zh: '使用', kk: ['[juz]', '[juzd]', '[juzd]'], regular: true, group: 'd',
    ex: { present: 'I use a blue pen.', presentZh: '我用藍筆。', past: 'I used my sister\'s pen.', pastZh: '我用了姊姊的筆。' } },
  { base: 'close', past: 'closed', pp: 'closed', zh: '關', kk: ['[kloz]', '[klozd]', '[klozd]'], regular: true, group: 'd',
    ex: { present: 'The store closes at nine.', presentZh: '商店九點關門。', past: 'He closed the window.', pastZh: '他關了窗。' } },
  { base: 'dance', past: 'danced', pp: 'danced', zh: '跳舞', kk: ['[dæns]', '[dænst]', '[dænst]'], regular: true, group: 'd',
    ex: { present: 'They dance on the stage.', presentZh: '他們在台上跳舞。', past: 'They danced at the party.', pastZh: '他們在派對上跳了舞。' } },
  { base: 'smile', past: 'smiled', pp: 'smiled', zh: '微笑', kk: ['[smaɪl]', '[smaɪld]', '[smaɪld]'], regular: true, group: 'd',
    ex: { present: 'The baby smiles at me.', presentZh: '寶寶對我笑。', past: 'The baby smiled at me.', pastZh: '寶寶對我笑了。' } },
  { base: 'bake', past: 'baked', pp: 'baked', zh: '烘烤', kk: ['[bek]', '[bekt]', '[bekt]'], regular: true, group: 'd',
    ex: { present: 'Mom bakes bread on Saturday.', presentZh: '媽媽星期六烤麵包。', past: 'Mom baked a cake for me.', pastZh: '媽媽為我烤了蛋糕。' } },
  { base: 'arrive', past: 'arrived', pp: 'arrived', zh: '到達', kk: ['[əˈraɪv]', '[əˈraɪvd]', '[əˈraɪvd]'], regular: true, group: 'd',
    ex: { present: 'The bus arrives at ten.', presentZh: '公車十點到。', past: 'The bus arrived late.', pastZh: '公車晚到了。' } },
  { base: 'decide', past: 'decided', pp: 'decided', zh: '決定', kk: ['[dɪˈsaɪd]', '[dɪˈsaɪdɪd]', '[dɪˈsaɪdɪd]'], regular: true, group: 'd',
    ex: { present: 'We decide together.', presentZh: '我們一起決定。', past: 'We decided to go hiking.', pastZh: '我們決定去健行。' } },

  // ───────────────── 規則動詞：重複字尾子音再加 -ed ─────────────────
  { base: 'stop', past: 'stopped', pp: 'stopped', zh: '停止', kk: ['[stɑp]', '[stɑpt]', '[stɑpt]'], regular: true, group: 'double',
    ex: { present: 'The bus stops here.', presentZh: '公車在這裡停。', past: 'The rain stopped at noon.', pastZh: '雨在中午停了。' } },
  { base: 'plan', past: 'planned', pp: 'planned', zh: '計畫', kk: ['[plæn]', '[plænd]', '[plænd]'], regular: true, group: 'double',
    ex: { present: 'We plan a trip every summer.', presentZh: '我們每年夏天計畫一次旅行。', past: 'We planned a party for Dad.', pastZh: '我們為爸爸計畫了一場派對。' } },
  { base: 'shop', past: 'shopped', pp: 'shopped', zh: '購物', kk: ['[ʃɑp]', '[ʃɑpt]', '[ʃɑpt]'], regular: true, group: 'double',
    ex: { present: 'Mom shops at the market.', presentZh: '媽媽在市場買東西。', past: 'Mom shopped for fruit.', pastZh: '媽媽買了水果。' } },
  { base: 'hug', past: 'hugged', pp: 'hugged', zh: '擁抱', kk: ['[hʌɡ]', '[hʌɡd]', '[hʌɡd]'], regular: true, group: 'double',
    ex: { present: 'I hug my mom every morning.', presentZh: '我每天早上抱抱媽媽。', past: 'I hugged my mom.', pastZh: '我抱了媽媽。' } },
  { base: 'drop', past: 'dropped', pp: 'dropped', zh: '掉落', kk: ['[drɑp]', '[drɑpt]', '[drɑpt]'], regular: true, group: 'double',
    ex: { present: 'Don\'t drop the cup.', presentZh: '不要把杯子弄掉。', past: 'He dropped his ice cream.', pastZh: '他的冰淇淋掉了。' } },

  // ───────────────── 規則動詞：子音 + y 改 -ied ─────────────────
  { base: 'study', past: 'studied', pp: 'studied', zh: '讀書', kk: ['[ˈstʌdi]', '[ˈstʌdid]', '[ˈstʌdid]'], regular: true, group: 'ied',
    ex: { present: 'I study English every night.', presentZh: '我每天晚上讀英文。', past: 'I studied for the test.', pastZh: '我為考試讀了書。' } },
  { base: 'cry', past: 'cried', pp: 'cried', zh: '哭', kk: ['[kraɪ]', '[kraɪd]', '[kraɪd]'], regular: true, group: 'ied',
    ex: { present: 'The baby cries at night.', presentZh: '寶寶晚上哭。', past: 'The baby cried last night.', pastZh: '寶寶昨晚哭了。' } },
  { base: 'try', past: 'tried', pp: 'tried', zh: '嘗試', kk: ['[traɪ]', '[traɪd]', '[traɪd]'], regular: true, group: 'ied',
    ex: { present: 'I try my best.', presentZh: '我盡力。', past: 'I tried the new food.', pastZh: '我試了新食物。' } },
  { base: 'carry', past: 'carried', pp: 'carried', zh: '搬、拿', kk: ['[ˈkæri]', '[ˈkærid]', '[ˈkærid]'], regular: true, group: 'ied',
    ex: { present: 'He carries a heavy bag.', presentZh: '他背著一個很重的包包。', past: 'He carried the box upstairs.', pastZh: '他把箱子搬上樓了。' } },
  { base: 'worry', past: 'worried', pp: 'worried', zh: '擔心', kk: ['[ˈwɝi]', '[ˈwɝid]', '[ˈwɝid]'], regular: true, group: 'ied',
    ex: { present: 'Don\'t worry.', presentZh: '別擔心。', past: 'Mom worried about the storm.', pastZh: '媽媽擔心暴風雨。' } },

  // ───────────────── 不規則：A–A–A 三態同形 ─────────────────
  { base: 'cut', past: 'cut', pp: 'cut', zh: '切、剪', kk: ['[kʌt]', '[kʌt]', '[kʌt]'], regular: false, group: 'aaa',
    ex: { present: 'I cut the paper.', presentZh: '我剪紙。', past: 'I cut my finger yesterday.', pastZh: '我昨天割到手指。' } },
  { base: 'put', past: 'put', pp: 'put', zh: '放', kk: ['[pʊt]', '[pʊt]', '[pʊt]'], regular: false, group: 'aaa',
    ex: { present: 'Put the book on the desk.', presentZh: '把書放在桌上。', past: 'She put the cup on the table.', pastZh: '她把杯子放在桌上了。' } },
  { base: 'read', past: 'read', pp: 'read', zh: '讀', kk: ['[rid]', '[rɛd]', '[rɛd]'], regular: false, group: 'aaa',
    ex: { present: 'I read a book every day.', presentZh: '我每天讀一本書。', past: 'I read a funny book yesterday.', pastZh: '我昨天讀了一本好笑的書。' } },
  { base: 'let', past: 'let', pp: 'let', zh: '讓', kk: ['[lɛt]', '[lɛt]', '[lɛt]'], regular: false, group: 'aaa',
    ex: { present: 'Let me help you.', presentZh: '讓我幫你。', past: 'Mom let me stay up late.', pastZh: '媽媽讓我晚睡了。' } },
  { base: 'hit', past: 'hit', pp: 'hit', zh: '打、擊', kk: ['[hɪt]', '[hɪt]', '[hɪt]'], regular: false, group: 'aaa',
    ex: { present: 'He hits the ball hard.', presentZh: '他用力擊球。', past: 'He hit a home run.', pastZh: '他打了一支全壘打。' } },
  { base: 'hurt', past: 'hurt', pp: 'hurt', zh: '受傷、弄痛', kk: ['[hɝt]', '[hɝt]', '[hɝt]'], regular: false, group: 'aaa',
    ex: { present: 'My tooth hurts.', presentZh: '我牙齒痛。', past: 'I hurt my knee.', pastZh: '我弄傷了膝蓋。' } },
  { base: 'cost', past: 'cost', pp: 'cost', zh: '花費（錢）', kk: ['[kɔst]', '[kɔst]', '[kɔst]'], regular: false, group: 'aaa',
    ex: { present: 'The pen costs ten dollars.', presentZh: '這支筆十元。', past: 'The ticket cost 100 dollars.', pastZh: '票價一百元。' } },

  // ───────────────── 不規則：A–B–B 過去式＝過去分詞 ─────────────────
  { base: 'have', past: 'had', pp: 'had', zh: '有', kk: ['[hæv]', '[hæd]', '[hæd]'], regular: false, group: 'abb',
    ex: { present: 'I have a cat.', presentZh: '我有一隻貓。', past: 'I had a dog before.', pastZh: '我以前有一隻狗。' } },
  { base: 'make', past: 'made', pp: 'made', zh: '做、製作', kk: ['[mek]', '[med]', '[med]'], regular: false, group: 'abb',
    ex: { present: 'Mom makes cookies.', presentZh: '媽媽做餅乾。', past: 'Mom made a cake.', pastZh: '媽媽做了蛋糕。' } },
  { base: 'say', past: 'said', pp: 'said', zh: '說', kk: ['[se]', '[sɛd]', '[sɛd]'], regular: false, group: 'abb',
    ex: { present: 'She says hello.', presentZh: '她說哈囉。', past: 'She said goodbye.', pastZh: '她說了再見。' } },
  { base: 'get', past: 'got', pp: 'got', zh: '得到', kk: ['[ɡɛt]', '[ɡɑt]', '[ɡɑt]'], regular: false, group: 'abb',
    ex: { present: 'I get up at seven.', presentZh: '我七點起床。', past: 'I got a present.', pastZh: '我得到了一個禮物。' } },
  { base: 'buy', past: 'bought', pp: 'bought', zh: '買', kk: ['[baɪ]', '[bɔt]', '[bɔt]'], regular: false, group: 'abb',
    ex: { present: 'We buy milk at the store.', presentZh: '我們在店裡買牛奶。', past: 'We bought a new ball.', pastZh: '我們買了一顆新球。' } },
  { base: 'bring', past: 'brought', pp: 'brought', zh: '帶來', kk: ['[brɪŋ]', '[brɔt]', '[brɔt]'], regular: false, group: 'abb',
    ex: { present: 'Bring your umbrella.', presentZh: '帶著你的雨傘。', past: 'He brought a gift.', pastZh: '他帶了一個禮物來。' } },
  { base: 'think', past: 'thought', pp: 'thought', zh: '想、認為', kk: ['[θɪŋk]', '[θɔt]', '[θɔt]'], regular: false, group: 'abb',
    ex: { present: 'I think it is fun.', presentZh: '我覺得這很好玩。', past: 'I thought it was easy.', pastZh: '我以為它很簡單。' } },
  { base: 'teach', past: 'taught', pp: 'taught', zh: '教', kk: ['[titʃ]', '[tɔt]', '[tɔt]'], regular: false, group: 'abb',
    ex: { present: 'Ms. Lin teaches English.', presentZh: '林老師教英文。', past: 'She taught us a song.', pastZh: '她教了我們一首歌。' } },
  { base: 'catch', past: 'caught', pp: 'caught', zh: '抓住、接住', kk: ['[kætʃ]', '[kɔt]', '[kɔt]'], regular: false, group: 'abb',
    ex: { present: 'The dog catches the ball.', presentZh: '狗接住球。', past: 'The dog caught the ball.', pastZh: '狗接住了球。' } },
  { base: 'tell', past: 'told', pp: 'told', zh: '告訴', kk: ['[tɛl]', '[told]', '[told]'], regular: false, group: 'abb',
    ex: { present: 'Dad tells us a story.', presentZh: '爸爸跟我們說故事。', past: 'Dad told us a funny story.', pastZh: '爸爸跟我們說了一個好笑的故事。' } },
  { base: 'sell', past: 'sold', pp: 'sold', zh: '賣', kk: ['[sɛl]', '[sold]', '[sold]'], regular: false, group: 'abb',
    ex: { present: 'They sell fruit here.', presentZh: '他們在這裡賣水果。', past: 'They sold all the apples.', pastZh: '他們把蘋果都賣完了。' } },
  { base: 'find', past: 'found', pp: 'found', zh: '找到', kk: ['[faɪnd]', '[faʊnd]', '[faʊnd]'], regular: false, group: 'abb',
    ex: { present: 'I can\'t find my key.', presentZh: '我找不到我的鑰匙。', past: 'I found it under the bed.', pastZh: '我在床下找到了。' } },
  { base: 'sleep', past: 'slept', pp: 'slept', zh: '睡覺', kk: ['[slip]', '[slɛpt]', '[slɛpt]'], regular: false, group: 'abb',
    ex: { present: 'I sleep at nine.', presentZh: '我九點睡覺。', past: 'I slept well last night.', pastZh: '我昨晚睡得很好。' } },
  { base: 'keep', past: 'kept', pp: 'kept', zh: '保持、保存', kk: ['[kip]', '[kɛpt]', '[kɛpt]'], regular: false, group: 'abb',
    ex: { present: 'Keep your desk clean.', presentZh: '保持桌子乾淨。', past: 'She kept the letter.', pastZh: '她把信留著了。' } },
  { base: 'feel', past: 'felt', pp: 'felt', zh: '感覺', kk: ['[fil]', '[fɛlt]', '[fɛlt]'], regular: false, group: 'abb',
    ex: { present: 'I feel happy today.', presentZh: '我今天覺得很開心。', past: 'I felt sick yesterday.', pastZh: '我昨天覺得不舒服。' } },
  { base: 'meet', past: 'met', pp: 'met', zh: '遇見', kk: ['[mit]', '[mɛt]', '[mɛt]'], regular: false, group: 'abb',
    ex: { present: 'We meet at the park.', presentZh: '我們在公園見面。', past: 'I met a new friend.', pastZh: '我認識了一個新朋友。' } },
  { base: 'leave', past: 'left', pp: 'left', zh: '離開', kk: ['[liv]', '[lɛft]', '[lɛft]'], regular: false, group: 'abb',
    ex: { present: 'The train leaves at six.', presentZh: '火車六點出發。', past: 'The train left on time.', pastZh: '火車準時出發了。' } },
  { base: 'lose', past: 'lost', pp: 'lost', zh: '失去、輸', kk: ['[luz]', '[lɔst]', '[lɔst]'], regular: false, group: 'abb',
    ex: { present: 'Don\'t lose your ticket.', presentZh: '不要弄丟你的票。', past: 'We lost the game.', pastZh: '我們輸了比賽。' } },
  { base: 'send', past: 'sent', pp: 'sent', zh: '寄、送', kk: ['[sɛnd]', '[sɛnt]', '[sɛnt]'], regular: false, group: 'abb',
    ex: { present: 'I send a card to Grandma.', presentZh: '我寄卡片給奶奶。', past: 'I sent her a photo.', pastZh: '我寄了一張照片給她。' } },
  { base: 'spend', past: 'spent', pp: 'spent', zh: '花（錢、時間）', kk: ['[spɛnd]', '[spɛnt]', '[spɛnt]'], regular: false, group: 'abb',
    ex: { present: 'We spend Sunday at the beach.', presentZh: '我們星期天在海邊度過。', past: 'We spent two hours there.', pastZh: '我們在那裡待了兩小時。' } },
  { base: 'build', past: 'built', pp: 'built', zh: '建造', kk: ['[bɪld]', '[bɪlt]', '[bɪlt]'], regular: false, group: 'abb',
    ex: { present: 'They build a sandcastle.', presentZh: '他們蓋沙堡。', past: 'They built a tall tower.', pastZh: '他們蓋了一座高塔。' } },
  { base: 'sit', past: 'sat', pp: 'sat', zh: '坐', kk: ['[sɪt]', '[sæt]', '[sæt]'], regular: false, group: 'abb',
    ex: { present: 'Sit down, please.', presentZh: '請坐。', past: 'We sat under the tree.', pastZh: '我們坐在樹下。' } },
  { base: 'stand', past: 'stood', pp: 'stood', zh: '站', kk: ['[stænd]', '[stʊd]', '[stʊd]'], regular: false, group: 'abb',
    ex: { present: 'Stand up, please.', presentZh: '請起立。', past: 'He stood by the door.', pastZh: '他站在門邊。' } },
  { base: 'hear', past: 'heard', pp: 'heard', zh: '聽到', kk: ['[hɪr]', '[hɝd]', '[hɝd]'], regular: false, group: 'abb',
    ex: { present: 'I hear a bird.', presentZh: '我聽到一隻鳥。', past: 'I heard a loud noise.', pastZh: '我聽到了一聲巨響。' } },
  { base: 'hold', past: 'held', pp: 'held', zh: '握住、抱著', kk: ['[hold]', '[hɛld]', '[hɛld]'], regular: false, group: 'abb',
    ex: { present: 'Hold my hand.', presentZh: '握住我的手。', past: 'She held the baby.', pastZh: '她抱著寶寶。' } },
  { base: 'win', past: 'won', pp: 'won', zh: '贏', kk: ['[wɪn]', '[wʌn]', '[wʌn]'], regular: false, group: 'abb',
    ex: { present: 'Our team wins every game.', presentZh: '我們隊每場都贏。', past: 'Our team won the game.', pastZh: '我們隊贏了比賽。' } },
  { base: 'pay', past: 'paid', pp: 'paid', zh: '付錢', kk: ['[pe]', '[ped]', '[ped]'], regular: false, group: 'abb',
    ex: { present: 'Dad pays for lunch.', presentZh: '爸爸付午餐錢。', past: 'Dad paid for the tickets.', pastZh: '爸爸付了票錢。' } },
  { base: 'understand', past: 'understood', pp: 'understood', zh: '了解', kk: ['[ˌʌndɚˈstænd]', '[ˌʌndɚˈstʊd]', '[ˌʌndɚˈstʊd]'], regular: false, group: 'abb',
    ex: { present: 'I understand the question.', presentZh: '我了解這個問題。', past: 'I understood the story.', pastZh: '我聽懂了這個故事。' } },
  { base: 'mean', past: 'meant', pp: 'meant', zh: '意思是', kk: ['[min]', '[mɛnt]', '[mɛnt]'], regular: false, group: 'abb',
    ex: { present: 'What does this word mean?', presentZh: '這個字是什麼意思？', past: 'I meant to call you.', pastZh: '我本來想打電話給你。' } },
  { base: 'light', past: 'lit', pp: 'lit', zh: '點亮、點燃', kk: ['[laɪt]', '[lɪt]', '[lɪt]'], regular: false, group: 'abb',
    ex: { present: 'We light the candles.', presentZh: '我們點蠟燭。', past: 'We lit the lanterns.', pastZh: '我們點亮了燈籠。' } },

  // ───────────────── 不規則：A–B–A 原形＝過去分詞 ─────────────────
  { base: 'come', past: 'came', pp: 'come', zh: '來', kk: ['[kʌm]', '[kem]', '[kʌm]'], regular: false, group: 'aba',
    ex: { present: 'Come here!', presentZh: '過來！', past: 'My friend came to my house.', pastZh: '我朋友來了我家。' } },
  { base: 'become', past: 'became', pp: 'become', zh: '變成', kk: ['[bɪˈkʌm]', '[bɪˈkem]', '[bɪˈkʌm]'], regular: false, group: 'aba',
    ex: { present: 'Ice becomes water.', presentZh: '冰變成水。', past: 'He became a teacher.', pastZh: '他成為了老師。' } },
  { base: 'run', past: 'ran', pp: 'run', zh: '跑', kk: ['[rʌn]', '[ræn]', '[rʌn]'], regular: false, group: 'aba',
    ex: { present: 'I run in the park.', presentZh: '我在公園跑步。', past: 'I ran to school.', pastZh: '我跑去學校。' } },

  // ───────────────── 不規則：A–B–C 三態都不同 ─────────────────
  { base: 'be', past: 'was / were', pp: 'been', zh: '是', kk: ['[bi]', '[wʌz] / [wɝ]', '[bɪn]'], regular: false, group: 'abc',
    ex: { present: 'I am happy.', presentZh: '我很開心。', past: 'I was tired yesterday.', pastZh: '我昨天很累。' } },
  { base: 'do', past: 'did', pp: 'done', zh: '做', kk: ['[du]', '[dɪd]', '[dʌn]'], regular: false, group: 'abc',
    ex: { present: 'I do my homework.', presentZh: '我寫功課。', past: 'I did my homework.', pastZh: '我寫了功課。' } },
  { base: 'go', past: 'went', pp: 'gone', zh: '去', kk: ['[ɡo]', '[wɛnt]', '[ɡɔn]'], regular: false, group: 'abc',
    ex: { present: 'We go to the zoo.', presentZh: '我們去動物園。', past: 'Yesterday I went to the zoo.', pastZh: '昨天我去了動物園。' } },
  { base: 'see', past: 'saw', pp: 'seen', zh: '看見', kk: ['[si]', '[sɔ]', '[sin]'], regular: false, group: 'abc',
    ex: { present: 'I see a lion.', presentZh: '我看到一隻獅子。', past: 'I saw a lion.', pastZh: '我看到了一隻獅子。' } },
  { base: 'eat', past: 'ate', pp: 'eaten', zh: '吃', kk: ['[it]', '[et]', '[ˈitn̩]'], regular: false, group: 'abc',
    ex: { present: 'I eat breakfast at seven.', presentZh: '我七點吃早餐。', past: 'I ate noodles for lunch.', pastZh: '我午餐吃了麵。' } },
  { base: 'drink', past: 'drank', pp: 'drunk', zh: '喝', kk: ['[drɪŋk]', '[dræŋk]', '[drʌŋk]'], regular: false, group: 'abc',
    ex: { present: 'I drink milk every day.', presentZh: '我每天喝牛奶。', past: 'I drank juice at the party.', pastZh: '我在派對上喝了果汁。' } },
  { base: 'give', past: 'gave', pp: 'given', zh: '給', kk: ['[ɡɪv]', '[ɡev]', '[ˈɡɪvən]'], regular: false, group: 'abc',
    ex: { present: 'She gives me a cookie.', presentZh: '她給我一塊餅乾。', past: 'She gave me a gift.', pastZh: '她給了我一個禮物。' } },
  { base: 'take', past: 'took', pp: 'taken', zh: '拿、搭乘', kk: ['[tek]', '[tʊk]', '[ˈtekən]'], regular: false, group: 'abc',
    ex: { present: 'I take the bus to school.', presentZh: '我搭公車上學。', past: 'I took a photo.', pastZh: '我拍了一張照片。' } },
  { base: 'write', past: 'wrote', pp: 'written', zh: '寫', kk: ['[raɪt]', '[rot]', '[ˈrɪtn̩]'], regular: false, group: 'abc',
    ex: { present: 'I write in my diary.', presentZh: '我寫日記。', past: 'I wrote a letter to Dad.', pastZh: '我寫了一封信給爸爸。' } },
  { base: 'ride', past: 'rode', pp: 'ridden', zh: '騎', kk: ['[raɪd]', '[rod]', '[ˈrɪdn̩]'], regular: false, group: 'abc',
    ex: { present: 'He rides a bike.', presentZh: '他騎腳踏車。', past: 'He rode a bike to the park.', pastZh: '他騎腳踏車去了公園。' } },
  { base: 'drive', past: 'drove', pp: 'driven', zh: '開車', kk: ['[draɪv]', '[drov]', '[ˈdrɪvən]'], regular: false, group: 'abc',
    ex: { present: 'Mom drives to work.', presentZh: '媽媽開車上班。', past: 'Mom drove us to the beach.', pastZh: '媽媽開車帶我們去了海邊。' } },
  { base: 'speak', past: 'spoke', pp: 'spoken', zh: '說（語言）', kk: ['[spik]', '[spok]', '[ˈspokən]'], regular: false, group: 'abc',
    ex: { present: 'I speak English.', presentZh: '我說英文。', past: 'I spoke to the teacher.', pastZh: '我跟老師說了話。' } },
  { base: 'break', past: 'broke', pp: 'broken', zh: '打破', kk: ['[brek]', '[brok]', '[ˈbrokən]'], regular: false, group: 'abc',
    ex: { present: 'Be careful, don\'t break it.', presentZh: '小心，不要弄破。', past: 'I broke a cup.', pastZh: '我打破了一個杯子。' } },
  { base: 'choose', past: 'chose', pp: 'chosen', zh: '選擇', kk: ['[tʃuz]', '[tʃoz]', '[ˈtʃozən]'], regular: false, group: 'abc',
    ex: { present: 'I choose the red one.', presentZh: '我選紅色的。', past: 'I chose a blue hat.', pastZh: '我選了一頂藍帽子。' } },
  { base: 'forget', past: 'forgot', pp: 'forgotten', zh: '忘記', kk: ['[fɚˈɡɛt]', '[fɚˈɡɑt]', '[fɚˈɡɑtn̩]'], regular: false, group: 'abc',
    ex: { present: 'Don\'t forget your lunch.', presentZh: '別忘了你的午餐。', past: 'I forgot my umbrella.', pastZh: '我忘了帶雨傘。' } },
  { base: 'wake', past: 'woke', pp: 'woken', zh: '醒來', kk: ['[wek]', '[wok]', '[ˈwokən]'], regular: false, group: 'abc',
    ex: { present: 'I wake up at six.', presentZh: '我六點醒來。', past: 'I woke up late today.', pastZh: '我今天醒得很晚。' } },
  { base: 'know', past: 'knew', pp: 'known', zh: '知道', kk: ['[no]', '[nu]', '[non]'], regular: false, group: 'abc',
    ex: { present: 'I know the answer.', presentZh: '我知道答案。', past: 'I knew her name.', pastZh: '我知道她的名字。' } },
  { base: 'grow', past: 'grew', pp: 'grown', zh: '生長、種', kk: ['[ɡro]', '[ɡru]', '[ɡron]'], regular: false, group: 'abc',
    ex: { present: 'Flowers grow in spring.', presentZh: '花在春天生長。', past: 'The tree grew very tall.', pastZh: '這棵樹長得很高。' } },
  { base: 'throw', past: 'threw', pp: 'thrown', zh: '丟', kk: ['[θro]', '[θru]', '[θron]'], regular: false, group: 'abc',
    ex: { present: 'Throw the ball to me.', presentZh: '把球丟給我。', past: 'He threw the ball far.', pastZh: '他把球丟得很遠。' } },
  { base: 'fly', past: 'flew', pp: 'flown', zh: '飛', kk: ['[flaɪ]', '[flu]', '[flon]'], regular: false, group: 'abc',
    ex: { present: 'Birds fly in the sky.', presentZh: '鳥在天空飛。', past: 'The kite flew high.', pastZh: '風箏飛得很高。' } },
  { base: 'draw', past: 'drew', pp: 'drawn', zh: '畫', kk: ['[drɔ]', '[dru]', '[drɔn]'], regular: false, group: 'abc',
    ex: { present: 'I draw a cat.', presentZh: '我畫一隻貓。', past: 'I drew a picture for Mom.', pastZh: '我畫了一張畫給媽媽。' } },
  { base: 'sing', past: 'sang', pp: 'sung', zh: '唱歌', kk: ['[sɪŋ]', '[sæŋ]', '[sʌŋ]'], regular: false, group: 'abc',
    ex: { present: 'We sing in music class.', presentZh: '我們在音樂課唱歌。', past: 'We sang a happy song.', pastZh: '我們唱了一首快樂的歌。' } },
  { base: 'swim', past: 'swam', pp: 'swum', zh: '游泳', kk: ['[swɪm]', '[swæm]', '[swʌm]'], regular: false, group: 'abc',
    ex: { present: 'I swim in summer.', presentZh: '我夏天游泳。', past: 'I swam in the sea.', pastZh: '我在海裡游了泳。' } },
  { base: 'begin', past: 'began', pp: 'begun', zh: '開始', kk: ['[bɪˈɡɪn]', '[bɪˈɡæn]', '[bɪˈɡʌn]'], regular: false, group: 'abc',
    ex: { present: 'The show begins at seven.', presentZh: '表演七點開始。', past: 'The show began late.', pastZh: '表演晚開始了。' } },
  { base: 'fall', past: 'fell', pp: 'fallen', zh: '掉落、跌倒', kk: ['[fɔl]', '[fɛl]', '[ˈfɔlən]'], regular: false, group: 'abc',
    ex: { present: 'Leaves fall in autumn.', presentZh: '葉子在秋天掉落。', past: 'I fell off my bike.', pastZh: '我從腳踏車上跌下來了。' } },
  { base: 'hide', past: 'hid', pp: 'hidden', zh: '躲、藏', kk: ['[haɪd]', '[hɪd]', '[ˈhɪdn̩]'], regular: false, group: 'abc',
    ex: { present: 'The cat hides under the bed.', presentZh: '貓躲在床下。', past: 'The cat hid in the box.', pastZh: '貓躲進了箱子。' } },
  { base: 'wear', past: 'wore', pp: 'worn', zh: '穿、戴', kk: ['[wɛr]', '[wɔr]', '[wɔrn]'], regular: false, group: 'abc',
    ex: { present: 'I wear a coat in winter.', presentZh: '我冬天穿外套。', past: 'I wore a red hat.', pastZh: '我戴了一頂紅帽子。' } },
];

export const REGULAR_VERBS = VERB_FORMS.filter(v => v.regular);
export const IRREGULAR_VERBS = VERB_FORMS.filter(v => !v.regular);

export function verbsInGroup(group: RegularGroup | IrregularGroup): VerbForm[] {
  return VERB_FORMS.filter(v => v.group === group);
}
