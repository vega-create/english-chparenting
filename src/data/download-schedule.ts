/**
 * 下載素材每週上新排程（docs/downloads-plan.md 3.1、5.4 #2 #7）。
 *
 * 規則：每週四台北 00:10 上新一「週包」＝ 12 級同步各一課；第 1 週是每級的第 1 課，20 週走完一輪。
 * 下載頁與 sitemap 只列 publishAt <= NEXT_PUBLIC_BUILD_DATE 的素材；未到期的素材頁不產生。
 * .github/workflows/scheduled-publish.yml 每天 grep 這個檔案的 `publishAt: "今天"`，有到期才建置。
 *
 * ⚠️ publishAt 要寫成字面量（不要用程式算），workflow 的 grep 才抓得到。
 *    要改起始日：改 DOWNLOAD_START 後重跑 scripts/gen_download_schedule.py 的邏輯（或手改 20 行）。
 */

export const DOWNLOAD_START = "2026-12-17"; // 第一個上新日（週四）

export interface DownloadWeek {
  week: number;       // 1–20
  mission: number;    // 該週 12 級都上第幾課
  publishAt: string;  // YYYY-MM-DD（台北）
}

export const DOWNLOAD_SCHEDULE: DownloadWeek[] = [
  { week:  1, mission:  1, publishAt: "2026-12-17" },
  { week:  2, mission:  2, publishAt: "2026-12-24" },
  { week:  3, mission:  3, publishAt: "2026-12-31" },
  { week:  4, mission:  4, publishAt: "2027-01-07" },
  { week:  5, mission:  5, publishAt: "2027-01-14" },
  { week:  6, mission:  6, publishAt: "2027-01-21" },
  { week:  7, mission:  7, publishAt: "2027-01-28" },
  { week:  8, mission:  8, publishAt: "2027-02-04" },
  { week:  9, mission:  9, publishAt: "2027-02-11" },
  { week: 10, mission: 10, publishAt: "2027-02-18" },
  { week: 11, mission: 11, publishAt: "2027-02-25" },
  { week: 12, mission: 12, publishAt: "2027-03-04" },
  { week: 13, mission: 13, publishAt: "2027-03-11" },
  { week: 14, mission: 14, publishAt: "2027-03-18" },
  { week: 15, mission: 15, publishAt: "2027-03-25" },
  { week: 16, mission: 16, publishAt: "2027-04-01" },
  { week: 17, mission: 17, publishAt: "2027-04-08" },
  { week: 18, mission: 18, publishAt: "2027-04-15" },
  { week: 19, mission: 19, publishAt: "2027-04-22" },
  { week: 20, mission: 20, publishAt: "2027-04-29" },
];

/** 某一課（任一級）的上新日；超出 20 課回 undefined。 */
export function publishAtFor(mission: number): string | undefined {
  return DOWNLOAD_SCHEDULE.find((w) => w.mission === mission)?.publishAt;
}

/** 建置日期當天（含）以前已上新的週；buildDate 為 YYYY-MM-DD。 */
export function publishedWeeks(buildDate: string): DownloadWeek[] {
  return DOWNLOAD_SCHEDULE.filter((w) => w.publishAt <= buildDate);
}

/** ISO 週代號（量測用，如 2026-W51） */
export function isoWeek(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00Z");
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThu = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((d.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
