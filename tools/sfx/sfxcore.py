import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt, sosfiltfilt

SR = 44100
PEAK_DB = -3.0


def n_samples(dur):
    return int(round(dur * SR))


def tvec(dur):
    return np.arange(n_samples(dur)) / SR


def rng_for(seed):
    return np.random.default_rng(seed)


def noise(dur, rng):
    return rng.standard_normal(n_samples(dur))


def pad_to(x, n):
    if len(x) >= n:
        return x[:n]
    return np.concatenate([x, np.zeros(n - len(x))])


def place(dst, src, start_s, gain=1.0):
    i = int(round(start_s * SR))
    if i >= len(dst) or i < 0:
        return dst
    m = min(len(src), len(dst) - i)
    dst[i:i + m] += src[:m] * gain
    return dst


def contour(dur, points, log=True):
    n = n_samples(dur)
    x = np.linspace(0.0, 1.0, n)
    ts = np.array([p[0] for p in points])
    vs = np.array([p[1] for p in points], dtype=float)
    if log:
        return np.exp(np.interp(x, ts, np.log(vs)))
    return np.interp(x, ts, vs)


def env_ad(dur, attack, decay_tau, curve=1.0):
    t = tvec(dur)
    a = np.clip(t / max(attack, 1e-5), 0.0, 1.0) ** curve
    d = np.exp(-np.maximum(t - attack, 0.0) / decay_tau)
    return a * d


def env_hump(dur, peak_pos=0.4, sharp=1.5):
    x = np.linspace(0.0, 1.0, n_samples(dur))
    up = np.clip(x / peak_pos, 0, 1)
    down = np.clip((1 - x) / (1 - peak_pos), 0, 1)
    return np.where(x < peak_pos, np.sin(up * np.pi / 2) ** sharp, np.sin(down * np.pi / 2) ** (sharp * 1.3))


def sine_sweep(dur, f, phase0=0.0):
    n = n_samples(dur)
    f = np.broadcast_to(np.asarray(f, dtype=float), (n,))
    ph = phase0 + 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph)


def harmonic_source(f0, max_freq=9000.0, tilt=1.0):
    ph = 2 * np.pi * np.cumsum(f0) / SR
    out = np.zeros_like(f0)
    kmax = int(max_freq / max(np.min(f0), 20.0)) + 1
    for k in range(1, kmax + 1):
        mask = (k * f0) < max_freq
        if not mask.any():
            break
        out += mask * np.sin(k * ph) / (k ** tilt)
    return out


def partials(dur, base, ratios, amps, decays, rng, detune=0.0, attack=0.001):
    t = tvec(dur)
    out = np.zeros_like(t)
    for r, a, d in zip(ratios, amps, decays):
        f = base * r * (1.0 + rng.uniform(-detune, detune))
        ph = rng.uniform(0, 2 * np.pi)
        out += a * np.sin(2 * np.pi * f * t + ph) * np.exp(-t / d)
    return out * np.clip(t / attack, 0, 1)


def fm_bell(f, dur, rng, index=2.5, ratio=3.5, decay=0.3):
    t = tvec(dur)
    ienv = index * np.exp(-t / (decay * 0.4))
    x = np.sin(2 * np.pi * f * t + ienv * np.sin(2 * np.pi * f * ratio * t + rng.uniform(0, 6.28)))
    return x * env_ad(dur, 0.003, decay)


def fm_tone(dur, f, ratio, index):
    n = n_samples(dur)
    f = np.broadcast_to(np.asarray(f, dtype=float), (n,))
    index = np.broadcast_to(np.asarray(index, dtype=float), (n,))
    mod = np.sin(2 * np.pi * np.cumsum(f * ratio) / SR)
    return np.sin(2 * np.pi * np.cumsum(f) / SR + index * mod)


def bp(x, lo, hi, order=2):
    sos = butter(order, [lo, min(hi, SR * 0.45)], btype="band", fs=SR, output="sos")
    return sosfilt(sos, x)


def lp(x, fc, order=2):
    sos = butter(order, min(fc, SR * 0.45), btype="low", fs=SR, output="sos")
    return sosfilt(sos, x)


def hp(x, fc, order=2):
    sos = butter(order, fc, btype="high", fs=SR, output="sos")
    return sosfilt(sos, x)


