import { requireDb, type Handler } from "../../../_lib/env";
import { error, json } from "../../../_lib/http";
import { getSessionUser } from "../../../_lib/auth-server";

/** GET /api/me/events/summary → { events_count, lessons_done, had_pretest }（退出問卷的匿名狀態快照用） */
export const onRequestGet: Handler = async ({ request, env }) => {
  const s = await getSessionUser(request, env);
  if (!s) return error(401, "Unauthorized");
  const row = await requireDb(env)
    .prepare("SELECT COUNT(*) AS n, SUM(kind = 'lesson_end') AS lessons, SUM(kind = 'pretest') AS pre FROM ae_events WHERE user_id = ?")
    .bind(s.id)
    .first<{ n: number; lessons: number | null; pre: number | null }>();
  return json({ events_count: Number(row?.n ?? 0), lessons_done: Number(row?.lessons ?? 0), had_pretest: Number(row?.pre ?? 0) > 0 });
};
