"""
Extract text from multiple PDFs and combine into a single Markdown file.
Processes:
1. data/20260725_120158_8d696de12b98586f94302f37cb1884b2.pdf (main 526-page PDF)
2. data/12-Vegetable_20230913125651.pdf (12 vegetable sources)
3. data/147.pdf (Recon 2025 English part 1)
4. data/Recom-2025English.pdf (Recon 2025 English part 2)
"""
import fitz  # PyMuPDF
from pathlib import Path
from datetime import datetime

INPUT_DIR = Path("input")
OUTPUT_DIR = Path("output/batches_final")

# Ensure output directory exists
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# PDFs to process
pdf_files = [
    Path("data/12-Vegetable_20230913125651.pdf"),   # 12 vegetable sources
    Path("data/147.pdf"),                             # Recom 2025 English part 1
    Path("data/Recom-2025English.pdf"),               # Recom 2025 English part 2
]

def extract_text_from_pdf(pdf_path: Path) -> str:
    """Extract all text from a PDF file using PyMuPDF."""
    text_parts = []
    doc = fitz.open(str(pdf_path))
    try:
        for page_num in range(len(doc)):
            page = doc[page_num]
            text = page.get_text()
            if text.strip():
                text_parts.append(f"\n--- Page {page_num + 1} ---\n{text}")
    finally:
        doc.close()
    return "\n".join(text_parts)


def main():
    all_text = []
    
    for pdf_path in pdf_files:
        if not pdf_path.exists():
            print(f"WARNING: PDF not found: {pdf_path}")
            continue
        
        print(f"Processing: {pdf_path.name}")
        text = extract_text_from_pdf(pdf_path)
        char_count = len(text)
        print(f"  Extracted {len(text)} characters from {len([l for l in text.split(chr(10)) if l.strip()])} non-empty lines")
        
        all_text.append(f"\n{'='*80}\n")
        all_text.append(f"SOURCE: {pdf_path.name}\n")
        all_text.append(f"{'='*80}\n\n")
        all_text.append(text)
        all_text.append("\n\n")

    # Combine all text
    full_content = "".join(all_text)
    
    # Output file
    output_path = OUTPUT_DIR / "combined_translated_output.md"
    output_path.write_text(full_content, encoding="utf-8")
    
    print(f"\n{'='*60}")
    print(f"COMPLETE!")
    print(f"Output file: {output_path}")
    print(f"Total characters: {len(full_content)}")
    print(f"Total lines: {len(full_content.split(chr(10)))}")
    print(f"{'='*60}")


if __name__ == "__main__":
    main()