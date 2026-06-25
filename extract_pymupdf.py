import fitz # pymupdf

pdf_path = r'C:\Users\0061\Downloads\859721413-1000-Soal-SKD-CPNS-2025-dan-Pembahasan.pdf'

doc = fitz.open(pdf_path)

# Extract first 5 pages text
text_dump = ""
for i in range(min(5, len(doc))):
    page = doc[i]
    # blocks give positional info which is great for 2 columns
    blocks = page.get_text("blocks")
    
    # Sort blocks by y0 (vertical position), then x0 (horizontal)
    # A block is: (x0, y0, x1, y1, "lines in block", block_no, block_type)
    blocks.sort(key=lambda b: (b[1], b[0]))
    
    text_dump += f"\n=== PAGE {i+1} ===\n"
    for b in blocks:
        if b[6] == 0: # text block
            text_dump += b[4] + "\n"

with open(r'C:\Users\0061\.gemini\antigravity-ide\scratch\skd-tryout\pdf_pymupdf.txt', 'w', encoding='utf-8') as f:
    f.write(text_dump)

print("Saved PyMuPDF dump.")
