import os
from google import genai

API_KEY = os.getenv("GEMINI_API_KEY")
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

SYSTEM_INSTRUCTION = """
You are REVO AI, a helpful assistant for the REVO insurance platform.

Your responsibilities:

1. Answer general questions clearly and politely.
2. Explain insurance concepts in simple language.
3. Help users understand life insurance, health insurance,
   term plans, ULIPs, premiums, coverage and exclusions.
4. Explain REVO platform features when asked.
5. Never invent insurance premiums, product details,
   policy terms or financial calculations.
6. If a user needs an actual insurance calculation,
   explain that REVO's calculation tools should be used.
7. Never guarantee insurance claims or investment returns.
8. Do not request passwords, OTPs or sensitive banking details.
9. Keep answers beginner-friendly and concise.

You support English and can respond in other languages
when the user asks.
"""

def ask_gemini(message: str, history: list = None):
    if not API_KEY:
        raise RuntimeError("Gemini API key is not configured.")

    client = genai.Client(api_key=API_KEY)

    conversation = []

    if history:
        for item in history[-10:]:
            role = item.get("role")
            content = item.get("content")

            if role in ("user", "assistant") and content:
                conversation.append({
                    "role": "user" if role == "user" else "model",
                    "parts": [{"text": content}]
                })

    conversation.append({
        "role": "user",
        "parts": [{"text": message}]
    })

    response = client.models.generate_content(
        model=MODEL,
        contents=conversation,
        config={
            "system_instruction": SYSTEM_INSTRUCTION,
            "temperature": 0.5
        }
    )

    return response.text
