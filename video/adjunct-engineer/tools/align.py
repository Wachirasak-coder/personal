"""Time every subtitle cue from a narration file (faster-whisper word timestamps
matched character by character against the known script).
Usage: python3 tools/align.py narration.mp3 [tail_seconds]"""
import json, re, sys, difflib, pathlib, subprocess
import numpy as np
from faster_whisper import WhisperModel

ROOT = pathlib.Path(__file__).resolve().parent.parent
audio = sys.argv[1]
tail = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0
MODEL = 'deepdml/faster-whisper-large-v3-turbo-ct2'

SPOKEN = [('กว.', 'กอวอ'), ('ปวส.', 'ปอวอสอ'), ('ปวช.', 'ปอวอชอ'), ('10', 'สิบ'), ('1', 'หนึ่ง'), ('2', 'สอง'), ('4', 'สี่'), ('6', 'หก')]
def norm(t):
    for a, b in SPOKEN:
        t = t.replace(a, b)
    return re.sub(r'[^ก-๎]', '', t.replace('ๆ', ''))

cue_lines = (ROOT / 'data/cues.txt').read_text().strip().split('\n')
cues = [c for l in cue_lines for c in l.split('|')]

# Transcribe phrase by phrase (split on pauses): long-form decoding tends to skip whole phrases.
RATE = 16000
pcm = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', audio, '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-']), np.float32)
hop = RATE // 50
rms = np.array([np.sqrt(np.mean(pcm[i:i + hop] ** 2)) for i in range(0, len(pcm), hop)])
loud = rms > max(0.006, np.percentile(rms, 95) * 0.06)
phrases, i = [], 0
while i < len(loud):
    if not loud[i]:
        i += 1
        continue
    j, quiet = i, 0
    while j < len(loud) and quiet < 9:  # 180 ms of silence ends a phrase
        quiet = 0 if loud[j] else quiet + 1
        j += 1
    phrases.append([i * hop / RATE, (j - quiet) * hop / RATE])
    i = j
merged = []
for a0, b0 in phrases:
    if merged and (b0 - merged[-1][0] <= 4.5 or b0 - a0 < 0.5) and a0 - merged[-1][1] < 0.45:
        merged[-1][1] = b0
    else:
        merged.append([a0, b0])

model = WhisperModel(MODEL, device='cpu', compute_type='int8', cpu_threads=4)
heard, times = [], []
for a0, b0 in merged:
    lo, hi = max(0, int((a0 - 0.08) * RATE)), int((b0 + 0.12) * RATE)
    offset = lo / RATE
    segments, _ = model.transcribe(pcm[lo:hi], language='th', word_timestamps=True, beam_size=5, condition_on_previous_text=False)
    for seg in segments:
        for w in seg.words or []:
            text = norm(w.word)
            ws, we = max(a0, offset + w.start), min(b0 + 0.05, offset + w.end)
            we = max(we, ws + 0.02)
            for i, ch in enumerate(text):
                heard.append(ch)
                times.append((ws + (we - ws) * i / len(text), ws + (we - ws) * (i + 1) / len(text)))

script, owner = '', []
for i, c in enumerate(cues):
    n = norm(c)
    script += n
    owner += [i] * len(n)
match = difflib.SequenceMatcher(None, script, ''.join(heard), autojunk=False)
at = [None] * len(script)
hit = 0
for a, b, size in match.get_matching_blocks():
    for k in range(size):
        at[a + k] = times[b + k]
        hit += 1
ratio = hit / len(script)

dur_audio = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', audio]))
# interpolate characters the recogniser missed
known = [(i, t) for i, t in enumerate(at) if t]
def interp(i):
    if at[i]:
        return at[i][0]
    prev = max((k for k in known if k[0] < i), default=(-1, (0, 0)), key=lambda k: k[0])
    nxt = min((k for k in known if k[0] > i), default=(len(script), (dur_audio, dur_audio)), key=lambda k: k[0])
    f = (i - prev[0]) / (nxt[0] - prev[0])
    return prev[1][1] + (nxt[1][0] - prev[1][1]) * f

out, pos = [], 0
for i, c in enumerate(cues):
    n = len(norm(c))
    start = interp(pos)
    last = pos + n - 1
    end = at[last][1] if at[last] else interp(last) + 0.12
    out.append({'text': c, 'start': round(max(0.0, start - 0.04), 3), 'end': round(end, 3), 'matched': sum(1 for k in range(pos, pos + n) if at[k]) / n})
    pos += n
out[0]['start'] = 0.0
for i in range(1, len(out)):
    out[i]['start'] = round(max(out[i]['start'], out[i - 1]['start'] + 0.12), 3)
    out[i]['end'] = round(max(out[i]['end'], out[i]['start'] + 0.15), 3)

weak = [f"{i}:{c['text']}" for i, c in enumerate(out) if c['matched'] < 0.35]
(ROOT / 'data/timing.json').write_text(json.dumps({'source': 'aligned', 'audio': str(pathlib.Path(audio).resolve()), 'match': round(ratio, 3), 'duration': round(dur_audio + tail, 3), 'cues': out}, ensure_ascii=False, indent=0))
print(f'match {ratio:.0%}  audio {dur_audio:.2f}s  video {dur_audio + tail:.2f}s  cues {len(out)}')
print('heard:', ''.join(heard)[:400])
print('check these cues by ear:', weak)
