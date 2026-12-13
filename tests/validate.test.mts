import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEvent } from "../functions/_lib/validate.ts";

const dev = "11111111-2222-4333-8444-555555555555";

test("合格的事件：boolean → 0/1、meta → JSON 字串、缺的欄位 → null", () => {
  const e = parseEvent({ device_id: dev, kind: "answer", level: 1, step: "challenge", item: "q3:apple", correct: true, attempt: 1, ms: 1234, meta: { type: "pick" }, app_version: "1.0", bucket: "A" });
  assert.ok(e);
  assert.equal(e.correct, 1);
  assert.equal(e.meta, '{"type":"pick"}');
  assert.equal(e.mission, null);
  assert.equal(e.audio_src, null);
});

test("不合格就整筆退回", () => {
  assert.equal(parseEvent(null), null);
  assert.equal(parseEvent({ device_id: "not-a-uuid", kind: "answer" }), null);
  assert.equal(parseEvent({ device_id: dev, kind: "hack" }), null);
  assert.equal(parseEvent({ device_id: dev, kind: "replay", audio_src: "mp3" }), null);
  assert.equal(parseEvent({ device_id: dev, kind: "answer", meta: "x".repeat(3000) }), null);
  assert.equal(parseEvent({ device_id: dev, kind: "answer", meta: { big: "x".repeat(3000) } }), null);
});

test("前端送來的 user_id 不會進到結果裡（由伺服器決定）", () => {
  const e = parseEvent({ device_id: dev, kind: "lesson_start", user_id: "someone-else" });
  assert.ok(e);
  assert.equal("user_id" in e, false);
});
