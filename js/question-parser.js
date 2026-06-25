// ============================================
// Question Parser Module
// Parse extracted text into structured questions
// Handles format: numbered questions with A-E options
// and separate "PEMBAHASAN" section with "Jawaban X"
// ============================================

const QuestionParser = (() => {

  /**
   * Main parse function
   * @param {string} text - Raw extracted text from PDF
   * @returns {{ questions: Array, answerKey: Object|null }}
   */
  function parse(text) {
    // Normalize text
    let normalized = text
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/\t/g, ' ')
      .replace(/ {2,}/g, ' ');

    // Remove common watermarks/ads (line-by-line to avoid ReDoS)
    normalized = normalized.split('\n').filter(line => {
      const t = line.trim().toLowerCase();
      if (t.startsWith('klik') && t.includes('tryout')) return false;
      if (t.includes('tryout ribuan soal')) return false;
      if (t === '--- page break ---') return false;
      if (/^\d{2,}$/.test(t)) return false; // standalone page numbers
      return true;
    }).join('\n');

    // Split into SOAL and PEMBAHASAN sections
    const { soalSections, pembahasanSections } = splitSections(normalized);

    console.log('[Parser] Found soal sections:', soalSections.length);
    console.log('[Parser] Found pembahasan sections:', pembahasanSections.length);

    // Parse questions from soal sections
    let allQuestions = [];
    let globalQuestionNum = 0;

    for (const section of soalSections) {
      const questions = parseQuestions(section.text);
      
      // Apply category from section header
      questions.forEach(q => {
        if (!q.category && section.category) {
          q.category = section.category;
        }
        // Track global numbering
        if (!q._globalNum) {
          globalQuestionNum++;
          q._globalNum = globalQuestionNum;
        }
      });

      allQuestions = allQuestions.concat(questions);
    }

    console.log('[Parser] Parsed questions:', allQuestions.length);

    // Parse answer key from pembahasan sections
    const answerKey = {};
    for (const section of pembahasanSections) {
      const keys = parsePembahasan(section.text);
      Object.assign(answerKey, keys);
    }

    console.log('[Parser] Found answer keys:', Object.keys(answerKey).length);

    // Apply answer keys to questions
    allQuestions.forEach(q => {
      if (answerKey[q.id] && !q.correctAnswer) {
        q.correctAnswer = answerKey[q.id].answer;
        if (answerKey[q.id].explanation) {
          q.explanation = answerKey[q.id].explanation;
        }
      }
    });

    // If no questions found with structured parsing, try aggressive parsing
    if (allQuestions.length === 0) {
      console.log('[Parser] Trying aggressive parsing...');
      allQuestions = aggressiveParse(normalized);
      
      // Re-apply answer keys
      allQuestions.forEach(q => {
        if (answerKey[q.id]) {
          q.correctAnswer = answerKey[q.id].answer;
          if (answerKey[q.id].explanation) {
            q.explanation = answerKey[q.id].explanation;
          }
        }
      });
    }

    // Detect categories if not already set
    detectCategories(allQuestions);

    return { questions: allQuestions, answerKey };
  }

  /**
   * Split text into SOAL and PEMBAHASAN sections
   */
  function splitSections(text) {
    const soalSections = [];
    const pembahasanSections = [];

    // Detect category headers
    const categoryPatterns = [
      { regex: /TES\s+WAWASAN\s+KEBANGSAAN|TWK/gi, category: 'TWK' },
      { regex: /TES\s+INTELEGENSI\s+UMUM|TIU/gi, category: 'TIU' },
      { regex: /TES\s+KARAKTERISTIK\s+PRIBADI|TKP/gi, category: 'TKP' }
    ];

    // Split by PEMBAHASAN
    // Find where the PEMBAHASAN section begins. We look for "PEMBAHASAN" followed by some header text and then a question number or "Jawaban"
    const match = text.match(/\b(PEMBAHASAN\b[\s\S]*?(?=\s*(?:\d{1,3}\s*[.)]|Jawaban\b|\(\s*[A-Ea-e]\s*\))))/i);
    
    if (match) {
      const idx = text.indexOf(match[1]);
      const soalPart = text.substring(0, idx);
      const pembahasanPart = text.substring(idx);
      soalSections.push({ text: soalPart, category: null });
      pembahasanSections.push({ text: pembahasanPart, category: null });
    } else {
      // Fallback: check for inline "Jawaban X" pattern
      const jawabanMatches = text.match(/[Jj]awaban\s*[:.]?\s*[A-Ea-e]/g);
      
      if (jawabanMatches && jawabanMatches.length > 3) {
        soalSections.push({ text: text, category: null });
        pembahasanSections.push({ text: text, category: null });
      } else {
        soalSections.push({ text: text, category: null });
      }
    }

    // Try to detect categories within sections
    for (const section of soalSections) {
      for (const { regex, category } of categoryPatterns) {
        regex.lastIndex = 0;
        if (regex.test(section.text)) {
          section.category = category;
          break;
        }
      }
    }

    return { soalSections, pembahasanSections };
  }

  /**
   * Parse questions from a soal section
   */
  function parseQuestions(text) {
    const questions = [];
    
    // Force newlines before options (A. B. C. D. E.) that might be inline due to columns
    text = text.replace(/(\s+)([A-Ea-e]\s*[.)])/g, '\n$2');
    
    // Strategy 1: Split by question number pattern
    // Match: "1." or "1)" or "1 ." at start of line or after whitespace
    // Must be followed by text (not just another number)
    const lines = text.split('\n');
    let currentQuestion = null;
    let currentOption = null;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      // Skip common headers/footers
      if (isHeaderOrFooter(line)) continue;

      // Check if line starts a new question
      const questionMatch = line.match(/^(\d{1,3})\s*[.)]\s*(.*)/);
      if (questionMatch) {
        const num = parseInt(questionMatch[1]);
        
        // Validate: number should be sequential-ish (within 2 of expected)
        const expectedNum = currentQuestion ? currentQuestion.id + 1 : 1;
        const isSequential = Math.abs(num - expectedNum) <= 2 || !currentQuestion;
        
        // Also check it's not an option being misread (e.g., "1. " followed by option-like text)
        if (num >= 1 && num <= 999 && isSequential) {
          // Save previous question
          if (currentQuestion && currentQuestion.options.length >= 2) {
            finalizeQuestion(currentQuestion);
            questions.push(currentQuestion);
          }
          
          currentQuestion = {
            id: num,
            category: null,
            text: questionMatch[2] || '',
            options: [],
            correctAnswer: null,
            explanation: null,
            _rawLines: []
          };
          currentOption = null;
          continue;
        }
      }

      // Check if line is an option
      const optionMatch = line.match(/^([A-Ea-e])\s*[.)]\s*(.*)/);
      if (optionMatch && currentQuestion) {
        const label = optionMatch[1].toUpperCase();
        
        // Allow any A-E option as long as it's not already added
        if (!currentQuestion.options.find(o => o.label === label)) {
          currentOption = { label, text: optionMatch[2] || '' };
          currentQuestion.options.push(currentOption);
          continue;
        }
      }

      // Check for inline answer
      const answerMatch = line.match(/[Jj]awaban\s*[:.]?\s*([A-Ea-e])/);
      if (answerMatch && currentQuestion) {
        currentQuestion.correctAnswer = answerMatch[1].toUpperCase();
        continue;
      }

      // Otherwise, append to current option or question text
      if (currentOption) {
        currentOption.text += ' ' + line;
      } else if (currentQuestion) {
        currentQuestion.text += ' ' + line;
      }
    }

    // Save last question
    if (currentQuestion && currentQuestion.options.length >= 2) {
      finalizeQuestion(currentQuestion);
      questions.push(currentQuestion);
    }

    return questions;
  }

  /**
   * Clean up a parsed question
   */
  function finalizeQuestion(q) {
    q.text = q.text.trim().replace(/\s+/g, ' ');
    q.options.forEach(opt => {
      opt.text = opt.text.trim().replace(/\s+/g, ' ');
      // Remove trailing "Jawaban X" from option text
      opt.text = opt.text.replace(/\s*[Jj]awaban\s*[:.]?\s*[A-Ea-e]\s*$/, '').trim();
    });
    // Sort options A, B, C, D, E (in case they were added out of order due to columns)
    q.options.sort((a, b) => a.label.localeCompare(b.label));
    delete q._rawLines;
  }

  /**
   * Check if a line is a header, footer, or watermark
   */
  function isHeaderOrFooter(line) {
    const t = line.trim();
    if (!t) return true;
    if (t.length < 2) return true;
    const tl = t.toLowerCase();
    if (tl.startsWith('klik')) return true;
    if (tl.includes('tryout ribuan')) return true;
    if (tl.includes('cpns-p3k')) return true;
    if (/^halaman\s+\d+/i.test(t)) return true;
    if (/^\d+\s*\/\s*\d+$/.test(t)) return true;
    if (/^\d{2,}$/.test(t)) return true; // standalone page number
    if (/^page\s+\d+/i.test(t)) return true;
    if (t.startsWith('---')) return true;
    if (t.startsWith('www.')) return true;
    if (t.startsWith('http')) return true;
    if (t.startsWith('©')) return true;
    if (/^TES\s+(WAWASAN|INTELEGENSI|KARAKTERISTIK)/i.test(t)) return false; // Keep category headers but don't count as question text
    return false;
  }

  /**
   * Parse PEMBAHASAN section for answer keys
   * Format: "1. [explanation text] ... Jawaban C"
   */
  function parsePembahasan(text) {
    // Force newlines before numbers to handle merged text
    text = text.replace(/(\s+)(\d{1,3}\s*[.)])/g, '\n$2');
    
    const keys = {};
    const lines = text.split('\n');
    
    let currentNum = null;
    let currentExplanation = '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (isHeaderOrFooter(trimmed)) continue;

      // Check for new numbered item
      const numMatch = trimmed.match(/^(\d{1,3})\s*[.)]\s*(.*)/);
      if (numMatch) {
        // Save previous
        if (currentNum !== null) {
          saveAnswer(keys, currentNum, currentExplanation);
        }
        currentNum = parseInt(numMatch[1]);
        currentExplanation = numMatch[2] || '';
        continue;
      }

      // Check for standalone "Jawaban X" or "( A )"
      const jawabanMatch = trimmed.match(/^[Jj]awaban\s*[:.]?\s*([A-Ea-e])$/i) || trimmed.match(/^\(\s*([A-Ea-e])\s*\)$/i);
      if (jawabanMatch && currentNum !== null) {
        currentExplanation += ' ' + trimmed;
        saveAnswer(keys, currentNum, currentExplanation);
        currentNum = null;
        currentExplanation = '';
        continue;
      }

      // Append to current explanation
      if (currentNum !== null) {
        currentExplanation += ' ' + trimmed;
      } else {
        // Not in a numbered block - check for "Jawaban X" or "( A )" patterns
        const inlineJawaban = trimmed.match(/[Jj]awaban\s*[:.]?\s*([A-Ea-e])/i) || trimmed.match(/\(\s*([A-Ea-e])\s*\)/i);
        if (inlineJawaban) {
          // Might be a continuation - try to figure out the number
        }
      }
    }

    // Save last
    if (currentNum !== null) {
      saveAnswer(keys, currentNum, currentExplanation);
    }

    // Also try a simpler pattern: find all "Jawaban X" or "( A )" occurrences and number them
    if (Object.keys(keys).length === 0) {
      const allJawaban = text.match(/[Jj]awaban\s*[:.]?\s*[A-Ea-e]|\(\s*[A-Ea-e]\s*\)/gi);
      if (allJawaban) {
        allJawaban.forEach((match, idx) => {
          const answer = match.match(/[A-Ea-e]/i)[0].toUpperCase();
          keys[idx + 1] = { answer, explanation: null };
        });
      }
    }

    return keys;
  }

  /**
   * Extract answer from explanation text and save
   */
  function saveAnswer(keys, num, explanationText) {
    const jawabanMatch = explanationText.match(/[Jj]awaban\s*[:.]?\s*([A-Ea-e])/i) || explanationText.match(/\(\s*([A-Ea-e])\s*\)/i);
    if (jawabanMatch) {
      const answer = jawabanMatch[1].toUpperCase();
      // Clean explanation: remove the "Jawaban X" or "( A )" part
      let explanation = explanationText
        .replace(/[Jj]awaban\s*[:.]?\s*[A-Ea-e]/gi, '')
        .replace(/\(\s*[A-Ea-e]\s*\)/gi, '')
        .trim()
        .replace(/\s+/g, ' ');
      
      keys[num] = {
        answer,
        explanation: explanation || null
      };
    }
  }

  /**
   * Aggressive parsing - try multiple strategies
   * For PDFs where normal parsing fails
   */  function aggressiveParse(text) {
    const questions = [];
    
    // Force newlines before options that might be inline
    text = text.replace(/(\s+)([A-Ea-e]\s*[.)])/g, '\n$2');
    
    const lines = text.split('\n');
    
    let currentQ = null;
    let currentOpt = null;
    let lastQNum = 0;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (isHeaderOrFooter(trimmed)) continue;

      // Check for question number
      const qMatch = trimmed.match(/^(\d{1,3})\s*[.)]\s*(.*)/);
      if (qMatch) {
        const num = parseInt(qMatch[1]);
        // Accept if it looks sequential or is the first question
        if (num >= 1 && num <= 999 && (questions.length === 0 || num > lastQNum)) {
          // Save previous
          if (currentQ && currentQ.options.length >= 2) {
            finalizeQuestion(currentQ);
            questions.push(currentQ);
          }
          currentQ = {
            id: num,
            category: null,
            text: qMatch[2] || '',
            options: [],
            correctAnswer: null,
            explanation: null,
            _rawLines: []
          };
          currentOpt = null;
          lastQNum = num;
          continue;
        }
      }

      // Check for option
      const oMatch = trimmed.match(/^([A-Ea-e])\s*[.)]\s*(.*)/);
      if (oMatch && currentQ) {
        const label = oMatch[1].toUpperCase();
        
        // Allow any A-E option not yet added
        if (!currentQ.options.find(o => o.label === label)) {
          currentOpt = { label, text: oMatch[2] || '' };
          currentQ.options.push(currentOpt);
          continue;
        }
      }

      // Check for answer
      const aMatch = trimmed.match(/^[Jj]awaban\s*[:.]\s*([A-Ea-e])$/);
      if (aMatch && currentQ) {
        currentQ.correctAnswer = aMatch[1].toUpperCase();
        continue;
      }

      // Append text
      if (currentOpt) {
        currentOpt.text += ' ' + trimmed;
      } else if (currentQ) {
        currentQ.text += ' ' + trimmed;
      }
    }

    // Save last question
    if (currentQ && currentQ.options.length >= 2) {
      finalizeQuestion(currentQ);
      questions.push(currentQ);
    }

    // Deduplicate by question number
    const seen = new Set();
    return questions.filter(q => {
      if (seen.has(q.id)) return false;
      seen.add(q.id);
      return true;
    });;
  }

  /**
   * Filter option matches to sequential (A, B, C, D, E)
   */
  function filterSequential(matches) {
    if (matches.length === 0) return [];

    // Find the best sequence starting with A
    let bestSeq = [];
    
    for (let startIdx = 0; startIdx < matches.length; startIdx++) {
      if (matches[startIdx].label !== 'A') continue;
      
      const seq = [matches[startIdx]];
      let lastLabel = 'A';
      
      for (let j = startIdx + 1; j < matches.length; j++) {
        const expected = String.fromCharCode(lastLabel.charCodeAt(0) + 1);
        if (matches[j].label === expected) {
          seq.push(matches[j]);
          lastLabel = expected;
        } else if (matches[j].label === 'A') {
          break; // New sequence starting
        }
      }
      
      if (seq.length > bestSeq.length) {
        bestSeq = seq;
      }
    }
    
    return bestSeq;
  }

  /**
   * Detect question categories (TWK, TIU, TKP)
   */
  function detectCategories(questions) {
    if (questions.length === 0) return;

    // Check if categories are already set
    const hasCategories = questions.some(q => q.category !== null);
    if (hasCategories) return;

    const total = questions.length;

    // Apply default SKD split based on total count
    if (total >= 100 && total <= 120) {
      // Full SKD: TWK 1-30, TIU 31-65, TKP 66-110
      questions.forEach(q => {
        if (q.id <= 30) q.category = 'TWK';
        else if (q.id <= 65) q.category = 'TIU';
        else q.category = 'TKP';
      });
    } else if (total >= 25 && total <= 35) {
      questions.forEach(q => q.category = 'TWK');
    } else if (total >= 30 && total <= 40) {
      questions.forEach(q => q.category = 'TIU');
    } else if (total >= 40 && total <= 50) {
      questions.forEach(q => q.category = 'TKP');
    }
  }

  /**
   * Validate parsed questions
   */
  function validate(questions) {
    const issues = [];
    
    if (questions.length === 0) {
      issues.push('Tidak ada soal yang berhasil di-parse dari PDF.');
      issues.push('Pastikan file PDF bukan merupakan HASIL SCAN ATAU FOTO (gambar). Aplikasi hanya bisa membaca PDF teks yang bisa di-copy/blok.');
      return { valid: false, issues };
    }

    let noAnswer = 0;
    let fewOptions = 0;

    questions.forEach(q => {
      if (!q.correctAnswer) noAnswer++;
      if (q.options.length < 4) fewOptions++;
    });

    if (noAnswer > 0) {
      issues.push(`${noAnswer} soal belum memiliki kunci jawaban.`);
    }
    if (fewOptions > 0) {
      issues.push(`${fewOptions} soal memiliki kurang dari 4 opsi jawaban.`);
    }

    return {
      valid: issues.length === 0,
      issues,
      stats: {
        total: questions.length,
        withAnswer: questions.length - noAnswer,
        withoutAnswer: noAnswer,
        categories: {
          TWK: questions.filter(q => q.category === 'TWK').length,
          TIU: questions.filter(q => q.category === 'TIU').length,
          TKP: questions.filter(q => q.category === 'TKP').length,
          uncategorized: questions.filter(q => !q.category).length
        }
      }
    };
  }

  return { parse, validate };
})();
