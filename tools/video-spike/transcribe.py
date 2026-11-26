"""EP-27.00 spike: faster-whisper word timestamps, time and accuracy by model.
Usage: python transcribe.py <audio.wav> <reference.txt> <model> [model ...]
Prints one JSON line per model. Throwaway measurement script, not product code."""
import json, re, sys, time, unicodedata, ctypes
from ctypes import wintypes
from faster_whisper import WhisperModel


def peak_mb():
    class C(ctypes.Structure):
        _fields_ = [("cb", wintypes.DWORD), ("PageFaultCount", wintypes.DWORD), ("PeakWorkingSetSize", ctypes.c_size_t)] + [
            (n, ctypes.c_size_t) for n in ("WorkingSetSize", "QuotaPeakPagedPoolUsage", "QuotaPagedPoolUsage", "QuotaPeakNonPagedPoolUsage", "QuotaNonPagedPoolUsage", "PagefileUsage", "PeakPagefileUsage")]
    c = C(); c.cb = ctypes.sizeof(C)
    k = ctypes.WinDLL("kernel32", use_last_error=True); p = ctypes.WinDLL("psapi", use_last_error=True)
    k.GetCurrentProcess.restype = wintypes.HANDLE
    p.GetProcessMemoryInfo.argtypes = [wintypes.HANDLE, ctypes.c_void_p, wintypes.DWORD]
    p.GetProcessMemoryInfo(k.GetCurrentProcess(), ctypes.byref(c), c.cb)
    return round(c.PeakWorkingSetSize / 1048576)


def norm(t):
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(ch for ch in t if unicodedata.category(ch) != "Mn")
    return re.findall(r"[a-z0-9]+", t)


def wer(ref, hyp):
    d = list(range(len(hyp) + 1))
    for i, r in enumerate(ref, 1):
        prev, d[0] = d[0], i
        for j, h in enumerate(hyp, 1):
            cur = min(d[j] + 1, d[j - 1] + 1, prev + (r != h))
            prev, d[j] = d[j], cur
    return d[-1] / max(1, len(ref))


audio, ref_file, *models = sys.argv[1:]
ref = norm(open(ref_file, encoding="utf-8").read())
for name in models:
    t0 = time.time()
    model = WhisperModel(name, device="cpu", compute_type="int8")
    t1 = time.time()
    segs, info = model.transcribe(audio, language="pt", word_timestamps=True)
    words = [{"text": w.word.strip(), "start": round(w.start, 2), "end": round(w.end, 2)} for s in segs for w in s.words]
    t2 = time.time()
    hyp = norm(" ".join(w["text"] for w in words))
    print(json.dumps({"model": name, "load_s": round(t1 - t0, 1), "transcribe_s": round(t2 - t1, 1), "audio_s": round(info.duration, 1),
                      "words": len(words), "wer": round(wer(ref, hyp), 3), "peak_mb": peak_mb(), "first": words[:3]}, ensure_ascii=False), flush=True)
    json.dump(words, open(f"{audio}.{name}.words.json", "w", encoding="utf-8"), ensure_ascii=False)