def svf(x, fc, q, mode="band"):
    n = len(x)
    fc = np.broadcast_to(np.asarray(fc, dtype=float), (n,))
    q = np.broadcast_to(np.asarray(q, dtype=float), (n,))
    g = np.tan(np.pi * np.clip(fc, 10.0, SR * 0.45) / SR)
    k = 1.0 / q
    a1 = 1.0 / (1.0 + g * (g + k))
    a2 = g * a1
    a3 = g * a2
    out = np.empty(n)
    ic1 = ic2 = 0.0
    xs = x.tolist()
    a1l, a2l, a3l, kl = a1.tolist(), a2.tolist(), a3.tolist(), k.tolist()
    for i in range(n):
        v3 = xs[i] - ic2
        v1 = a1l[i] * ic1 + a2l[i] * v3
        v2 = ic2 + a2l[i] * ic1 + a3l[i] * v3
        ic1 = 2 * v1 - ic1
        ic2 = 2 * v2 - ic2
        if mode == "band":
            out[i] = kl[i] * v1
        elif mode == "low":
            out[i] = v2
        else:
            out[i] = xs[i] - kl[i] * v1 - v2
    return out


def formant(x, freqs, qs, gains):
    out = np.zeros_like(x)
    for f, q, g in zip(freqs, qs, gains):
        out += g * svf(x, f, q, "band")
    return out


def saturate(x, drive=2.0):
    return np.tanh(x * drive) / np.tanh(drive)


def norm(x):
    p = np.max(np.abs(x))
    return x / p if p > 0 else x


def reverb(x, rng, rt=0.6, wet=0.25, tone=5000.0, predelay=0.008, tail=True):
    t = tvec(rt)
    ir = rng.standard_normal(len(t)) * np.exp(-6.91 * t / rt)
    ir = lp(ir, tone)
    ir[: n_samples(predelay)] = 0.0
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-12
    out_len = len(x) + (len(ir) if tail else 0)
    w = pad_to(fftconvolve(x, ir), out_len)
    dry = pad_to(x, out_len)
    return dry * (1 - wet * 0.5) + w * wet


def jitter_curve(dur, rng, rate=30.0, depth=1.0):
    j = lp(rng.standard_normal(n_samples(dur)), rate)
    return depth * j / (np.max(np.abs(j)) + 1e-12)


def grains(dur, rng, count, t0, t1, lo, hi, glen=(0.003, 0.01), decay_tau=0.15, gain=1.0, density_pow=1.0):
    out = np.zeros(n_samples(dur))
    for _ in range(count):
        st = t0 + (t1 - t0) * rng.uniform(0, 1) ** density_pow
        gl = rng.uniform(*glen)
        c = rng.uniform(lo, hi)
        g = bp(noise(gl, rng), c * 0.7, c * 1.4) * np.hanning(n_samples(gl))
        place(out, g, st, gain * rng.uniform(0.3, 1.0) * np.exp(-(st - t0) / decay_tau))
    return out


def crackles(dur, rng, count, t0, t1, gain=1.0):
    out = np.zeros(n_samples(dur))
    for _ in range(count):
        st = rng.uniform(t0, t1)
        gl = rng.uniform(0.0015, 0.006)
        g = hp(noise(gl, rng), rng.uniform(1500, 5000)) * np.exp(-tvec(gl) / (gl * 0.25))
        place(out, g, st, gain * rng.uniform(0.2, 1.0))
    return out


def roar_voice(dur, rng, f0_pts, formants_pts, growl_rate=(30, 40), breath=0.4, sub=0.4):
    t = tvec(dur)
    f0 = contour(dur, f0_pts)
    f0j = f0 * (1 + 0.035 * np.sin(2 * np.pi * 5.0 * t)) * (1 + 0.05 * jitter_curve(dur, rng, 25))
    saw = harmonic_source(f0j, max_freq=6500, tilt=0.9)
    subh = harmonic_source(f0j * 0.5, max_freq=1500, tilt=1.2)
    mod = np.sin(2 * np.pi * np.cumsum(f0j * 0.5) / SR)
    fmv = np.sin(2 * np.pi * np.cumsum(f0j + f0j * 2.2 * mod) / SR)
    gr = 0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(contour(dur, [(0, growl_rate[0]), (1, growl_rate[1])])) / SR)
    gr *= 1 + 0.2 * jitter_curve(dur, rng, 60)
    src = (norm(saw) + sub * norm(subh) + 0.45 * fmv) * gr + noise(dur, rng) * breath
    fs = [contour(dur, p) for p in formants_pts]
    return formant(src, fs, [4.5, 5.5, 7.0][: len(fs)], [1.0, 0.7, 0.35][: len(fs)]), src


