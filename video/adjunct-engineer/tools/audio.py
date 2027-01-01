"""Synthesise the music bed and sound effects from data/timing.json and mix them
under the narration. Everything is generated here, so there are no licences to track.
Usage: python3 tools/audio.py [narration.mp3]  ->  out/audio.wav"""
import json, sys, pathlib, subprocess
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
SR = 48000
timing = json.loads((ROOT / 'data/timing.json').read_text())
DUR = timing['duration']
N = int(DUR * SR)
T = lambda i: timing['cues'][i]['start']
rng = np.random.default_rng(3)


def tt(d):
    return np.arange(int(d * SR)) / SR


def env(d, attack=0.005, decay=None):
    t = tt(d)
    e = np.minimum(1, t / max(attack, 1e-4))
    return e * np.exp(-t / (decay or d / 4))


def lowpass(x, cut):
    a = np.exp(-2 * np.pi * cut / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def noise(d):
    return rng.uniform(-1, 1, int(d * SR))


def add(buf, at, sig, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N or i + len(sig) <= 0:
        return
    j = max(0, i)
    s = sig[j - i:][: N - j] * gain
    buf[j:j + len(s), 0] += s * (1 - max(0, pan))
    buf[j:j + len(s), 1] += s * (1 + min(0, pan))


# ------------------------------------------------------------ effects
def hum(d, f=50):
    t = tt(d)
    e = np.minimum(1, t / 0.5) * np.minimum(1, (d - t) / 0.5)
    return (np.sin(2 * np.pi * f * 2 * t) + 0.45 * np.sin(2 * np.pi * f * 4 * t) + 0.2 * np.sin(2 * np.pi * f * 6 * t)) * e


def thunk(f=95, d=0.35):
    t = tt(d)
    body = np.sin(2 * np.pi * f * t * (1 - 0.35 * t / d)) * env(d, 0.002, 0.07)
    click = lowpass(noise(d), 3500) * env(d, 0.001, 0.012)
    return body + click * 1.4


def tick(f=1500, d=0.09):
    return (np.sin(2 * np.pi * f * tt(d)) * 0.5 + lowpass(noise(d), 5000)) * env(d, 0.001, 0.012)


def whoosh(d, down=True):
    t = tt(d)
    k = t / d
    n = noise(d)
    mixed = lowpass(n, 500) * (k if down else 1 - k) + lowpass(n, 2200) * ((1 - k) if down else k)
    sub = np.sin(2 * np.pi * np.cumsum(90 - 55 * k) / SR) * 0.35
    return (mixed + sub) * np.sin(np.pi * k) ** 1.5


def slide(d):
    t = tt(d)
    n = lowpass(noise(d), 1800) - lowpass(noise(d), 400) * 0.5
    return n * (0.6 + 0.4 * np.sin(2 * np.pi * 27 * t)) * np.minimum(1, t / 0.05) * np.minimum(1, (d - t) / 0.08)


def lock(step):
    d = 0.28
    f = 520 * 2 ** (step * 3 / 12)
    return (np.sin(2 * np.pi * f * tt(d)) + 0.5 * np.sin(2 * np.pi * f * 2.76 * tt(d))) * env(d, 0.001, 0.05) + tick(2400, d) * 0.6


def paper(d=0.45):
    t = tt(d)
    return (noise(d) - lowpass(noise(d), 1200)) * (np.sin(np.pi * t / d) ** 2) * (0.6 + 0.4 * rng.random(len(t)))


def chime(d=0.9):
    t = tt(d)
    return sum(np.sin(2 * np.pi * f * t) * g for f, g in ((880, 1.0), (1318.5, 0.6), (1760, 0.3))) * env(d, 0.01, 0.22)


def effects():
    b = np.zeros((N, 2))
    add(b, 0, hum(T(5)), 0.045)
    add(b, T(5), thunk(80, 0.5), 0.6)                       # "ได้ครับ"
    add(b, T(7), chime(), 0.07)
    add(b, T(8), whoosh(T(11) - T(8) + 0.25), 0.4)          # dive into the red lamp
    add(b, T(13), hum(max(1.0, T(17) - T(13)), 45), 0.025)
    for k, (a, z) in enumerate(((17, 18), (19, 20), (21, 22), (23, 24))):
        d = max(0.25, T(z) + 0.2 - T(a))
        add(b, T(a), slide(d), 0.16, -0.25)
        add(b, T(a) + d, lock(k), 0.2, 0.1 * k)
    add(b, T(29), slide(0.55), 0.14)
    add(b, T(30), slide(0.55), 0.14)
    add(b, T(31) + 0.35, thunk(130, 0.25), 0.25, -0.3)
    add(b, T(31) + 0.65, thunk(150, 0.25), 0.25, 0.3)
    add(b, T(38) - 0.05, paper(), 0.3)
    add(b, T(39), tick(1100), 0.55, 0.4)                    # switch that does nothing
    add(b, T(39) + 0.12, tick(700), 0.35, 0.4)
    add(b, T(39) + 0.55, paper(0.7), 0.2)
    add(b, T(40), slide(max(0.3, T(41) - T(40) - 0.1)), 0.07, 0.2)
    for i in (41, 45, 49, 51, 53):
        add(b, T(i), tick(1900), 0.28)
    add(b, T(47), whoosh(max(0.4, T(49) - T(47)), False), 0.07)
    add(b, T(49), chime(0.5)[::-1], 0.03)
    add(b, T(54) - 0.25, chime(0.6), 0.09)                  # test passes
    add(b, T(54) + 0.22, thunk(110, 0.4), 0.42)             # energise
    add(b, T(54) + 0.3, hum(max(0.5, T(55) - T(54) - 0.3), 50), 0.035)
    add(b, T(55), hum(max(0.5, T(59) - 0.3 - T(55)), 40), 0.04)
    add(b, T(59), thunk(68, 0.7), 0.85)                     # the one breaker
    add(b, T(59) + 0.05, chime(), 0.08)
    add(b, T(62), paper(0.35), 0.16)
    add(b, DUR - 1.6, hum(1.6), 0.035)
    return b


# ------------------------------------------------------------ music: 104 BPM, warm bass, no vocals
def music():
    b = np.zeros((N, 2))
    beat = 60 / 104
    chords = [(45, 57, 60, 64), (41, 57, 60, 65), (48, 55, 60, 64), (43, 55, 59, 62)]  # Am F C G
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    kick_t = tt(0.28)
    kick = np.sin(2 * np.pi * np.cumsum(48 + 70 * np.exp(-kick_t / 0.03)) / SR) * np.exp(-kick_t / 0.09)
    hat = (noise(0.06) - lowpass(noise(0.06), 6000)) * env(0.06, 0.001, 0.012)
    n_beats = int(DUR / beat) + 1
    for i in range(n_beats):
        at = i * beat
        root, *pad = chords[(i // 8) % 4]
        if i % 2 == 0:
            add(b, at, kick, 0.34)
        add(b, at + beat / 2, hat, 0.055, 0.35 if i % 4 < 2 else -0.35)
        d = beat * 0.42
        bass = (np.sin(2 * np.pi * hz(root) * tt(d)) + 0.35 * np.sin(4 * np.pi * hz(root) * tt(d))) * env(d, 0.008, 0.14)
        add(b, at, bass, 0.2)
        add(b, at + beat * 0.75, bass, 0.11)
        if i % 8 == 0:
            d = beat * 8
            t = tt(d)
            e = np.minimum(1, t / 0.8) * np.minimum(1, (d - t) / 0.8)
            for j, m in enumerate(pad):
                tone = np.sin(2 * np.pi * hz(m) * t) + 0.5 * np.sin(2 * np.pi * hz(m) * 1.003 * t)
                add(b, at, tone * e, 0.022, (j - 1) * 0.5)
    fade = np.ones(N)
    fi, fo = int(0.6 * SR), int(0.8 * SR)
    fade[:fi] = np.linspace(0, 1, fi)
    fade[-fo:] = np.linspace(1, 0, fo)
    return b * fade[:, None]


def load(path):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'])
    return np.frombuffer(raw, np.float32).reshape(-1, 2)


def gate(at, length, ramp=0.04):
    g = np.ones(N)
    a, z, r = int(at * SR), int((at + length) * SR), int(ramp * SR)
    g[max(0, a - r):a] = np.linspace(1, 0, a - max(0, a - r))
    g[a:z] = 0
    g[z:z + r] = np.linspace(0, 1, len(g[z:z + r]))
    return g[:, None]


mus, fx = music(), effects()
# 0.3 s of silence right before the answer, on every layer except the voice
quiet = gate(T(59) - 0.3, 0.28, 0.03)
mus *= quiet
fx *= quiet

mix = mus * 0.75 + fx
if len(sys.argv) > 1:
    v = load(sys.argv[1])[:N]
    voice = np.zeros((N, 2))
    voice[:len(v)] = v
    voice *= 0.89 / max(1e-6, np.abs(voice).max())
    # duck music and effects while the narrator speaks
    win = int(0.05 * SR)
    level = np.sqrt(np.convolve(np.mean(voice ** 2, axis=1), np.ones(win) / win, 'same'))
    speaking = np.clip(level / 0.04, 0, 1)
    speaking = np.convolve(speaking, np.ones(int(0.25 * SR)) / int(0.25 * SR), 'same')
    mix = voice + mus * (0.75 - 0.52 * speaking)[:, None] + fx * (1 - 0.4 * speaking)[:, None]

mix = np.tanh(mix * 1.05) / 1.05
(ROOT / 'out').mkdir(exist_ok=True)
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-',
                      '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', str(SR), str(ROOT / 'out/audio.wav')], stdin=subprocess.PIPE)
p.communicate(mix.astype(np.float32).tobytes())
print('out/audio.wav', DUR, 's', 'with voice' if len(sys.argv) > 1 else 'music+effects only')
