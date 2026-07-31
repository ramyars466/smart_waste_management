import requests
GEMINI_API_KEY = "AIzaSyCWgzMzfsnMyPVisN0_LCyoimgoHzedFxU"

url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={GEMINI_API_KEY}"
payload = {
    "contents": [{"parts": [{"text": "What is municipal solid waste? Please explain in 3 sentences."}]}],
    "generationConfig": {
        "maxOutputTokens": 150
    }
}
r = requests.post(url, json=payload, timeout=7.0)
print(f"Status Code: {r.status_code}")
print(f"Text: {r.text}")
