# E-Situation Voice Backend

FastAPI WebSocket service for realtime PCM voice streaming.

## Install

```powershell
cd C:\E-Situation\voice-backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

## Ollama

```powershell
ollama pull phi3:mini
ollama serve
```

You can also use:

```powershell
ollama pull mistral:7b-instruct-q4
```

Then set `OLLAMA_MODEL=mistral:7b-instruct-q4` in `.env`.

## Run

```powershell
cd C:\E-Situation\voice-backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The React Native app connects to `ws://localhost:8000/ws` on web/iOS simulator and
`ws://10.0.2.2:8000/ws` on Android emulator by default.

For a real Android phone, set:

```powershell
$env:EXPO_PUBLIC_VOICE_WS_URL="ws://YOUR_PC_LOCAL_IP:8000/ws"
```

Use `wss://` in production and turn Android cleartext traffic back off.

## Render notes

For Render or other small CPU instances, prefer:

```text
WHISPER_MODEL=tiny
WHISPER_DEVICE=cpu
WHISPER_COMPUTE_TYPE=int8
```

The `base` model can be too heavy for small instances and may cause the WebSocket to close
during transcription if the process runs out of resources.

If you deploy only dictation, the `/ws` transcription flow can work without a public Ollama server.
For conversation mode, `OLLAMA_URL` must point to a reachable public service and not `localhost`.
