import asyncio

from app.core.config import Settings


class FasterWhisperTranscriber:
    def __init__(self, settings: Settings):
        self.settings = settings
        self._model = None

    async def transcribe_pcm(self, pcm_bytes: bytes, language: str = "fr") -> str:
        if not pcm_bytes:
            return ""

        return await asyncio.to_thread(self._transcribe_sync, pcm_bytes, language)

    def _load_model(self):
        if self._model is None:
            from faster_whisper import WhisperModel

            self._model = WhisperModel(
                self.settings.whisper_model,
                device=self.settings.whisper_device,
                compute_type=self.settings.whisper_compute_type,
            )
        return self._model

    def _transcribe_sync(self, pcm_bytes: bytes, language: str) -> str:
        import numpy as np

        if len(pcm_bytes) < self.settings.sample_rate:
            return ""

        audio = np.frombuffer(pcm_bytes, dtype=np.int16).astype(np.float32) / 32768.0
        if audio.size == 0:
            return ""

        model = self._load_model()
        segments, _ = model.transcribe(
            audio,
            language=language,
            vad_filter=True,
            beam_size=1,
            best_of=1,
            temperature=0.0,
            condition_on_previous_text=False,
            without_timestamps=True,
        )

        return " ".join(segment.text.strip() for segment in segments).strip()
