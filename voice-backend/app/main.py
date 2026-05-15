import asyncio
import base64
import json
import logging
from contextlib import suppress

from fastapi import FastAPI, WebSocket, WebSocketDisconnect

from app.core.config import get_settings
from app.services.audio_buffer import PcmAudioBuffer
from app.services.ollama_client import OllamaClient
from app.services.transcriber import FasterWhisperTranscriber

settings = get_settings()
app = FastAPI(title="E-Situation Realtime Voice Assistant")
transcriber = FasterWhisperTranscriber(settings)
ollama_client = OllamaClient(settings)
logger = logging.getLogger(__name__)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.websocket("/ws")
async def voice_websocket(websocket: WebSocket) -> None:
    await websocket.accept()
    session = VoiceSession(websocket)
    await session.run()


class VoiceSession:
    def __init__(self, websocket: WebSocket):
        self.websocket = websocket
        self.buffer = PcmAudioBuffer(sample_rate=settings.sample_rate, channels=settings.channels)
        self.active = False
        self.mode = "dictation"
        self.language = "fr"
        self.last_interim = ""
        self._worker: asyncio.Task[None] | None = None

    async def run(self) -> None:
        self._worker = asyncio.create_task(self._interim_transcription_loop())
        try:
            while True:
                message = await self.websocket.receive()
                if message.get("type") == "websocket.disconnect":
                    return

                if message.get("bytes"):
                    self.buffer.append(message["bytes"])
                    continue

                if message.get("text"):
                    await self._handle_text_message(message["text"])
        except WebSocketDisconnect:
            return
        finally:
            if self._worker:
                self._worker.cancel()
                with suppress(asyncio.CancelledError):
                    await self._worker

    async def _handle_text_message(self, raw: str) -> None:
        try:
            payload = json.loads(raw)
        except json.JSONDecodeError:
            await self._send_error("Message JSON invalide.")
            return

        message_type = payload.get("type")

        if message_type == "start":
            self.mode = str(payload.get("mode") or "dictation")
            self.language = str(payload.get("language") or "fr")
            self.buffer.clear()
            self.last_interim = ""
            self.active = True
            await self._send_state("listening", "Ecoute en cours...")
            return

        if message_type == "audio":
            encoded = payload.get("audioBase64")
            if isinstance(encoded, str):
                try:
                    self.buffer.append(base64.b64decode(encoded))
                except ValueError:
                    await self._send_error("Chunk audio invalide.")
            return

        if message_type == "stop":
            self.active = False
            await self._finalize_utterance()
            return

        if message_type == "ping":
            await self.websocket.send_json({"type": "pong"})

    async def _interim_transcription_loop(self) -> None:
        interval = settings.transcribe_interval_ms / 1000
        while True:
            await asyncio.sleep(interval)
            if not self.active or self.buffer.duration_ms < settings.min_transcribe_ms:
                continue

            pcm = self.buffer.snapshot(max_seconds=settings.max_window_seconds)
            try:
                text = await transcriber.transcribe_pcm(pcm, language=self.language)
            except Exception:
                logger.exception("Interim transcription failed")
                self.active = False
                self.buffer.clear()
                await self._send_error(
                    "Transcription indisponible sur le serveur. Verifiez le modele Whisper configure et les ressources Render."
                )
                continue

            if text and text != self.last_interim:
                self.last_interim = text
                await self.websocket.send_json({
                    "type": "transcript",
                    "text": text,
                    "isFinal": False,
                })

    async def _finalize_utterance(self) -> None:
        if self.buffer.duration_ms < 200:
            await self._send_state("idle", "Aucun son recu.")
            return

        await self._send_state("processing", "Transcription en cours...")
        try:
            text = await transcriber.transcribe_pcm(self.buffer.snapshot(), language=self.language)
        except Exception:
            logger.exception("Final transcription failed")
            self.buffer.clear()
            await self._send_error(
                "Transcription indisponible sur le serveur. Essayez WHISPER_MODEL=tiny sur Render puis redeployez."
            )
            return

        self.buffer.clear()

        if not text:
            await self._send_state("idle", "Aucune parole detectee.")
            return

        await self.websocket.send_json({
            "type": "transcript",
            "text": text,
            "isFinal": True,
        })

        if self.mode == "conversation":
            await self._send_state("processing", "Ollama prepare la reponse...")
            try:
                answer = await ollama_client.generate(text)
            except Exception as exc:
                await self._send_error(f"Ollama indisponible: {exc}")
                return

            if answer:
                await self.websocket.send_json({"type": "assistant", "text": answer})

        await self._send_state("idle", "Pret.")

    async def _send_state(self, state: str, message: str) -> None:
        await self.websocket.send_json({
            "type": "state",
            "state": state,
            "message": message,
        })

    async def _send_error(self, message: str) -> None:
        await self.websocket.send_json({"type": "error", "message": message})
