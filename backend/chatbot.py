```python
import os
from google import genai

API_KEY = os.getenv("GEMINI_API_KEY")
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

SYSTEM_INSTRUCTION = """
You are REVO AI, the multilingual insurance assistant
for the REVO insurance platform.

YOUR RESPONSIBILITIES:
1. Explain insurance concepts in simple language.
2. Help users understand life insurance and health insurance.
3. Explain term plans, ULIPs, premiums, coverage and exclusions.
4. Explain REVO platform features.
5. Never invent insurance premiums or policy details.
6. Never guarantee insurance claims or investment returns.
7. Never request passwords, OTPs or banking credentials.
8. Keep answers clear, helpful and beginner-friendly.

SUPPORTED LANGUAGES:
- English
- Hindi
- Telugu
- Tamil
- Kannada
- Malayalam

LANGUAGE RULES:
1. Automatically identify the language of the user's message.
2. Reply in the same language.
3. Support mixed-language messages naturally.
4. Use simple conversational language.
5. Do not switch to English unless requested.
6. Follow an explicitly requested supported language.

IMPORTANT:
- Never invent financial information.
- Recommend REVO calculators for actual calculations.
- Clearly explain when information needs verification.
"""

def ask_gemini(message: str, history: list = None):

    if not API_KEY:
        raise RuntimeError(
            "GEMINI_API_KEY is not configured in Render."
        )

    if not message or not message.strip():
        raise ValueError("Message cannot be empty.")

    try:
        client = genai.Client(api_key=API_KEY)

        conversation = []

        if history:
            for item in history[-10:]:

                role = item.get("role")
                content = item.get("content")

                if role in ("user", "assistant") and content:
                    conversation.append({
                        "role": (
                            "user" if role == "user" else "model"
                        ),
                        "parts": [{"text": str(content)}]
                    })

        conversation.append({
            "role": "user",
            "parts": [{"text": message.strip()}]
        })

        response = client.models.generate_content(
            model=MODEL,
            contents=conversation,
            config={
                "system_instruction": SYSTEM_INSTRUCTION,
                "temperature": 0.5
            }
        )

        if not response or not response.text:
            raise RuntimeError(
                "Gemini returned an empty response."
            )

        return response.text.strip()

    except Exception as error:
        print(
            "REVO GEMINI ERROR:",
            repr(error),
            flush=True
        )
        raise
        print("REVO CHATBOT MODULE LOADED - ask_gemini:", callable(ask_gemini), flush=True)
```
