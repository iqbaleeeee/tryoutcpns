// ============================================
// Tryout Engine - Session Management
// Timer, navigation, auto-save
// ============================================

const TryoutEngine = (() => {

  let _state = null;
  let _timerInterval = null;
  let _onTick = null;
  let _onTimeUp = null;
  let _onStateChange = null;

  /**
   * Initialize a new tryout session
   */
  function init(options) {
    const { questions, bankId, bankName, timerMinutes = 100 } = options;

    _state = {
      bankId,
      bankName,
      questions: questions,
      totalQuestions: questions.length,
      currentIndex: 0,
      answers: {},       // { questionId: 'A' | 'B' | ... }
      flagged: new Set(), // Set of question IDs
      timerSeconds: timerMinutes * 60,
      timerTotal: timerMinutes * 60,
      startedAt: new Date().toISOString(),
      isPaused: false,
      isFinished: false
    };

    // Check for saved session
    const saved = Storage.getActiveSession();
    if (saved && saved.bankId === bankId) {
      _state.answers = saved.answers || {};
      _state.flagged = new Set(saved.flagged || []);
      _state.timerSeconds = saved.timerSeconds || _state.timerSeconds;
      _state.currentIndex = saved.currentIndex || 0;
    }

    _notifyChange();
    return _state;
  }

  /**
   * Start the timer
   */
  function startTimer() {
    if (_timerInterval) clearInterval(_timerInterval);
    
    _state.isPaused = false;
    _timerInterval = setInterval(() => {
      if (_state.isPaused || _state.isFinished) return;
      
      _state.timerSeconds--;
      
      if (_onTick) _onTick(_state.timerSeconds);
      
      // Auto-save every 10 seconds
      if (_state.timerSeconds % 10 === 0) {
        _autoSave();
      }
      
      if (_state.timerSeconds <= 0) {
        _state.timerSeconds = 0;
        if (_onTimeUp) _onTimeUp();
        finish();
      }
    }, 1000);
  }

  /**
   * Pause timer
   */
  function pauseTimer() {
    _state.isPaused = true;
  }

  /**
   * Resume timer
   */
  function resumeTimer() {
    _state.isPaused = false;
  }

  /**
   * Stop timer
   */
  function stopTimer() {
    if (_timerInterval) {
      clearInterval(_timerInterval);
      _timerInterval = null;
    }
  }

  /**
   * Set answer for current or specified question
   */
  function setAnswer(questionId, answer) {
    if (_state.isFinished) return;
    _state.answers[questionId] = answer;
    _autoSave();
    _notifyChange();
  }

  /**
   * Clear answer
   */
  function clearAnswer(questionId) {
    if (_state.isFinished) return;
    delete _state.answers[questionId];
    _autoSave();
    _notifyChange();
  }

  /**
   * Toggle flag on question
   */
  function toggleFlag(questionId) {
    if (_state.isFinished) return;
    if (_state.flagged.has(questionId)) {
      _state.flagged.delete(questionId);
    } else {
      _state.flagged.add(questionId);
    }
    _autoSave();
    _notifyChange();
  }

  /**
   * Navigate to question by index
   */
  function goTo(index) {
    if (index >= 0 && index < _state.totalQuestions) {
      _state.currentIndex = index;
      _autoSave();
      _notifyChange();
    }
  }

  function next() {
    goTo(_state.currentIndex + 1);
  }

  function prev() {
    goTo(_state.currentIndex - 1);
  }

  /**
   * Get current question
   */
  function currentQuestion() {
    if (!_state) return null;
    return _state.questions[_state.currentIndex];
  }

  /**
   * Get state summary
   */
  function getState() {
    if (!_state) return null;
    return {
      ..._state,
      flagged: Array.from(_state.flagged),
      answeredCount: Object.keys(_state.answers).length,
      flaggedCount: _state.flagged.size,
      unansweredCount: _state.totalQuestions - Object.keys(_state.answers).length
    };
  }

  /**
   * Finish the tryout session
   */
  function finish() {
    stopTimer();
    _state.isFinished = true;
    
    const elapsed = _state.timerTotal - _state.timerSeconds;
    
    // Calculate score
    const scoreResult = Scoring.calculate(_state.questions, _state.answers);
    
    // Save result
    const result = {
      bankId: _state.bankId,
      bankName: _state.bankName,
      answers: { ..._state.answers },
      questions: _state.questions,
      score: scoreResult,
      duration: elapsed,
      totalQuestions: _state.totalQuestions,
      answeredCount: Object.keys(_state.answers).length,
      startedAt: _state.startedAt
    };

    const saved = Storage.saveTryoutResult(result);
    Storage.clearActiveSession();

    return { ...result, id: saved.id };
  }

  /**
   * Auto-save current session
   */
  function _autoSave() {
    if (!_state || _state.isFinished) return;
    Storage.saveActiveSession({
      bankId: _state.bankId,
      answers: _state.answers,
      flagged: Array.from(_state.flagged),
      timerSeconds: _state.timerSeconds,
      currentIndex: _state.currentIndex
    });
  }

  function _notifyChange() {
    if (_onStateChange) _onStateChange(getState());
  }

  /**
   * Set callbacks
   */
  function onTick(cb) { _onTick = cb; }
  function onTimeUp(cb) { _onTimeUp = cb; }
  function onStateChange(cb) { _onStateChange = cb; }

  /**
   * Destroy session
   */
  function destroy() {
    stopTimer();
    _state = null;
    _onTick = null;
    _onTimeUp = null;
    _onStateChange = null;
  }

  /**
   * Check if there's a resumable session
   */
  function hasActiveSession(bankId) {
    const saved = Storage.getActiveSession();
    return saved && saved.bankId === bankId;
  }

  return {
    init, startTimer, pauseTimer, resumeTimer, stopTimer,
    setAnswer, clearAnswer, toggleFlag,
    goTo, next, prev,
    currentQuestion, getState, finish, destroy,
    onTick, onTimeUp, onStateChange,
    hasActiveSession
  };
})();
