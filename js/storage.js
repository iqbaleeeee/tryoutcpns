// ============================================
// Storage Module - LocalStorage Management
// ============================================

const Storage = (() => {
  const KEYS = {
    QUESTION_BANKS: 'skd_question_banks',
    TRYOUT_HISTORY: 'skd_tryout_history',
    ACTIVE_SESSION: 'skd_active_session',
    SETTINGS: 'skd_settings'
  };

  function _get(key) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.error('Storage read error:', e);
      return null;
    }
  }

  function _set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error('Storage write error:', e);
      return false;
    }
  }

  function _remove(key) {
    localStorage.removeItem(key);
  }

  // --- Question Banks ---
  function getQuestionBanks() {
    return _get(KEYS.QUESTION_BANKS) || [];
  }

  function saveQuestionBank(bank) {
    const banks = getQuestionBanks();
    bank.id = bank.id || Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
    bank.createdAt = bank.createdAt || new Date().toISOString();
    banks.push(bank);
    _set(KEYS.QUESTION_BANKS, banks);
    return bank;
  }

  function deleteQuestionBank(bankId) {
    const banks = getQuestionBanks().filter(b => b.id !== bankId);
    _set(KEYS.QUESTION_BANKS, banks);
  }

  function getQuestionBank(bankId) {
    return getQuestionBanks().find(b => b.id === bankId) || null;
  }

  // --- Tryout History ---
  function getTryoutHistory() {
    return _get(KEYS.TRYOUT_HISTORY) || [];
  }

  function saveTryoutResult(result) {
    const history = getTryoutHistory();
    result.id = result.id || Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
    result.completedAt = new Date().toISOString();
    history.unshift(result); // newest first
    _set(KEYS.TRYOUT_HISTORY, history);
    return result;
  }

  function getTryoutResult(resultId) {
    return getTryoutHistory().find(r => r.id === resultId) || null;
  }

  function deleteTryoutResult(resultId) {
    const history = getTryoutHistory().filter(r => r.id !== resultId);
    _set(KEYS.TRYOUT_HISTORY, history);
  }

  function clearAllHistory() {
    _set(KEYS.TRYOUT_HISTORY, []);
  }

  // --- Active Session (auto-save) ---
  function saveActiveSession(session) {
    _set(KEYS.ACTIVE_SESSION, session);
  }

  function getActiveSession() {
    return _get(KEYS.ACTIVE_SESSION);
  }

  function clearActiveSession() {
    _remove(KEYS.ACTIVE_SESSION);
  }

  // --- Settings ---
  function getSettings() {
    return _get(KEYS.SETTINGS) || {
      timerMinutes: 100,
      autoSubmit: true,
      showQuestionNumber: true
    };
  }

  function saveSettings(settings) {
    _set(KEYS.SETTINGS, settings);
  }

  // --- Export / Import ---
  function exportAll() {
    return {
      questionBanks: getQuestionBanks(),
      history: getTryoutHistory(),
      settings: getSettings(),
      exportedAt: new Date().toISOString()
    };
  }

  function importAll(data) {
    if (data.questionBanks) _set(KEYS.QUESTION_BANKS, data.questionBanks);
    if (data.history) _set(KEYS.TRYOUT_HISTORY, data.history);
    if (data.settings) _set(KEYS.SETTINGS, data.settings);
  }

  return {
    getQuestionBanks, saveQuestionBank, deleteQuestionBank, getQuestionBank,
    getTryoutHistory, saveTryoutResult, getTryoutResult, deleteTryoutResult, clearAllHistory,
    saveActiveSession, getActiveSession, clearActiveSession,
    getSettings, saveSettings,
    exportAll, importAll
  };
})();
