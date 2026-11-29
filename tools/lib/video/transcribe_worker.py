"""EP-27.04 transcription worker: faster-whisper with word timestamps, one JSON object per line on stdout.

Usage: python transcribe_worker.py --audio FILE --model NAME --language CODE [--no-vad] [--window-seconds N]
       [--allow-download] [--resume-from SECONDS]

Offline by default: only a model already on this machine is loaded. `--allow-download` lets faster-whisper fetch it
from Hugging Face. The audio is never sent anywhere.

The audio must be a 16 kHz mono 16-bit WAV (what video-transcribe.service.js extracts). faster-whisper decodes a whole
file into memory (measured: 545 MB peak for 10 min, 2.1 GB for 51 min with `tiny`), so this worker reads the WAV in
windows (10 min by default) and hands it one array at a time. Each window ends at the quietest point of its last 30 s,
so a word is not split between two windows.

Protocol (also what a custom HARNESS_WHISPER_CMD must print):
  {"type": "info", "duration": <seconds>, "language": "<code>"}
  {"type": "segment", "start": <s>, "end": <s>, "words": [{"text": "...", "start": <s>, "end": <s>}]}   (one per segment)
  {"type": "window", "end": <seconds>}   (after the last segment of each window: everything before it is final)
  {"type": "done"}
  {"type": "error", "message": "..."}   (then exit code 1)
Library warnings go to stderr. Segments are printed as soon as they are decoded, so progress is visible.
"""
import argparse
import array
import json
import os
import sys
import wave

os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")

RATE = 16000
WINDOW_SECONDS = 600
SEARCH_SECONDS = 30
FRAME_SECONDS = 0.1


def emit(obj):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def read_samples(wav, start, count):
    """16-bit samples of a mono WAV, as an array of integers."""
    wav.setpos(start)
    samples = array.array("h")
    samples.frombytes(wav.readframes(count))
    if sys.byteorder == "big":
        samples.byteswap()
    return samples


def quietest_point(samples, frame):
    """Middle of the quietest `frame`-sized slice; the latest one wins a tie, to keep windows long."""
    best_at, best = 0, None
    for at in range(0, len(samples) - frame + 1, frame):
        energy = sum(map(abs, samples[at:at + frame]))
        if best is None or energy <= best:
            best_at, best = at, energy
    return best_at + frame // 2


def plan_windows(wav, window_seconds=WINDOW_SECONDS, search_seconds=SEARCH_SECONDS):
    """Yields (first_sample, sample_count): contiguous windows that cover the file, none longer than the window."""
    rate = wav.getframerate()
    total = wav.getnframes()
    window = max(1, int(window_seconds * rate))
    search = min(int(search_seconds * rate), window // 2)
    frame = max(1, int(FRAME_SECONDS * rate))
    start = 0
    while start < total:
        if total - start <= window:
            yield start, total - start
            return
        end = start + window
        if search >= frame:
            end = end - search + quietest_point(read_samples(wav, end - search, search), frame)
        yield start, end - start
        start = end


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--audio", required=True)
    parser.add_argument("--model", required=True)
    parser.add_argument("--language", required=True)
    parser.add_argument("--no-vad", action="store_true")
    parser.add_argument("--window-seconds", type=int, default=WINDOW_SECONDS)
    parser.add_argument("--allow-download", action="store_true")
    parser.add_argument("--resume-from", type=float, default=0.0)  # skip windows that end at or before this second
    args = parser.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if not args.allow_download:
        os.environ["HF_HUB_OFFLINE"] = "1"  # must be set before huggingface_hub is imported
    try:
        import numpy as np
        from faster_whisper import WhisperModel

        with wave.open(args.audio, "rb") as wav:
            if (wav.getframerate(), wav.getnchannels(), wav.getsampwidth()) != (RATE, 1, 2):
                raise ValueError("the audio must be a 16 kHz mono 16-bit WAV")
            try:
                model = WhisperModel(args.model, device="cpu", compute_type="int8", local_files_only=not args.allow_download)
            except Exception as err:
                if args.allow_download:
                    raise
                raise RuntimeError("model '%s' is not on this machine; run again allowing the download (%s)" % (args.model, type(err).__name__))
            emit({"type": "info", "duration": wav.getnframes() / RATE, "language": args.language})
            for start, count in plan_windows(wav, max(30, args.window_seconds)):
                audio = np.frombuffer(read_samples(wav, start, count), dtype=np.int16).astype(np.float32) / 32768.0
                offset = start / RATE
                if (start + count) / RATE <= args.resume_from + 0.001:  # finished in an earlier run
                    continue
                if not audio.any():  # digital silence: nothing to recognise
                    emit({"type": "window", "end": (start + count) / RATE})
                    continue
                segments, _ = model.transcribe(
                    audio, language=args.language, word_timestamps=True, vad_filter=not args.no_vad
                )
                for segment in segments:
                    words = [
                        {"text": w.word, "start": offset + float(w.start), "end": offset + float(w.end)}
                        for w in (segment.words or [])
                    ]
                    emit({"type": "segment", "start": offset + float(segment.start), "end": offset + float(segment.end), "words": words})
                emit({"type": "window", "end": (start + count) / RATE})
        emit({"type": "done"})
    except Exception as err:  # the Node side shows this message to the user
        emit({"type": "error", "message": "%s: %s" % (type(err).__name__, err)})
        sys.exit(1)


if __name__ == "__main__":
    main()
