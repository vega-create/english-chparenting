'use client';
import { useState, useEffect, useRef } from 'react';
import { speakChinese } from '@/lib/speech';
import GameButton from '@/components/GameButton';
import type { QuizQuestion } from '@/data/missions';
import { speak } from '@/lib/speech';
import { playLesson, playZhQuestion, findLessonAudio, SLOW_CLIP_RATE, SLOW_TTS_RATE, type LessonAudioIndex } from '@/lib/audio';
import { playCorrect, playWrong } from '@/lib/sfx';
import { playPraise, playReward } from '@/lib/vega-audio';
import { track } from '@/lib/analytics';
import { bumpDaily } from '@/lib/missionProgress';
import SentenceMic from '@/components/mission/SentenceMic';
import Zhuyin, { useZhuyin } from '@/components/Zhuyin';

interface Props {
  challenges: QuizQuestion[];
  /** missed：答錯（含口說跳過）的題號，用「原本整課的題號」回報，訂正時只出這幾題 */
  onComplete: (score: number, total: number, missed: number[]) => void;
  /** 訂正回合：只傳錯的那幾題進來時，附上它們在整課裡原本的題號 */
  indices?: number[];
  /** 每答完一題就回報（訂正回合用：答對一題就先記一題，重整也不會掉） */
  onResult?: (index: number, correct: boolean) => void;
  /** 訂正回合：學習記錄多帶一個 fix 標記 */
  fix?: boolean;
  praiseLevel?: 'low' | 'mid' | 'high';
  level?: number;   // 課程級別，決定獎勵語音用中文(L1-4)或英文(L5+)
  audioIndex?: LessonAudioIndex;   // 該課的「文字→錄音」對照，讓整句題目也能播真人錄音
}

const typeLabel: Record<string, { icon: string; label: string; characterKey: string; characterAction: string }> = {
  'listen-pick': { icon: '🎧', label: '聲音偵探', characterKey: 'coco', characterAction: 'listen' },
  'speak': { icon: '🗣', label: '魔法咒語', characterKey: 'polly', characterAction: 'sing' },
  'match': { icon: '🔗', label: '連連看尋寶', characterKey: 'benny', characterAction: 'read' },
  'spell': { icon: '✍️', label: '字母拼圖', characterKey: 'ruby', characterAction: 'write' },
  'fill-blank': { icon: '📝', label: '缺字之謎', characterKey: 'finn', characterAction: 'talk' },
  'read': { icon: '📖', label: '故事解謎', characterKey: 'benny', characterAction: 'read' },
};

