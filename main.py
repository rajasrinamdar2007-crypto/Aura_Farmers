
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from paddleocr import PaddleOCR
import tempfile
import os

app = FastAPI()

# Allow frontend to communicate with backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialise OCR model once
ocr = PaddleOCR(
    lang="mr",
    ocr_version="PP-OCRv5",
    enable_mkldnn=False
)

@app.get("/")
def home():
    return {"message": "OCR server running"}

@app.post("/ocr")
async def extract_text(file: UploadFile = File(...)):

    # Save uploaded image temporarily
    suffix = os.path.splitext(file.filename)[1]

    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp:
        temp.write(await file.read())
        image_path = temp.name

    try:
        # Run OCR
        results = ocr.predict(image_path)

        # Extract all recognized text
        all_text = []

        for page in results:
            data = page.json
            all_text.extend(data["res"]["rec_texts"])

        return {"text": "\n".join(all_text)}

    finally:
        os.remove(image_path)
