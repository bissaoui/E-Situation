import httpx

from app.core.config import Settings


class OllamaClient:
    def __init__(self, settings: Settings):
        self.settings = settings

    async def generate(self, user_text: str) -> str:
        prompt = (
            "Tu es un assistant vocal concis pour une application administrative. "
            "Reponds en francais, clairement, en une ou deux phrases si possible.\n\n"
            f"Utilisateur: {user_text}\nAssistant:"
        )

        async with httpx.AsyncClient(timeout=45.0) as client:
            response = await client.post(
                f"{self.settings.ollama_url.rstrip('/')}/api/generate",
                json={
                    "model": self.settings.ollama_model,
                    "prompt": prompt,
                    "stream": False,
                    "options": {
                        "temperature": 0.2,
                        "num_predict": 180,
                    },
                },
            )
            response.raise_for_status()
            data = response.json()
            return str(data.get("response", "")).strip()
