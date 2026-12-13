#!/bin/bash
# 上傳中文題目錄音到 R2：adventure-audio/lessons/zh/<hash>.mp3
# 用法：bash scripts/upload_zh_questions.sh ~/Desktop/vega-voice/zh-questions
# 一定要 --remote，不然只寫進本機模擬環境。
set -euo pipefail
DIR="${1:?錄音資料夾}"
cd "$DIR"
ls *.mp3 | xargs -P 8 -I{} sh -c \
  'npx wrangler r2 object put "adventure-audio/lessons/zh/{}" --file "{}" --content-type audio/mpeg --remote >/dev/null 2>&1 && echo ok {} || echo FAIL {}'