export default function Challenge({ challenges, onComplete, praiseLevel = 'low', level = 1, audioIndex = {}, indices, onResult, fix = false }: Props) {
  const [current, setCurrent] = useState(0);
  const origIndex = (i: number) => indices?.[i] ?? i;   // 這一題在整課裡原本是第幾題
  const missed = useRef<number[]>([]);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [spellInput, setSpellInput] = useState('');
  const [combo, setCombo] = useState(0);
  // 作答耗時：從題目出現到按下答案。能分辨「會但慢」和「猜對」，分數看不出這個差別
  const qStart = useRef<number>(Date.now());
  const attempts = useRef<Record<number, number>>({});
  useEffect(() => { qStart.current = Date.now(); }, [current]);
  // 低年級（L1–L4）看不懂中文題目 → 每題出現時自動唸出來（Vega 2026-09-02）；高年級不自動唸，但點題目一樣可以聽
  const AUTO_READ_ZH_MAX_LEVEL = 4;
  useEffect(() => {
    if (level > AUTO_READ_ZH_MAX_LEVEL || !q?.question) return;
    // 拼字題：題目是「拼拼看：h _ l l o」，中文語音念不出底線那串（孩子按喇叭沒聲音）。
    // 改成只念「拼拼看」，接著播那個單字的錄音——先聽到字，再拼。
    if (q.type === 'spell') {
      const t1 = setTimeout(() => sayZh('拼拼看'), 350);
      const t2 = setTimeout(() => sayAnswer(q.answer), 1500);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
    const t = setTimeout(() => sayZh(q.question), 350);
    return () => clearTimeout(t);
  }, [current]); // eslint-disable-line react-hooks/exhaustive-deps

  // 中文題目：先播 Anna Su 預錄（Vega 2026-12-13：手機機器語音太難聽），沒錄到的才用機器語音
  async function sayZh(text: string) {
    if (!(await playZhQuestion(text))) speakChinese(text);
  }

  // 題目的答案多半是課文單字，先試真人錄音，沒有才用 TTS
  // slow：🐢 慢速再聽一次
  async function sayAnswer(text: string, rate = 0.7, slow = false) {
    const path = findLessonAudio(audioIndex, level, text);
    if (slow) rate = SLOW_TTS_RATE;
    if (path && await playLesson(path, undefined, slow ? SLOW_CLIP_RATE : 1)) {
      track({ kind: 'replay', level, step: 'challenge', item: text, audioSrc: 'el' });
      return;
    }
    track({ kind: 'replay', level, step: 'challenge', item: text, audioSrc: 'tts' });
    speak(text, rate);
  }

  const q = challenges[current];
  const info = typeLabel[q.type] || typeLabel['fill-blank'];
  // L1–L2 還不識字：題目國字上面標注音，家長可關（Vega 2026-12-13）
  const ZHUYIN_MAX_LEVEL = 2;
  const [zhuyinOn, toggleZhuyin] = useZhuyin();
  const showZhuyin = level <= ZHUYIN_MAX_LEVEL;

  // speak imported from @/lib/speech

  function handleAnswer(answer: string) {
    if (showResult) return;
    setSelected(answer);
    const correct = answer.toLowerCase().trim() === q.answer.toLowerCase().trim();
    attempts.current[current] = (attempts.current[current] ?? 0) + 1;
    const orig = origIndex(current);
    track({
      kind: 'answer', level, step: 'challenge',
      item: `q${orig + 1}:${q.answer}`,             // 題目 ID：第幾題＋答案
      correct,
      ms: Date.now() - qStart.current,              // 作答耗時
      attempt: attempts.current[current],
      meta: { type: q.type, chose: answer, ...(fix ? { fix: true } : {}) },
    });
    if (!correct && !missed.current.includes(orig)) missed.current.push(orig);
    onResult?.(orig, correct);
    if (correct) {
      // 今日任務「字母拼圖」只算拼字題，選擇題不算——不然一課就破表
      if (q.type === 'spell') bumpDaily('spell');
      playCorrect();
      const newCombo = combo + 1;
      // 連對 3/5/10 題播專屬獎勵語音，其餘節點播鼓勵語
      if (newCombo === 3 || newCombo === 5 || newCombo === 10) {
        playReward(`reward-streak-${newCombo}`, level);
      } else if (newCombo === 7) {
        playPraise(praiseLevel);
      }
      setScore(s => s + 1);
      setCombo(newCombo);
    } else {
      playWrong();
      setCombo(0);
    }
    setShowResult(true);

    setTimeout(() => {
      if (current < challenges.length - 1) {
        setCurrent(c => c + 1);
        setSelected(null);
        setShowResult(false);
        setSpellInput('');
      } else {
        onComplete(score + (correct ? 1 : 0), challenges.length, [...missed.current]);
      }
    }, 1500);
  }

  return (
    <div className="animate-slide-up">
      {/* 進度 + Combo */}
      <div className="flex items-center gap-3 mb-4">
        <div className="flex gap-1 flex-1">
          {challenges.map((_, i) => (
            <div key={i} className={`h-2 flex-1 rounded-full transition-all ${
              i < current ? 'bg-green-400' : i === current ? 'bg-orange-400' : 'bg-gray-200'
            }`} />
          ))}
        </div>
        {showZhuyin && (
          <button onClick={toggleZhuyin} aria-pressed={zhuyinOn} aria-label="注音開關"
            className={`px-2 py-0.5 rounded-full text-xs font-bold border cursor-pointer ${zhuyinOn ? 'bg-sky-100 border-sky-300 text-sky-700' : 'bg-gray-100 border-gray-200 text-gray-400'}`}>
            ㄅㄆㄇ
          </button>
        )}
        {combo >= 3 && (
          <div className="bg-orange-500 text-white px-3 py-1 rounded-full text-sm font-bold animate-bounce">
            🔥 Combo x{combo}!
          </div>
        )}
      </div>

      {/* 角色 + 題型 */}
      <div className="text-center mb-4">
        <img src={`/characters/${info.characterKey}/${info.characterKey}-${info.characterAction}.png`} alt={info.label} className="inline-block w-40 h-40 object-contain mb-1" />
        <p className="text-sm font-medium text-gray-500">
          {info.icon} {info.label}
        </p>
      </div>

      {/* 星星計分 */}
      <div className="flex justify-center gap-1 mb-4">
        {Array.from({ length: challenges.length }).map((_, i) => (
          <span key={i} className={`text-2xl ${i < score ? 'opacity-100' : 'opacity-20'}`}>⭐</span>
        ))}
      </div>

      {/* 題目區 */}
      <div className="bg-white rounded-3xl p-8 shadow-lg border-2 border-orange-200 max-w-xl mx-auto">
        {q.image && <div className="text-center text-4xl mb-3">{q.image}</div>}

        {/* 閱讀理解：先顯示短文/對話（讀，不自動播音，可點🔊選聽） */}
        {q.type === 'read' && q.passage && (
          <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-5 mb-5">
            <p className="text-base leading-relaxed text-gray-800 whitespace-pre-line">{q.passage}</p>
            <button
              onClick={() => sayAnswer(q.passage!.replace(/\n/g, '. '))}
              className="mt-3 text-amber-600 text-sm font-bold hover:underline"
            >
              🔊 聽一次（可選）
            </button>
            <button
              onClick={() => sayAnswer(q.passage!.replace(/\n/g, '. '), 0.7, true)}
              className="mt-3 ml-4 text-amber-600 text-sm font-bold hover:underline cursor-pointer"
            >
              🐢 慢慢聽
            </button>
          </div>
        )}

        <button
          onClick={() => (q.type === 'spell' ? sayAnswer(q.answer) : sayZh(q.question))}
          className="block w-full text-xl font-bold text-center text-gray-800 mb-6 active:scale-[0.99] transition cursor-pointer"
          aria-label="唸出題目"
        >
          {showZhuyin ? <Zhuyin text={q.question} on={zhuyinOn} /> : q.question} <span className="text-base align-middle text-gray-400">🔊</span>
        </button>

        {/* 聽力題：加播放按鈕 */}
        {q.type === 'listen-pick' && (
          <div className="text-center mb-4">
            <button
              onClick={() => sayAnswer(q.answer)}
              className="bg-blue-100 text-blue-600 px-6 py-3 rounded-2xl font-bold hover:bg-blue-200 transition active:scale-95"
            >
              🔊 播放音檔
            </button>
            <button
              onClick={() => sayAnswer(q.answer, 0.7, true)}
              aria-label="慢速再聽一次"
              className="ml-2 bg-blue-50 text-blue-600 px-5 py-3 rounded-2xl font-bold hover:bg-blue-100 transition active:scale-95 cursor-pointer"
            >
              🐢 慢慢聽
            </button>
          </div>
        )}

        {/* 口說題 */}
        {q.type === 'speak' && (
          <div className="text-center mb-4">
            <button
              onClick={() => sayAnswer(q.answer)}
              className="bg-green-100 text-green-600 px-6 py-3 rounded-2xl font-bold hover:bg-green-200 transition active:scale-95 mb-3"
            >
              🔊 先聽示範
            </button>
            <button
              onClick={() => sayAnswer(q.answer, 0.7, true)}
              aria-label="慢速示範"
              className="ml-2 bg-green-50 text-green-600 px-5 py-3 rounded-2xl font-bold hover:bg-green-100 transition active:scale-95 mb-3 cursor-pointer"
            >
              🐢 慢慢聽
            </button>
            <p className="text-sm text-gray-400 mb-3">聽完示範，按麥克風念給我聽</p>
            {/* 真的聽孩子念（跟小挑戰、翻書一樣）；瀏覽器不支援或沒開麥克風時，SentenceMic 會自己退回「我念完了」 */}
            {!showResult && (
              <SentenceMic level={level}
                key={current}
                target={q.answer}
                fix={fix}
                onDone={() => handleAnswer(q.answer)}
                onSkip={() => handleAnswer('')}
              />
            )}
          </div>
        )}

        {/* 拼寫題 */}
        {q.type === 'spell' && (
          <div className="text-center mb-4">
            {/* 先聽單字再拼：喇叭播的是要拼的那個字（真人錄音），烏龜是慢速 */}
            <div className="mb-4">
              <button
                onClick={() => sayAnswer(q.answer)}
                aria-label="聽這個單字"
                className="bg-blue-100 text-blue-600 px-6 py-3 rounded-2xl font-bold hover:bg-blue-200 transition active:scale-95 cursor-pointer"
              >
                🔊 聽單字
              </button>
              <button
                onClick={() => sayAnswer(q.answer, 0.7, true)}
                aria-label="慢速聽這個單字"
                className="ml-2 bg-blue-50 text-blue-600 px-5 py-3 rounded-2xl font-bold hover:bg-blue-100 transition active:scale-95 cursor-pointer"
              >
                🐢 慢慢聽
              </button>
            </div>
            <input
              type="text"
              value={spellInput}
              onChange={(e) => setSpellInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAnswer(spellInput); }}
              placeholder="在這裡打字..."
              className="text-center text-2xl font-bold border-2 border-gray-200 rounded-2xl px-6 py-3 w-48 focus:outline-none focus:border-orange-400 transition"
              autoFocus
              disabled={showResult}
            />
            <div className="mt-3">
              <button
                onClick={() => handleAnswer(spellInput)}
                disabled={!spellInput.trim() || showResult}
                className="bg-orange-500 text-white px-8 py-3 rounded-2xl font-bold hover:bg-orange-600 transition active:scale-95 disabled:opacity-50"
              >
                確認 ✓
              </button>
            </div>
          </div>
        )}

        {/* 選擇題（listen-pick, match, fill-blank） */}
        {(q.type === 'listen-pick' || q.type === 'match' || q.type === 'fill-blank' || q.type === 'read') && q.options && (
          <div className="grid grid-cols-2 gap-3">
            {q.options.map((option) => {
              let btnClass = 'bg-white border-2 border-gray-200 hover:border-orange-400 hover:bg-orange-50';
              if (showResult && option === q.answer) {
                btnClass = 'bg-green-100 border-2 border-green-500 scale-105';
              } else if (showResult && option === selected && option !== q.answer) {
                btnClass = 'bg-red-100 border-2 border-red-400';
              }

              return (
                <button
                  key={option}
                  onClick={() => handleAnswer(option)}
                  disabled={showResult}
                  className={`${btnClass} rounded-2xl p-4 text-lg font-medium text-gray-700 transition-all duration-200 active:scale-95 relative`}
                >
                  {option}
                  {/* 低年級看不懂英文選項 → 小喇叭先聽再選（點喇叭不算作答） */}
                  {level <= AUTO_READ_ZH_MAX_LEVEL && !showResult && (
                    <span
                      role="button"
                      aria-label="唸出這個選項"
                      onClick={e => { e.stopPropagation(); sayAnswer(option); }}
                      className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-blue-100 text-blue-600 text-sm flex items-center justify-center shadow"
                    >🔊</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* 結果顯示 */}
        {showResult && (
          <div className="mt-4 text-center animate-slide-up">
            {(selected?.toLowerCase().trim() === q.answer.toLowerCase().trim()) ? (
              <div>
                <p className="text-green-600 font-bold text-lg">
                  {combo >= 5 ? '💥 SUPER COMBO!' : combo >= 3 ? '🔥 Combo!' : '⭐ Correct!'}
                </p>
                {combo >= 3 && <p className="text-orange-500 text-sm">連續答對 {combo} 題！</p>}
              </div>
            ) : (
              <p className="text-orange-500 font-bold text-lg">
                💪 Almost! 答案是：{q.answer}
              </p>
            )}
          </div>
        )}
      </div>

      <p className="text-center text-sm text-gray-400 mt-4">
        {current + 1} / {challenges.length}
      </p>
    </div>
  );
}
