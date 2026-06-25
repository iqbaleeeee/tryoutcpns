// ============================================
// App.js - Main Application Controller
// SPA Router & Page Rendering
// ============================================

const App = (() => {
  let currentPage = 'dashboard';
  let currentResultId = null;

  // --- Toast System ---
  function showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icons = { success: '✓', error: '✕', info: 'ℹ' };
    toast.innerHTML = `<span>${icons[type] || 'ℹ'}</span><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('toast-exit');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  // --- Router ---
  function navigate(page, params = {}) {
    currentPage = page;
    if (params.resultId) currentResultId = params.resultId;
    window.location.hash = page;
    render();
  }

  function handleRoute() {
    const hash = window.location.hash.replace('#', '') || 'dashboard';
    
    if (hash.startsWith('result/')) {
      currentResultId = hash.split('/')[1];
      currentPage = 'result';
    } else if (hash.startsWith('review/')) {
      currentResultId = hash.split('/')[1];
      currentPage = 'review';
    } else {
      currentPage = hash;
    }
    render();
  }

  // --- Main Render ---
  function render() {
    const mainContent = document.getElementById('main-content');
    if (!mainContent) return;

    // Update active nav
    document.querySelectorAll('.nav-link').forEach(link => {
      link.classList.toggle('active', link.dataset.page === currentPage);
    });

    switch (currentPage) {
      case 'dashboard':
        renderDashboard(mainContent);
        break;
      case 'upload':
        renderUpload(mainContent);
        break;
      case 'banks':
        renderBanks(mainContent);
        break;
      case 'tryout':
        renderTryout(mainContent);
        break;
      case 'result':
        renderResult(mainContent);
        break;
      case 'review':
        renderReview(mainContent);
        break;
      case 'history':
        renderHistory(mainContent);
        break;
      default:
        renderDashboard(mainContent);
    }
  }

  // ========================
  // DASHBOARD PAGE
  // ========================
  function renderDashboard(container) {
    const history = Storage.getTryoutHistory();
    const banks = Storage.getQuestionBanks();
    const totalAttempts = history.length;
    const avgScore = totalAttempts > 0
      ? Math.round(history.reduce((sum, h) => sum + (h.score?.overall?.totalScore || 0), 0) / totalAttempts)
      : 0;
    const passedCount = history.filter(h => h.score?.overall?.passed).length;
    const totalQuestions = banks.reduce((sum, b) => sum + (b.questions?.length || 0), 0);

    container.innerHTML = `
      <div class="container fade-in">
        <div class="page-header">
          <h1>Dashboard</h1>
          <p>Pantau progres belajar SKD CPNS kamu</p>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-icon purple">📚</div>
            <div>
              <div class="stat-value">${banks.length}</div>
              <div class="stat-label">Bank Soal</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon blue">📝</div>
            <div>
              <div class="stat-value">${totalAttempts}</div>
              <div class="stat-label">Total Latihan</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon green">🎯</div>
            <div>
              <div class="stat-value">${avgScore}</div>
              <div class="stat-label">Rata-rata Skor</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon orange">🏆</div>
            <div>
              <div class="stat-value">${passedCount}</div>
              <div class="stat-label">Lulus Passing Grade</div>
            </div>
          </div>
        </div>

        ${banks.length === 0 ? `
          <div class="card">
            <div class="empty-state">
              <div class="empty-icon">📄</div>
              <h3>Belum ada bank soal</h3>
              <p>Upload PDF soal SKD CPNS untuk memulai latihan tryout</p>
              <button class="btn btn-primary btn-lg" onclick="App.navigate('upload')">
                📤 Upload PDF Soal
              </button>
            </div>
          </div>
        ` : `
          <div class="card" style="margin-bottom: var(--space-6);">
            <div class="card-header">
              <h2 class="card-title">🚀 Mulai Latihan</h2>
              <button class="btn btn-primary" onclick="App.navigate('upload')">+ Upload PDF Baru</button>
            </div>
            <div class="config-panel">
              <div class="form-group">
                <label class="form-label">Pilih Bank Soal</label>
                <select class="form-select" id="select-bank">
                  ${banks.map(b => `<option value="${b.id}">${b.name} (${b.questions.length} soal)</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Durasi Timer (menit)</label>
                <input class="form-input" type="number" id="timer-input" value="100" min="1" max="300" />
              </div>
            </div>
            <button class="btn btn-primary btn-lg" onclick="App.startTryoutFromDashboard()" style="width:100%;">
              ▶️ Mulai Tryout
            </button>
          </div>
        `}

        ${history.length > 0 ? `
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">📊 Riwayat Terakhir</h2>
              <button class="btn btn-secondary btn-sm" onclick="App.navigate('history')">Lihat Semua</button>
            </div>
            <table class="history-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Bank Soal</th>
                  <th>Skor</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${history.slice(0, 5).map(h => {
                  const score = h.score?.overall?.totalScore || 0;
                  const passed = h.score?.overall?.passed;
                  const date = new Date(h.completedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
                  return `<tr>
                    <td>${date}</td>
                    <td>${h.bankName || 'Tanpa nama'}</td>
                    <td class="score-cell ${passed ? 'passed' : 'failed'}">${score}</td>
                    <td><span class="passing-badge ${passed ? 'passed' : 'failed'}">${passed ? '✓ Lulus' : '✕ Belum Lulus'}</span></td>
                    <td><button class="btn btn-secondary btn-sm" onclick="App.navigate('result', {resultId:'${h.id}'})">Detail</button></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}
      </div>
    `;
  }

  function startTryoutFromDashboard() {
    const bankId = document.getElementById('select-bank')?.value;
    const timerMinutes = parseInt(document.getElementById('timer-input')?.value) || 100;
    
    if (!bankId) {
      showToast('Pilih bank soal terlebih dahulu', 'error');
      return;
    }

    const bank = Storage.getQuestionBank(bankId);
    if (!bank) {
      showToast('Bank soal tidak ditemukan', 'error');
      return;
    }

    _activeTryoutBank = bank;
    _activeTryoutTimer = timerMinutes;
    navigate('tryout');
  }

  let _activeTryoutBank = null;
  let _activeTryoutTimer = 100;

  // ========================
  // UPLOAD PAGE
  // ========================
  function renderUpload(container) {
    container.innerHTML = `
      <div class="container fade-in">
        <div class="page-header">
          <h1>Upload PDF Soal</h1>
          <p>Upload file PDF berisi soal dan jawaban SKD CPNS</p>
        </div>

        <div class="card">
          <div class="upload-zone" id="upload-zone">
            <span class="upload-icon">📄</span>
            <div class="upload-title">Drag & Drop PDF di sini</div>
            <div class="upload-subtitle">atau klik untuk memilih file • Maks. 50MB</div>
            <input type="file" id="file-input" accept=".pdf" />
          </div>

          <div id="upload-progress" style="display:none; margin-top: var(--space-6);">
            <div style="display:flex; justify-content:space-between; margin-bottom:var(--space-2);">
              <span class="loading-text" id="progress-text">Memproses PDF...</span>
              <span class="loading-text" id="progress-percent">0%</span>
            </div>
            <div class="progress-bar-container">
              <div class="progress-bar" id="progress-bar" style="width:0%"></div>
            </div>
          </div>
        </div>

        <div id="parse-result" style="display:none;"></div>
      </div>
    `;

    setupUploadHandlers();
  }

  function setupUploadHandlers() {
    const zone = document.getElementById('upload-zone');
    const fileInput = document.getElementById('file-input');
    if (!zone || !fileInput) return;

    zone.addEventListener('click', () => fileInput.click());
    
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('dragover');
    });
    
    zone.addEventListener('dragleave', () => {
      zone.classList.remove('dragover');
    });
    
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    });
    
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) processFile(file);
    });
  }

  async function processFile(file) {
    const validation = PdfParser.validateFile(file);
    if (!validation.valid) {
      showToast(validation.error, 'error');
      return;
    }

    const progressDiv = document.getElementById('upload-progress');
    const progressBar = document.getElementById('progress-bar');
    const progressText = document.getElementById('progress-text');
    const progressPercent = document.getElementById('progress-percent');
    
    if (progressDiv) progressDiv.style.display = 'block';

    PdfParser.setProgressCallback(({ phase, progress, currentPage, totalPages }) => {
      if (progressBar) progressBar.style.width = progress + '%';
      if (progressPercent) progressPercent.textContent = progress + '%';
      if (progressText) {
        if (phase === 'loading') progressText.textContent = 'Memuat PDF...';
        else progressText.textContent = `Mengekstrak halaman ${currentPage}/${totalPages}...`;
      }
    });

    try {
      const text = await PdfParser.extractText(file);
      
      // Store raw text for debugging
      App._lastRawText = text;
      console.log('[PDF] Extracted text length:', text.length);
      console.log('[PDF] First 2000 chars:', text.substring(0, 2000));
      
      if (progressText) progressText.textContent = 'Parsing soal...';
      if (progressBar) progressBar.style.width = '100%';

      // Small delay for UI
      await new Promise(r => setTimeout(r, 300));

      const { questions } = QuestionParser.parse(text);
      const validation = QuestionParser.validate(questions);

      showParseResult(file.name, questions, validation, text);
    } catch (err) {
      console.error('PDF processing error:', err);
      showToast('Gagal memproses PDF: ' + err.message, 'error');
      if (progressDiv) progressDiv.style.display = 'none';
    }
  }

  function showParseResult(fileName, questions, validation, rawText) {
    const resultDiv = document.getElementById('parse-result');
    if (!resultDiv) return;

    resultDiv.style.display = 'block';
    resultDiv.innerHTML = `
      <div class="card slide-up" style="margin-top: var(--space-6);">
        <div class="card-header">
          <h2 class="card-title">📋 Hasil Parsing</h2>
          <span class="badge badge-purple">${questions.length} soal ditemukan</span>
        </div>
        
        ${validation.issues.length > 0 ? `
          <div style="background: var(--warning-bg); border: 1px solid var(--warning-border); border-radius: var(--radius-lg); padding: var(--space-4); margin-bottom: var(--space-4);">
            <strong style="color: var(--warning);">⚠️ Perhatian:</strong>
            <ul style="margin-top: var(--space-2); padding-left: var(--space-6); color: var(--text-secondary);">
              ${validation.issues.map(i => `<li>${i}</li>`).join('')}
            </ul>
          </div>
        ` : ''}

        <div class="stats-grid" style="margin-bottom: var(--space-4);">
          <div class="stat-card">
            <div class="stat-icon blue">📊</div>
            <div>
              <div class="stat-value">${validation.stats?.total || questions.length}</div>
              <div class="stat-label">Total Soal</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon green">✓</div>
            <div>
              <div class="stat-value">${validation.stats?.withAnswer || 0}</div>
              <div class="stat-label">Ada Kunci Jawaban</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon orange">❓</div>
            <div>
              <div class="stat-value">${validation.stats?.withoutAnswer || 0}</div>
              <div class="stat-label">Tanpa Kunci</div>
            </div>
          </div>
        </div>

        ${validation.stats?.categories ? `
          <div style="display:flex; gap:var(--space-3); margin-bottom: var(--space-4); flex-wrap:wrap;">
            ${validation.stats.categories.TWK > 0 ? `<span class="badge badge-blue">TWK: ${validation.stats.categories.TWK} soal</span>` : ''}
            ${validation.stats.categories.TIU > 0 ? `<span class="badge badge-purple">TIU: ${validation.stats.categories.TIU} soal</span>` : ''}
            ${validation.stats.categories.TKP > 0 ? `<span class="badge badge-green">TKP: ${validation.stats.categories.TKP} soal</span>` : ''}
            ${validation.stats.categories.uncategorized > 0 ? `<span class="badge" style="background:rgba(100,116,139,0.15);color:#94a3b8;">Tanpa Kategori: ${validation.stats.categories.uncategorized}</span>` : ''}
          </div>
        ` : ''}

        <div class="parse-preview" style="max-height: 400px; overflow-y: auto; margin-bottom: var(--space-6);">
          ${questions.slice(0, 10).map(q => `
            <div class="parse-preview-item">
              <div class="q-preview-number">Soal ${q.id} ${q.category ? `<span class="question-category ${q.category.toLowerCase()}">${q.category}</span>` : ''} ${q.correctAnswer ? `<span style="color:var(--success); font-weight:600; margin-left:8px;">Jawaban: ${q.correctAnswer}</span>` : ''}</div>
              <div class="q-preview-text">${escapeHtml(q.text.substring(0, 200))}${q.text.length > 200 ? '...' : ''}</div>
              <div class="q-preview-options">${q.options.map(o => `${o.label}. ${o.text.substring(0, 60)}${o.text.length > 60 ? '...' : ''}`).join(' | ')}</div>
            </div>
          `).join('')}
          ${questions.length > 10 ? `<p style="text-align:center; color:var(--text-muted); padding:var(--space-4);">... dan ${questions.length - 10} soal lainnya</p>` : ''}
        </div>

        <div class="form-group">
          <label class="form-label">Nama Bank Soal</label>
          <input class="form-input" type="text" id="bank-name" value="${fileName.replace('.pdf', '')}" placeholder="Masukkan nama bank soal" />
        </div>

        <details style="margin-bottom: var(--space-4);">
          <summary style="cursor:pointer; color:var(--text-muted); font-size:var(--font-size-sm); padding:var(--space-2) 0;">
            🔍 Debug: Lihat Teks Mentah yang Diekstrak dari PDF
          </summary>
          <textarea readonly style="width:100%; height:300px; margin-top:var(--space-2); background:var(--bg-tertiary); color:var(--text-secondary); border:1px solid var(--bg-glass-border); border-radius:var(--radius-lg); padding:var(--space-4); font-family:monospace; font-size:var(--font-size-xs); resize:vertical;">${rawText ? escapeHtml(rawText.substring(0, 20000)) : 'Tidak ada data'}</textarea>
        </details>

        <div style="display:flex; gap:var(--space-3);">
          <button class="btn btn-primary btn-lg" style="flex:1;" onclick="App.saveBank()">
            💾 Simpan Bank Soal
          </button>
          <button class="btn btn-secondary btn-lg" onclick="App.navigate('upload')">
            🔄 Upload Ulang
          </button>
        </div>
      </div>
    `;

    // Store questions temporarily
    App._parsedQuestions = questions;
  }

  function saveBank() {
    const name = document.getElementById('bank-name')?.value?.trim();
    if (!name) {
      showToast('Masukkan nama bank soal', 'error');
      return;
    }
    if (!App._parsedQuestions || App._parsedQuestions.length === 0) {
      showToast('Tidak ada soal untuk disimpan', 'error');
      return;
    }

    const bank = Storage.saveQuestionBank({
      name,
      questions: App._parsedQuestions,
      totalQuestions: App._parsedQuestions.length
    });

    App._parsedQuestions = null;
    showToast(`Bank soal "${name}" berhasil disimpan! (${bank.questions.length} soal)`, 'success');
    navigate('dashboard');
  }

  // ========================
  // BANKS PAGE
  // ========================
  function renderBanks(container) {
    const banks = Storage.getQuestionBanks();

    container.innerHTML = `
      <div class="container fade-in">
        <div class="page-header">
          <h1>Bank Soal</h1>
          <p>Kelola koleksi soal SKD CPNS kamu</p>
        </div>

        ${banks.length === 0 ? `
          <div class="card">
            <div class="empty-state">
              <div class="empty-icon">📚</div>
              <h3>Belum ada bank soal</h3>
              <p>Upload PDF soal untuk menambahkan bank soal baru</p>
              <button class="btn btn-primary" onclick="App.navigate('upload')">📤 Upload PDF</button>
            </div>
          </div>
        ` : `
          <div style="display:flex; justify-content:flex-end; margin-bottom:var(--space-4);">
            <button class="btn btn-primary" onclick="App.navigate('upload')">+ Upload PDF Baru</button>
          </div>
          <div style="display:grid; gap:var(--space-4);">
            ${banks.map(b => {
              const date = new Date(b.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
              const cats = {};
              (b.questions || []).forEach(q => { cats[q.category || 'Lainnya'] = (cats[q.category || 'Lainnya'] || 0) + 1; });
              return `
                <div class="card">
                  <div class="card-header">
                    <div>
                      <h3 class="card-title">${escapeHtml(b.name)}</h3>
                      <div class="card-subtitle">Ditambahkan ${date}</div>
                    </div>
                    <div style="display:flex; gap:var(--space-2); align-items:center;">
                      <span class="badge badge-purple">${b.questions?.length || 0} soal</span>
                    </div>
                  </div>
                  <div style="display:flex; gap:var(--space-2); flex-wrap:wrap; margin-bottom:var(--space-4);">
                    ${Object.entries(cats).map(([cat, count]) => {
                      const cls = cat === 'TWK' ? 'badge-blue' : cat === 'TIU' ? 'badge-purple' : cat === 'TKP' ? 'badge-green' : '';
                      return `<span class="badge ${cls}">${cat}: ${count}</span>`;
                    }).join('')}
                  </div>
                  <div style="display:flex; gap:var(--space-3);">
                    <button class="btn btn-primary" onclick="App.startTryoutFromBank('${b.id}')">▶️ Mulai Tryout</button>
                    <button class="btn btn-danger btn-sm" onclick="App.deleteBank('${b.id}', '${escapeHtml(b.name)}')">🗑️ Hapus</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;
  }

  function startTryoutFromBank(bankId) {
    const bank = Storage.getQuestionBank(bankId);
    if (!bank) { showToast('Bank soal tidak ditemukan', 'error'); return; }
    _activeTryoutBank = bank;
    _activeTryoutTimer = 100;
    navigate('tryout');
  }

  function deleteBank(bankId, name) {
    showConfirmModal(`Hapus bank soal "${name}"?`, 'Semua soal dalam bank ini akan dihapus permanen.', () => {
      Storage.deleteQuestionBank(bankId);
      showToast('Bank soal dihapus', 'success');
      render();
    });
  }

  // ========================
  // TRYOUT PAGE
  // ========================
  function renderTryout(container) {
    if (!_activeTryoutBank) {
      navigate('dashboard');
      return;
    }

    const bank = _activeTryoutBank;

    // Init engine
    TryoutEngine.init({
      questions: bank.questions,
      bankId: bank.id,
      bankName: bank.name,
      timerMinutes: _activeTryoutTimer
    });

    // Render initial
    container.innerHTML = `
      <div class="container fade-in">
        <div class="tryout-container">
          <div class="tryout-main">
            <div id="question-area"></div>
            <div class="question-nav" id="question-nav"></div>
          </div>
          <div class="tryout-sidebar">
            <div class="timer-display">
              <div class="timer-value" id="timer-value">--:--</div>
              <div class="timer-label">Sisa Waktu</div>
            </div>
            <div class="question-grid" id="question-grid">
              <div class="question-grid-title">Navigasi Soal</div>
            </div>
            <div class="legend">
              <div class="legend-item"><div class="legend-dot current-dot"></div>Aktif</div>
              <div class="legend-item"><div class="legend-dot answered"></div>Dijawab</div>
              <div class="legend-item"><div class="legend-dot flagged"></div>Ragu</div>
              <div class="legend-item"><div class="legend-dot unanswered"></div>Belum</div>
            </div>
            <button class="btn btn-danger" style="width:100%; margin-top:var(--space-4);" onclick="App.confirmSubmit()">
              📮 Selesai & Kumpulkan
            </button>
          </div>
        </div>
      </div>
    `;

    // Build question grid
    const grid = document.getElementById('question-grid');
    bank.questions.forEach((q, i) => {
      const btn = document.createElement('button');
      btn.className = 'q-num';
      btn.textContent = q.id;
      btn.dataset.index = i;
      btn.onclick = () => TryoutEngine.goTo(i);
      grid.appendChild(btn);
    });

    // Set up callbacks
    TryoutEngine.onStateChange(renderQuestion);
    TryoutEngine.onTick(updateTimer);
    TryoutEngine.onTimeUp(() => {
      showToast('⏰ Waktu habis! Jawaban dikumpulkan otomatis.', 'warning');
    });

    // Start
    TryoutEngine.startTimer();
    renderQuestion(TryoutEngine.getState());
    updateTimer(TryoutEngine.getState().timerSeconds);

    // Keyboard shortcuts
    document.onkeydown = handleTryoutKeyboard;
  }

  function renderQuestion(state) {
    if (!state) return;
    const q = state.questions[state.currentIndex];
    if (!q) return;

    const area = document.getElementById('question-area');
    if (!area) return;

    const selectedAnswer = state.answers[q.id];
    const isFlagged = state.flagged.includes(q.id);

    area.innerHTML = `
      <div class="question-card">
        <div class="question-meta">
          <span class="question-number">Soal ${q.id}</span>
          ${q.category ? `<span class="question-category ${q.category.toLowerCase()}">${q.category}</span>` : ''}
          <span style="flex:1;"></span>
          <span style="color:var(--text-muted); font-size:var(--font-size-sm);">${state.currentIndex + 1} / ${state.totalQuestions}</span>
        </div>
        <div class="question-text">${escapeHtml(q.text)}</div>
        <div class="options-list">
          ${q.options.map(opt => `
            <div class="option-item ${selectedAnswer === opt.label ? 'selected' : ''}" onclick="App.selectAnswer('${q.id}', '${opt.label}')">
              <div class="option-label">${opt.label}</div>
              <div class="option-text">${escapeHtml(opt.text)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    // Nav buttons
    const nav = document.getElementById('question-nav');
    if (nav) {
      nav.innerHTML = `
        <button class="btn btn-secondary" ${state.currentIndex === 0 ? 'disabled' : ''} onclick="TryoutEngine.prev()">
          ← Sebelumnya
        </button>
        <button class="btn flag-btn ${isFlagged ? 'flagged' : ''}" onclick="App.toggleFlagCurrent()">
          🚩 ${isFlagged ? 'Batal Ragu' : 'Tandai Ragu'}
        </button>
        ${state.currentIndex === state.totalQuestions - 1
          ? `<button class="btn btn-primary" onclick="App.confirmSubmit()">📮 Kumpulkan</button>`
          : `<button class="btn btn-primary" onclick="TryoutEngine.next()">Selanjutnya →</button>`
        }
      `;
    }

    // Update grid
    updateQuestionGrid(state);
  }

  function updateQuestionGrid(state) {
    const grid = document.getElementById('question-grid');
    if (!grid) return;
    
    const buttons = grid.querySelectorAll('.q-num');
    buttons.forEach(btn => {
      const idx = parseInt(btn.dataset.index);
      const q = state.questions[idx];
      if (!q) return;

      btn.classList.remove('current', 'answered', 'flagged');
      if (idx === state.currentIndex) btn.classList.add('current');
      if (state.answers[q.id]) btn.classList.add('answered');
      if (state.flagged.includes(q.id)) btn.classList.add('flagged');
    });
  }

  function updateTimer(seconds) {
    const timerEl = document.getElementById('timer-value');
    if (!timerEl) return;
    
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    
    if (seconds <= 300) { // 5 minutes warning
      timerEl.classList.add('warning');
    } else {
      timerEl.classList.remove('warning');
    }
  }

  function selectAnswer(questionId, answer) {
    const qId = typeof questionId === 'string' && !isNaN(questionId) ? parseInt(questionId) : questionId;
    TryoutEngine.setAnswer(qId, answer);
  }

  function toggleFlagCurrent() {
    const state = TryoutEngine.getState();
    if (!state) return;
    const q = state.questions[state.currentIndex];
    if (q) TryoutEngine.toggleFlag(q.id);
  }

  function confirmSubmit() {
    const state = TryoutEngine.getState();
    if (!state) return;
    
    const unanswered = state.unansweredCount;
    const msg = unanswered > 0
      ? `Kamu masih memiliki ${unanswered} soal yang belum dijawab. Yakin ingin mengumpulkan?`
      : 'Yakin ingin mengumpulkan jawaban?';

    showConfirmModal('Kumpulkan Jawaban?', msg, () => {
      const result = TryoutEngine.finish();
      document.onkeydown = null;
      _activeTryoutBank = null;
      currentResultId = result.id;
      navigate('result', { resultId: result.id });
    });
  }

  function handleTryoutKeyboard(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    
    const state = TryoutEngine.getState();
    if (!state || state.isFinished) return;
    const q = state.questions[state.currentIndex];
    
    switch(e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        e.preventDefault();
        TryoutEngine.next();
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        e.preventDefault();
        TryoutEngine.prev();
        break;
      case '1': case 'a': case 'A':
        if (q?.options[0]) selectAnswer(q.id, q.options[0].label);
        break;
      case '2': case 'b': case 'B':
        if (q?.options[1]) selectAnswer(q.id, q.options[1].label);
        break;
      case '3': case 'c': case 'C':
        if (q?.options[2]) selectAnswer(q.id, q.options[2].label);
        break;
      case '4': case 'd': case 'D':
        if (q?.options[3]) selectAnswer(q.id, q.options[3].label);
        break;
      case '5': case 'e': case 'E':
        if (q?.options[4]) selectAnswer(q.id, q.options[4].label);
        break;
      case 'f': case 'F':
        toggleFlagCurrent();
        break;
    }
  }

  // ========================
  // RESULT PAGE
  // ========================
  function renderResult(container) {
    const result = Storage.getTryoutResult(currentResultId);
    if (!result) {
      navigate('dashboard');
      return;
    }

    const s = result.score;
    const overall = s.overall;
    const duration = Scoring.formatDuration(result.duration || 0);
    const percentage = Scoring.getPercentage(overall.totalScore, overall.maxScore);
    const grade = Scoring.getGrade(percentage);

    container.innerHTML = `
      <div class="container fade-in">
        <div class="results-header">
          <h1 style="font-size:var(--font-size-2xl); margin-bottom:var(--space-2);">📊 Hasil Tryout</h1>
          <p style="color:var(--text-secondary);">${result.bankName || 'Tryout SKD'} • ${duration}</p>
          <div class="score-total ${overall.passed ? 'passed' : 'failed'}">${overall.totalScore}</div>
          <div style="color:var(--text-muted); margin-bottom:var(--space-3);">dari ${overall.maxScore} poin</div>
          <span class="passing-badge ${overall.passed ? 'passed' : 'failed'}">
            ${overall.passed ? '🎉 LULUS Passing Grade' : '❌ BELUM Lulus Passing Grade'}
          </span>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-icon green">✓</div>
            <div>
              <div class="stat-value">${overall.totalCorrect}</div>
              <div class="stat-label">Benar</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon" style="background:var(--danger-bg); color:var(--danger);">✕</div>
            <div>
              <div class="stat-value">${overall.totalWrong}</div>
              <div class="stat-label">Salah</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon" style="background:rgba(100,116,139,0.15); color:#94a3b8;">—</div>
            <div>
              <div class="stat-value">${overall.totalEmpty}</div>
              <div class="stat-label">Tidak Dijawab</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon orange">📊</div>
            <div>
              <div class="stat-value">${percentage}%</div>
              <div class="stat-label">${grade.label}</div>
            </div>
          </div>
        </div>

        <div class="score-categories">
          ${renderScoreCategory('TWK', s.TWK, 'Tes Wawasan Kebangsaan', '#60a5fa')}
          ${renderScoreCategory('TIU', s.TIU, 'Tes Intelegensi Umum', '#a78bfa')}
          ${renderScoreCategory('TKP', s.TKP, 'Tes Karakteristik Pribadi', '#4ade80')}
        </div>

        <div style="display:flex; gap:var(--space-3); justify-content:center; flex-wrap:wrap;">
          <button class="btn btn-primary btn-lg" onclick="App.navigate('review', {resultId:'${result.id}'})">
            📝 Review Jawaban
          </button>
          <button class="btn btn-secondary btn-lg" onclick="App.navigate('dashboard')">
            🏠 Dashboard
          </button>
        </div>
      </div>
    `;
  }

  function renderScoreCategory(code, data, label, color) {
    if (!data || data.total === 0) return '';
    const pct = data.maxScore > 0 ? Math.round((data.score / data.maxScore) * 100) : 0;
    const thresholdPct = data.maxScore > 0 ? Math.round((data.passingGrade / data.maxScore) * 100) : 0;

    return `
      <div class="score-category-card">
        <div class="score-category-header">
          <div>
            <div class="score-category-name" style="color:${color};">${code}</div>
            <div style="font-size:var(--font-size-xs); color:var(--text-muted);">${label}</div>
          </div>
          <div class="score-category-value ${data.passed ? 'passed' : 'failed'}">${data.score}</div>
        </div>
        <div class="score-bar">
          <div class="score-bar-fill ${data.passed ? 'passed' : 'failed'}" style="width:${pct}%;"></div>
          <div class="score-bar-threshold" style="left:${thresholdPct}%;" title="Passing Grade: ${data.passingGrade}"></div>
        </div>
        <div class="score-passing-info">
          Passing Grade: ${data.passingGrade} • Benar: ${data.correct}/${data.total} • ${data.passed ? '✓ Lulus' : '✕ Belum Lulus'}
        </div>
      </div>
    `;
  }

  // ========================
  // REVIEW PAGE
  // ========================
  function renderReview(container) {
    const result = Storage.getTryoutResult(currentResultId);
    if (!result) { navigate('dashboard'); return; }

    let filterCat = 'all';
    let filterStatus = 'all';

    function renderFiltered() {
      let qs = result.questions || [];
      
      if (filterCat !== 'all') {
        qs = qs.filter(q => q.category === filterCat);
      }
      if (filterStatus === 'wrong') {
        qs = qs.filter(q => result.answers[q.id] && result.answers[q.id] !== q.correctAnswer);
      } else if (filterStatus === 'correct') {
        qs = qs.filter(q => result.answers[q.id] === q.correctAnswer);
      } else if (filterStatus === 'empty') {
        qs = qs.filter(q => !result.answers[q.id]);
      }

      return qs;
    }

    function buildReviewHTML() {
      const qs = renderFiltered();

      return `
        <div class="container fade-in">
          <div class="page-header">
            <h1>Review Jawaban</h1>
            <p>${result.bankName || 'Tryout SKD'} • ${qs.length} soal ditampilkan</p>
          </div>

          <div class="card" style="margin-bottom:var(--space-6);">
            <div style="display:flex; gap:var(--space-3); flex-wrap:wrap; align-items:center;">
              <span style="color:var(--text-secondary); font-size:var(--font-size-sm); font-weight:600;">Filter:</span>
              <select class="form-select" id="filter-cat" style="width:auto; min-width:150px;">
                <option value="all">Semua Kategori</option>
                <option value="TWK" ${filterCat === 'TWK' ? 'selected' : ''}>TWK</option>
                <option value="TIU" ${filterCat === 'TIU' ? 'selected' : ''}>TIU</option>
                <option value="TKP" ${filterCat === 'TKP' ? 'selected' : ''}>TKP</option>
              </select>
              <select class="form-select" id="filter-status" style="width:auto; min-width:150px;">
                <option value="all">Semua Status</option>
                <option value="wrong" ${filterStatus === 'wrong' ? 'selected' : ''}>Salah Saja</option>
                <option value="correct" ${filterStatus === 'correct' ? 'selected' : ''}>Benar Saja</option>
                <option value="empty" ${filterStatus === 'empty' ? 'selected' : ''}>Tidak Dijawab</option>
              </select>
              <button class="btn btn-secondary btn-sm" onclick="App.navigate('result', {resultId:'${result.id}'})">← Kembali ke Hasil</button>
            </div>
          </div>

          <div id="review-questions">
            ${qs.map(q => renderReviewQuestion(q, result.answers)).join('')}
          </div>

          ${qs.length === 0 ? '<div class="empty-state"><div class="empty-icon">🔍</div><h3>Tidak ada soal</h3><p>Ubah filter untuk melihat soal lainnya</p></div>' : ''}
        </div>
      `;
    }

    container.innerHTML = buildReviewHTML();

    // Filter handlers
    container.querySelector('#filter-cat')?.addEventListener('change', (e) => {
      filterCat = e.target.value;
      container.innerHTML = buildReviewHTML();
      attachFilterHandlers();
    });
    container.querySelector('#filter-status')?.addEventListener('change', (e) => {
      filterStatus = e.target.value;
      container.innerHTML = buildReviewHTML();
      attachFilterHandlers();
    });

    function attachFilterHandlers() {
      container.querySelector('#filter-cat')?.addEventListener('change', (e) => {
        filterCat = e.target.value;
        container.innerHTML = buildReviewHTML();
        attachFilterHandlers();
      });
      container.querySelector('#filter-status')?.addEventListener('change', (e) => {
        filterStatus = e.target.value;
        container.innerHTML = buildReviewHTML();
        attachFilterHandlers();
      });
    }
  }

  function renderReviewQuestion(q, answers) {
    const userAnswer = answers[q.id];
    const isCorrect = userAnswer === q.correctAnswer;
    const isEmpty = !userAnswer;

    return `
      <div class="question-card" style="margin-bottom:var(--space-4);">
        <div class="question-meta">
          <span class="question-number">Soal ${q.id}</span>
          ${q.category ? `<span class="question-category ${q.category.toLowerCase()}">${q.category}</span>` : ''}
          <span style="flex:1;"></span>
          ${isEmpty
            ? '<span class="badge" style="background:rgba(100,116,139,0.15);color:#94a3b8;">Tidak Dijawab</span>'
            : isCorrect
              ? '<span class="badge badge-green">✓ Benar</span>'
              : '<span class="badge" style="background:var(--danger-bg);color:var(--danger);">✕ Salah</span>'
          }
        </div>
        <div class="question-text">${escapeHtml(q.text)}</div>
        <div class="options-list">
          ${q.options.map(opt => {
            let cls = '';
            if (opt.label === q.correctAnswer) cls = 'correct';
            else if (opt.label === userAnswer && !isCorrect) cls = 'wrong';
            return `
              <div class="option-item ${cls}">
                <div class="option-label">${opt.label}</div>
                <div class="option-text">
                  ${escapeHtml(opt.text)}
                  ${opt.label === userAnswer ? ' <strong>(Jawaban Kamu)</strong>' : ''}
                  ${opt.label === q.correctAnswer ? ' <strong style="color:var(--success);">(Jawaban Benar)</strong>' : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
        ${q.explanation ? `
          <div class="explanation-box">
            <div class="explanation-title">💡 Pembahasan</div>
            ${escapeHtml(q.explanation)}
          </div>
        ` : ''}
      </div>
    `;
  }

  // ========================
  // HISTORY PAGE
  // ========================
  function renderHistory(container) {
    const history = Storage.getTryoutHistory();

    container.innerHTML = `
      <div class="container fade-in">
        <div class="page-header">
          <h1>Riwayat Latihan</h1>
          <p>Semua hasil tryout yang pernah kamu kerjakan</p>
        </div>

        ${history.length === 0 ? `
          <div class="card">
            <div class="empty-state">
              <div class="empty-icon">📊</div>
              <h3>Belum ada riwayat</h3>
              <p>Mulai tryout pertamamu untuk melihat riwayat di sini</p>
              <button class="btn btn-primary" onclick="App.navigate('dashboard')">🏠 Ke Dashboard</button>
            </div>
          </div>
        ` : `
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">📋 Semua Hasil (${history.length})</h2>
              <button class="btn btn-danger btn-sm" onclick="App.clearHistory()">🗑️ Hapus Semua</button>
            </div>
            <table class="history-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Bank Soal</th>
                  <th>TWK</th>
                  <th>TIU</th>
                  <th>TKP</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${history.map(h => {
                  const s = h.score;
                  const date = new Date(h.completedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
                  return `<tr>
                    <td>${date}</td>
                    <td>${h.bankName || '-'}</td>
                    <td class="score-cell ${s?.TWK?.passed ? 'passed' : 'failed'}">${s?.TWK?.score ?? '-'}</td>
                    <td class="score-cell ${s?.TIU?.passed ? 'passed' : 'failed'}">${s?.TIU?.score ?? '-'}</td>
                    <td class="score-cell ${s?.TKP?.passed ? 'passed' : 'failed'}">${s?.TKP?.score ?? '-'}</td>
                    <td class="score-cell ${s?.overall?.passed ? 'passed' : 'failed'}">${s?.overall?.totalScore ?? '-'}</td>
                    <td><span class="passing-badge ${s?.overall?.passed ? 'passed' : 'failed'}">${s?.overall?.passed ? '✓ Lulus' : '✕'}</span></td>
                    <td>
                      <div style="display:flex; gap:var(--space-2);">
                        <button class="btn btn-secondary btn-sm" onclick="App.navigate('result', {resultId:'${h.id}'})">Detail</button>
                        <button class="btn btn-danger btn-sm" onclick="App.deleteResult('${h.id}')">🗑️</button>
                      </div>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;
  }

  function deleteResult(id) {
    showConfirmModal('Hapus Hasil?', 'Hasil tryout ini akan dihapus permanen.', () => {
      Storage.deleteTryoutResult(id);
      showToast('Hasil dihapus', 'success');
      render();
    });
  }

  function clearHistory() {
    showConfirmModal('Hapus Semua Riwayat?', 'Semua hasil tryout akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.', () => {
      Storage.clearAllHistory();
      showToast('Semua riwayat dihapus', 'success');
      render();
    });
  }

  // ========================
  // CONFIRM MODAL
  // ========================
  function showConfirmModal(title, message, onConfirm) {
    let overlay = document.getElementById('modal-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'modal-overlay';
      overlay.className = 'modal-overlay';
      document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
      <div class="modal">
        <div class="modal-title">${title}</div>
        <div class="modal-body">${message}</div>
        <div class="modal-actions">
          <button class="btn btn-secondary" id="modal-cancel">Batal</button>
          <button class="btn btn-danger" id="modal-confirm">Ya, Lanjutkan</button>
        </div>
      </div>
    `;

    setTimeout(() => overlay.classList.add('active'), 10);

    const close = () => {
      overlay.classList.remove('active');
      setTimeout(() => overlay.remove(), 300);
    };

    overlay.querySelector('#modal-cancel').onclick = close;
    overlay.querySelector('#modal-confirm').onclick = () => {
      close();
      onConfirm();
    };
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
  }

  // --- Utilities ---
  function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // --- Init ---
  function init() {
    window.addEventListener('hashchange', handleRoute);
    handleRoute();
  }

  // Public API
  return {
    init, navigate, render, showToast,
    startTryoutFromDashboard, startTryoutFromBank,
    saveBank, deleteBank,
    selectAnswer, toggleFlagCurrent, confirmSubmit,
    deleteResult, clearHistory,
    _parsedQuestions: null
  };
})();

// Boot
document.addEventListener('DOMContentLoaded', App.init);
