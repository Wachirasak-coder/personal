#!/usr/bin/env bash
# Build the clip.  ./build.sh narration.mp3 [output.mp4]
# 1) time the cues from the narration  2) mix audio  3) render frames in parallel  4) encode
set -euo pipefail
cd "$(dirname "$0")"
VOICE="${1:?narration file}"
OUT="${2:-out/AdjunctEngineer_NoLicense_TikTok_3D_Final.mp4}"
WORKERS="${WORKERS:-2}"

if [ "${SKIP_ALIGN:-0}" != 1 ]; then python3 tools/align.py "$VOICE"; fi
python3 tools/audio.py "$VOICE"

FRAMES=$(python3 -c "import json;print(round(json.load(open('data/timing.json'))['duration']*30))")
rm -rf out/frames && mkdir -p out/frames
CHUNK=$(( (FRAMES + WORKERS - 1) / WORKERS ))
pids=()
for ((w = 0; w < WORKERS; w++)); do
  node render.js frames $((w * CHUNK)) $(((w + 1) * CHUNK)) > "out/render_$w.log" 2>&1 &
  pids+=($!)
done
for p in "${pids[@]}"; do wait "$p"; done
[ "$(ls out/frames | wc -l)" -eq "$FRAMES" ] || { echo "missing frames"; exit 1; }

ffmpeg -v error -y -framerate 30 -i out/frames/%05d.jpg -i out/audio.wav \
  -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p" \
  -c:v libx264 -preset slow -crf 17 -profile:v high -r 30 \
  -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart "$OUT"
echo "built $OUT"
