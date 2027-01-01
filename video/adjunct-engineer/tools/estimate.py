"""Estimate cue start times from syllable counts (used until real narration is aligned)."""
import json, re, sys, pathlib
from pythainlp.tokenize import syllable_tokenize
ROOT = pathlib.Path(__file__).resolve().parent.parent
DUR = float(sys.argv[1]) if len(sys.argv) > 1 else 62.0
lines = [l.split('|') for l in (ROOT / 'data/cues.txt').read_text().strip().split('\n')]

def syl(t):
    n = sum(len([s for s in syllable_tokenize(w) if re.search('[ก-ฮ]', s)]) for w in re.findall(r'[ก-๛]+', t))
    return n + len(re.findall(r'\d+', t))

items = []
for line in lines:
    for i, c in enumerate(line):
        w = syl(c) + 0.35
        pause = 2.2 if i == len(line) - 1 else (1.0 if c.endswith('?') else 0.0)
        items.append((c, w, pause))
k = DUR / (sum(w + p for _, w, p in items) + 2.0)
t, cues = 0.0, []
for c, w, p in items:
    cues.append({'text': c, 'start': round(t, 3), 'end': round(t + w * k, 3)})
    t += (w + p) * k
(ROOT / 'data/timing.json').write_text(json.dumps({'source': 'estimate', 'duration': DUR, 'cues': cues}, ensure_ascii=False, indent=0))
print(len(cues), 'cues', DUR, 's')
for i in (0,5,8,13,17,18,23,24,25,31,35,41,49,55,59,64):
    print(i, cues[i]['start'], cues[i]['text'])
