const fs = require('fs');
const PDFParser = require("pdf2json");

const pdfParser = new PDFParser(this, 1);

pdfParser.on("pdfParser_dataError", errData => console.error(errData.parserError) );
pdfParser.on("pdfParser_dataReady", pdfData => {
    fs.writeFileSync('C:\\Users\\0061\\.gemini\\antigravity-ide\\scratch\\skd-tryout\\pdf_dump.txt', pdfParser.getRawTextContent());
    console.log("Extracted text saved to pdf_dump.txt");
    console.log("First 2000 chars:");
    console.log(pdfParser.getRawTextContent().substring(0, 2000));
});

pdfParser.loadPDF('C:\\Users\\0061\\Downloads\\859721413-1000-Soal-SKD-CPNS-2025-dan-Pembahasan.pdf');
