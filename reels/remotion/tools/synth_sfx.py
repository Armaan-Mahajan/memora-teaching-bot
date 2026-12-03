"""Synthesize the reels' sound effects into public/audio/ (no samples, no licensing question).

  tick   short soft click: a counter stepping, a point placed
  pop    rounder blip: something appears
  whoosh filtered noise sweep: a fast move or rotation
  chime  two soft sine partials: the payoff / a finish line

Run once (outputs are committed): python3 tools/synth_sfx.py
Kept deliberately quiet and short: under the voice they should be felt more than heard.
"""
import os, wave
import numpy as np

SR = 48000
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "audio")
rng = np.random.default_rng(11)

def save(name, x, peak=0.8):
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    st = np.vstack([x, x]).T
    with wave.open(os.path.join(OUT, name + ".wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype("<i2").tobytes())

def env(n, attack, decay):
    t = np.arange(n) / SR
    return np.minimum(1, t / attack) * np.exp(-t / decay)

def lowpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X /= np.sqrt(1 + (f / fc) ** 4); return np.fft.irfft(X, len(x))

os.makedirs(OUT, exist_ok=True)
t = lambda d: np.arange(int(SR * d)) / SR
# tick: 2.2 kHz burst, 25 ms
save("tick", np.sin(2 * np.pi * 2200 * t(0.04)) * env(int(SR * 0.04), 0.001, 0.006), 0.5)
# pop: pitch drop 900 → 500 Hz, 90 ms
tt = t(0.09); save("pop", np.sin(2 * np.pi * (900 * tt - 2200 * tt ** 2)) * env(len(tt), 0.002, 0.03), 0.6)
# whoosh: noise through a moving low-pass, 450 ms
n = int(SR * 0.45); noise = rng.standard_normal(n); seg = np.array_split(noise, 30)
sweep = np.concatenate([lowpass(s, 300 + 3000 * np.sin(np.pi * k / 29)) for k, s in enumerate(seg)])
save("whoosh", sweep * np.sin(np.pi * np.arange(n) / n) ** 2, 0.45)
# chime: E6 + B6 sines, 1.1 s
tt = t(1.1); save("chime", (np.sin(2 * np.pi * 1318.5 * tt) + 0.5 * np.sin(2 * np.pi * 1975.5 * tt)) * env(len(tt), 0.004, 0.35), 0.5)
print("wrote tick, pop, whoosh, chime →", os.path.normpath(OUT))
