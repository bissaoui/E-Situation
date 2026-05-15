# E-Situation

## Voice input for Beneficiaire

The `Beneficiaire` filter supports typing and voice dictation.

On web, the `Parler` button uses the browser speech recognition API when available.
On Android/iOS, it streams PCM audio chunks to the FastAPI voice backend over WebSocket.

Important: on a phone browser, voice dictation usually works only on `https://...` or `http://localhost`.
If you open the web app with `http://172.16.x.x:8081`, many mobile browsers reject microphone access with `not-allowed`.
For a physical phone, prefer the native dev build instead of mobile web when testing voice input.

## Frontend setup

```powershell
cd C:\E-Situation
npm install
```

For Android emulator, the default voice backend URL is:

```text
ws://10.0.2.2:8000/ws
```

For a physical phone on the same Wi-Fi, use your PC IP:

```powershell
$env:EXPO_PUBLIC_VOICE_WS_URL="ws://YOUR_PC_LOCAL_IP:8000/ws"
npm run android
```

`react-native-live-audio-stream` and `react-native-tts` are native modules, so use a dev build (`npm run android`) instead of Expo Go.

## Voice backend setup

```powershell
cd C:\E-Situation\voice-backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
ollama pull phi3:mini
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Ollama must be running locally:

```powershell
ollama serve
```
