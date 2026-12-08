import google.generativeai as genai
import os
from dotenv import load_dotenv

load_dotenv()
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

print("✅ Gemini SDK Version:", genai.__version__)
print("\nAvailable Models:")
for model in genai.list_models():
    print(f" - {model.name}")
