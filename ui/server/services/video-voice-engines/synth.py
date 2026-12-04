"""Local TTS runner for the voice adapter (EP-30.19). Text comes from HARNESS_TTS_TEXT, never from argv.
Usage: python synth.py <piper|kokoro> <voice> <out.wav>. Models live in HARNESS_VOICE_DIR."""
import os
import sys
import time
import wave

ROOT = os.environ.get("HARNESS_VOICE_DIR") or os.path.join(os.environ.get("LOCALAPPDATA", ""), "harness-tools", "voices")


def piper(voice, out, text):
    from piper import PiperVoice
    model = os.path.join(ROOT, "piper", f"pt_BR-{voice}.onnx")
    v = PiperVoice.load(model)
    with wave.open(out, "wb") as w:
        v.synthesize_wav(text, w)


def kokoro(voice, out, text):
    import soundfile as sf
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.join(ROOT, "kokoro", "kokoro-v1.0.int8.onnx"), os.path.join(ROOT, "kokoro", "voices-v1.0.bin"))
    samples, rate = k.create(text, voice=voice, speed=1.0, lang="pt-br")
    sf.write(out, samples, rate, subtype="PCM_16")


def main():
    engine, voice, out = sys.argv[1], sys.argv[2], sys.argv[3]
    text = os.environ.get("HARNESS_TTS_TEXT", "")
    if not text.strip():
        sys.exit("empty text")
    t0 = time.time()
    {"piper": piper, "kokoro": kokoro}[engine](voice, out, text)
    print(f"{time.time() - t0:.3f}")


if __name__ == "__main__":
    main()
