// ============================================
// Scoring Module - SKD CPNS Scoring System
// ============================================

const Scoring = (() => {

  // Passing grades (2024 regulation)
  const PASSING_GRADES = {
    TWK: 65,
    TIU: 80,
    TKP: 166,
    TOTAL: 311
  };

  // Points per correct answer
  const POINTS = {
    TWK: 5, // correct = 5, wrong = 0
    TIU: 5, // correct = 5, wrong = 0
    TKP: 5  // max per question (simplified: correct = 5, wrong = 0)
  };

  /**
   * Calculate score for a completed tryout
   * @param {Array} questions - Array of question objects
   * @param {Object} answers - Map of questionId -> selected answer label
   * @returns {Object} Detailed scoring result
   */
  function calculate(questions, answers) {
    const result = {
      TWK: { correct: 0, wrong: 0, empty: 0, total: 0, score: 0, maxScore: 0, passingGrade: PASSING_GRADES.TWK, passed: false },
      TIU: { correct: 0, wrong: 0, empty: 0, total: 0, score: 0, maxScore: 0, passingGrade: PASSING_GRADES.TIU, passed: false },
      TKP: { correct: 0, wrong: 0, empty: 0, total: 0, score: 0, maxScore: 0, passingGrade: PASSING_GRADES.TKP, passed: false },
      uncategorized: { correct: 0, wrong: 0, empty: 0, total: 0, score: 0, maxScore: 0, passingGrade: 0, passed: true },
      overall: { totalScore: 0, maxScore: 0, totalCorrect: 0, totalWrong: 0, totalEmpty: 0, totalQuestions: 0, passed: false, passingGrade: PASSING_GRADES.TOTAL }
    };

    questions.forEach(q => {
      const cat = q.category || 'uncategorized';
      const catResult = result[cat];
      if (!catResult) return;

      catResult.total++;
      const points = POINTS[cat] || 5;
      catResult.maxScore += points;

      const userAnswer = answers[q.id];
      
      if (!userAnswer) {
        catResult.empty++;
      } else if (q.correctAnswer && userAnswer === q.correctAnswer) {
        catResult.correct++;
        catResult.score += points;
      } else {
        catResult.wrong++;
        // SKD: no penalty for wrong answers (score = 0)
      }
    });

    // Check passing per category
    ['TWK', 'TIU', 'TKP'].forEach(cat => {
      result[cat].passed = result[cat].score >= result[cat].passingGrade;
    });

    // Overall
    const categories = ['TWK', 'TIU', 'TKP', 'uncategorized'];
    categories.forEach(cat => {
      result.overall.totalScore += result[cat].score;
      result.overall.maxScore += result[cat].maxScore;
      result.overall.totalCorrect += result[cat].correct;
      result.overall.totalWrong += result[cat].wrong;
      result.overall.totalEmpty += result[cat].empty;
      result.overall.totalQuestions += result[cat].total;
    });

    // Pass: all categories must pass AND total >= 311
    result.overall.passed =
      result.TWK.passed &&
      result.TIU.passed &&
      result.TKP.passed &&
      result.overall.totalScore >= PASSING_GRADES.TOTAL;

    return result;
  }

  /**
   * Get percentage score
   */
  function getPercentage(score, maxScore) {
    if (maxScore === 0) return 0;
    return Math.round((score / maxScore) * 100);
  }

  /**
   * Format time duration
   */
  function formatDuration(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins} menit ${secs} detik`;
  }

  /**
   * Get grade label based on percentage
   */
  function getGrade(percentage) {
    if (percentage >= 90) return { label: 'Sangat Baik', color: 'success' };
    if (percentage >= 75) return { label: 'Baik', color: 'success' };
    if (percentage >= 60) return { label: 'Cukup', color: 'warning' };
    if (percentage >= 40) return { label: 'Kurang', color: 'danger' };
    return { label: 'Sangat Kurang', color: 'danger' };
  }

  return {
    calculate,
    getPercentage,
    formatDuration,
    getGrade,
    PASSING_GRADES,
    POINTS
  };
})();