def wood_tick(rng, dur, f, decay=0.012, gain_noise=0.6):
    tone = partials(dur, f, [1.0, 2.31, 3.9], [1, 0.4, 0.15], [decay, decay * 0.6, decay * 0.4], rng, attack=0.0004)
    click = bp(noise(dur, rng), f * 1.2, min(f * 3.0, 18000)) * env_ad(dur, 0.0003, 0.003)
    return tone + click * gain_noise


def gong(dur, rng, base=180.0, drop=0.97, decay=1.6):
    t = tvec(dur)
    out = np.zeros_like(t)
    ratios = [1.0, 1.52, 1.97, 2.43, 2.98, 3.6, 4.4, 5.3]
    amps = [1.0, 0.7, 0.6, 0.45, 0.35, 0.25, 0.18, 0.12]
    bend = contour(dur, [(0, 1.0), (0.15, drop), (1, drop)])
    for r, a in zip(ratios, amps):
        f = base * r * (1 + rng.uniform(-0.003, 0.003)) * bend
        d = decay / (0.6 + 0.4 * r)
        sw = np.clip(t / (0.01 + 0.03 * r), 0, 1)
        out += a * sine_sweep(dur, f, rng.uniform(0, 6.28)) * np.exp(-t / d) * sw
    strike = lp(noise(dur, rng), 1500) * env_ad(dur, 0.001, 0.02)
    return norm(out) + strike * 0.3


def chain_rattle(dur, rng, count, t0, t1, gain=1.0):
    out = np.zeros(n_samples(dur))
    for _ in range(count):
        st = rng.uniform(t0, t1)
        f = rng.uniform(2500, 5500)
        link = partials(0.06, f, [1.0, 1.41, 2.23], [1, 0.6, 0.3], [0.02, 0.015, 0.01], rng, attack=0.0003)
        link += hp(noise(0.06, rng), 3000) * env_ad(0.06, 0.0002, 0.002) * 0.5
        place(out, link, st, gain * rng.uniform(0.3, 1.0))
    return out


def boom(dur, f_hi, f_lo, decay, f_end=None):
    f_end = f_end or f_lo * 0.85
    return sine_sweep(dur, contour(dur, [(0, f_hi), (0.12, f_lo), (1, f_end)])) * env_ad(dur, 0.002, decay)


def trim(x, head_db=-50.0, tail_db=-60.0, keep_head=0.002, keep_tail=0.01, min_dur=0.04):
    p = np.max(np.abs(x))
    if p == 0:
        return x
    a = np.abs(x)
    idx_h = np.nonzero(a > p * 10 ** (head_db / 20))[0]
    idx_t = np.nonzero(a > p * 10 ** (tail_db / 20))[0]
    if not len(idx_h):
        return x
    start = max(0, idx_h[0] - n_samples(keep_head))
    end = min(len(x), idx_t[-1] + n_samples(keep_tail))
    end = max(end, min(len(x), start + n_samples(min_dur)))
    return x[start:end]


def finish(x, fade_in=0.002, fade_out=0.02, max_dur=None, head_db=-50.0, tail_db=-54.0):
    x = np.asarray(x, dtype=float)
    x = sosfiltfilt(butter(2, 25.0, btype="high", fs=SR, output="sos"), x)
    x = trim(x, head_db, tail_db)
    if max_dur is not None:
        x = x[: n_samples(max_dur)]
    x = x - np.mean(x)
    n_in = max(1, min(n_samples(fade_in), len(x) // 4))
    n_out = max(1, min(n_samples(fade_out), len(x) // 2))
    x[:n_in] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n_in))
    x[-n_out:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, n_out))
    w = np.hanning(len(x))
    x -= w * (np.mean(x) / np.mean(w))
    peak = np.max(np.abs(x))
    if peak > 0:
        x *= (10 ** (PEAK_DB / 20)) / peak
    return x


def finish_loop(x):
    x = np.asarray(x, dtype=float)
    x = x - np.mean(x)
    peak = np.max(np.abs(x))
    if peak > 0:
        x *= (10 ** (PEAK_DB / 20)) / peak
    return x


def periodic_render(period, build, reps=3):
    total = period * reps
    x = build(total, reps)
    n = n_samples(period)
    return x[-n:]
