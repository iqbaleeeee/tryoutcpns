// ============================================
// PDF Parser Module - Extract text from PDF
// Uses PDF.js loaded via CDN
// Handles two-column layouts
// ============================================

const PdfParser = (() => {

  let _onProgress = null;

  function setProgressCallback(cb) {
    _onProgress = cb;
  }

  /**
   * Extract all text from a PDF file with column detection
   * @param {File} file - The PDF file
   * @returns {Promise<string>} - Full text content
   */
  async function extractText(file) {
    if (!window.pdfjsLib) {
      throw new Error('PDF.js belum dimuat. Silakan refresh halaman.');
    }

    const arrayBuffer = await file.arrayBuffer();
    
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    
    loadingTask.onProgress = (progress) => {
      if (_onProgress && progress.total > 0) {
        _onProgress({
          phase: 'loading',
          progress: Math.round((progress.loaded / progress.total) * 50)
        });
      }
    };

    const pdf = await loadingTask.promise;
    const totalPages = pdf.numPages;
    let fullText = '';

    for (let i = 1; i <= totalPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const viewport = page.getViewport({ scale: 1.0 });
      
      // Use column-aware extraction
      const pageText = extractWithColumns(textContent, viewport);
      fullText += pageText + '\n\n--- PAGE BREAK ---\n\n';

      if (_onProgress) {
        _onProgress({
          phase: 'extracting',
          progress: 50 + Math.round((i / totalPages) * 50),
          currentPage: i,
          totalPages
        });
      }
    }

    return fullText.trim();
  }

  /**
   * Extract text with column detection
   * Groups text items by columns and reads each column top-to-bottom
   */
  function extractWithColumns(textContent, viewport) {
    const items = textContent.items.filter(item => item.str.trim().length > 0);
    
    if (items.length === 0) return '';

    // Get page width
    const pageWidth = viewport.width;
    const pageMidX = pageWidth / 2;

    // Classify items into left and right columns
    const leftItems = [];
    const rightItems = [];
    const fullWidthItems = [];

    for (const item of items) {
      const x = item.transform[4];
      const y = item.transform[5];
      const width = item.width || 0;
      
      // If item spans more than 60% of page width, it's full-width (header/footer)
      if (width > pageWidth * 0.6) {
        fullWidthItems.push({ ...item, x, y });
      } else if (x + width / 2 < pageMidX) {
        leftItems.push({ ...item, x, y });
      } else {
        rightItems.push({ ...item, x, y });
      }
    }

    // Determine if this is actually a two-column layout
    const isTwoColumn = leftItems.length > 5 && rightItems.length > 5;

    if (!isTwoColumn) {
      // Single column: sort by y (top to bottom), then x (left to right)
      // Note: PDF y-axis is bottom-up, so higher y = higher on page
      const allItems = [...items].map(item => ({
        ...item,
        x: item.transform[4],
        y: item.transform[5]
      }));
      return buildTextFromItems(allItems);
    }

    // Two-column layout: process left column first, then right column
    const leftText = buildTextFromItems(leftItems);
    const rightText = buildTextFromItems(rightItems);
    
    // Full-width items (headers, footers)
    const fullText = buildTextFromItems(fullWidthItems);

    // Combine: full-width items first (usually headers), then left, then right
    let result = '';
    if (fullText.trim()) result += fullText.trim() + '\n\n';
    if (leftText.trim()) result += leftText.trim() + '\n';
    if (rightText.trim()) result += '\n' + rightText.trim();
    
    return result;
  }

  /**
   * Build text from items sorted by position
   */
  function buildTextFromItems(items) {
    if (items.length === 0) return '';

    // Sort by y descending (top of page first), then x ascending (left to right)
    items.sort((a, b) => {
      const yDiff = b.y - a.y;
      if (Math.abs(yDiff) > 3) return yDiff; // Different line
      return a.x - b.x; // Same line, sort left to right
    });

    let text = '';
    let lastY = null;

    for (const item of items) {
      if (lastY !== null && Math.abs(item.y - lastY) > 3) {
        text += '\n';
      } else if (text.length > 0 && !text.endsWith(' ') && !text.endsWith('\n')) {
        text += ' ';
      }
      text += item.str;
      lastY = item.y;
    }

    return text;
  }

  /**
   * Validate that the file is a PDF
   */
  function validateFile(file) {
    if (!file) return { valid: false, error: 'Tidak ada file yang dipilih.' };
    if (file.type !== 'application/pdf') {
      return { valid: false, error: 'File harus berformat PDF.' };
    }
    if (file.size > 50 * 1024 * 1024) {
      return { valid: false, error: 'Ukuran file maksimal 50MB.' };
    }
    return { valid: true };
  }

  return {
    extractText,
    validateFile,
    setProgressCallback
  };
})();
