/* ============================================================
   PROBLEM TRACKER — CRUD, Filter, Sort, localStorage
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  TrackerApp.init();
});

const TrackerApp = (() => {
  const STORAGE_KEY = 'problem-tracker-data';
  
  let problems = [];
  let editingId = null;
  let currentSort = { key: 'dateAdded', dir: 'desc' };
  let filters = { topic: '', difficulty: '', status: '', search: '' };
  
  const TOPICS = [
    'Arrays', 'Strings', 'Hash Map', 'Two Pointers', 'Sliding Window',
    'Stack', 'Queue', 'Linked List', 'Trees', 'Binary Search',
    'Graphs', 'BFS', 'DFS', 'Dynamic Programming', 'Greedy',
    'Backtracking', 'Heap', 'Trie', 'Sorting', 'Math', 'Bit Manipulation'
  ];
  
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);
  
  function init() {
    loadProblems();
    bindEvents();
    renderAll();
  }
  
  // ─── localStorage ───
  function loadProblems() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      problems = raw ? JSON.parse(raw) : [];
    } catch {
      problems = [];
    }
    if (problems.length === 0) seedSampleProblems();
  }
  
  function saveProblems() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(problems));
  }
  
  function seedSampleProblems() {
    const now = Date.now();
    problems = [
      { id: genId(), name: 'Two Sum', url: 'https://leetcode.com/problems/two-sum/', difficulty: 'easy', status: 'solved', topics: ['Arrays', 'Hash Map'], notes: 'Classic hashmap approach. O(n) time.', dateAdded: now - 86400000 * 10 },
      { id: genId(), name: 'Valid Parentheses', url: 'https://leetcode.com/problems/valid-parentheses/', difficulty: 'easy', status: 'solved', topics: ['Stack', 'Strings'], notes: 'Use stack to match pairs.', dateAdded: now - 86400000 * 9 },
      { id: genId(), name: 'Merge Two Sorted Lists', url: 'https://leetcode.com/problems/merge-two-sorted-lists/', difficulty: 'easy', status: 'solved', topics: ['Linked List'], notes: '', dateAdded: now - 86400000 * 8 },
      { id: genId(), name: 'Longest Substring Without Repeating Characters', url: 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', difficulty: 'medium', status: 'solved', topics: ['Sliding Window', 'Hash Map', 'Strings'], notes: 'Sliding window with a Set.', dateAdded: now - 86400000 * 7 },
      { id: genId(), name: 'Container With Most Water', url: 'https://leetcode.com/problems/container-with-most-water/', difficulty: 'medium', status: 'attempted', topics: ['Two Pointers', 'Arrays'], notes: 'Two pointer approach from both ends.', dateAdded: now - 86400000 * 6 },
      { id: genId(), name: 'Binary Tree Level Order Traversal', url: 'https://leetcode.com/problems/binary-tree-level-order-traversal/', difficulty: 'medium', status: 'solved', topics: ['Trees', 'BFS'], notes: 'BFS with queue. Track level sizes.', dateAdded: now - 86400000 * 5 },
      { id: genId(), name: 'Coin Change', url: 'https://leetcode.com/problems/coin-change/', difficulty: 'medium', status: 'attempted', topics: ['Dynamic Programming'], notes: 'Bottom-up DP. dp[i] = min coins for amount i.', dateAdded: now - 86400000 * 4 },
      { id: genId(), name: 'Number of Islands', url: 'https://leetcode.com/problems/number-of-islands/', difficulty: 'medium', status: 'todo', topics: ['Graphs', 'DFS', 'BFS'], notes: '', dateAdded: now - 86400000 * 3 },
      { id: genId(), name: 'Trapping Rain Water', url: 'https://leetcode.com/problems/trapping-rain-water/', difficulty: 'hard', status: 'todo', topics: ['Two Pointers', 'Stack', 'Dynamic Programming'], notes: '', dateAdded: now - 86400000 * 2 },
      { id: genId(), name: 'Median of Two Sorted Arrays', url: 'https://leetcode.com/problems/median-of-two-sorted-arrays/', difficulty: 'hard', status: 'todo', topics: ['Binary Search', 'Arrays'], notes: '', dateAdded: now - 86400000 },
    ];
    saveProblems();
  }
  
  // ─── Event Binding ───
  function bindEvents() {
    // Add problem button
    $('#btn-add-problem').addEventListener('click', () => openModal());
    
    // Modal close
    $('#modal-close').addEventListener('click', closeModal);
    $('#modal-overlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeModal();
    });
    
    // Modal form submit
    $('#problem-form').addEventListener('submit', handleFormSubmit);
    
    // Filters
    $('#filter-topic').addEventListener('change', (e) => {
      filters.topic = e.target.value;
      renderTable();
    });
    $('#filter-difficulty').addEventListener('change', (e) => {
      filters.difficulty = e.target.value;
      renderTable();
    });
    $('#filter-status').addEventListener('change', (e) => {
      filters.status = e.target.value;
      renderTable();
    });
    $('#filter-search').addEventListener('input', (e) => {
      filters.search = e.target.value.trim().toLowerCase();
      renderTable();
    });
    $('#filter-clear').addEventListener('click', clearFilters);
    
    // Tags input
    const tagsInput = $('#tags-input');
    tagsInput.addEventListener('keydown', handleTagInput);
    
    // Quick tags
    $('#quick-tags').addEventListener('click', (e) => {
      if (e.target.classList.contains('quick-tag')) {
        addTag(e.target.textContent);
      }
    });
    
    // Sort headers (delegated)
    $('thead').addEventListener('click', (e) => {
      const th = e.target.closest('th[data-sort]');
      if (th) handleSort(th.dataset.sort);
    });
    
    // Keyboard shortcut
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        openModal();
      }
    });
  }
  
  // ─── Render ───
  function renderAll() {
    renderStats();
    renderTable();
    populateTopicFilter();
  }
  
  function renderStats() {
    const total = problems.length;
    const solved = problems.filter(p => p.status === 'solved').length;
    const attempted = problems.filter(p => p.status === 'attempted').length;
    const todo = problems.filter(p => p.status === 'todo').length;
    
    $('#stat-total').textContent = total;
    $('#stat-solved').textContent = solved;
    $('#stat-attempted').textContent = attempted;
    $('#stat-todo').textContent = todo;
  }
  
  function renderTable() {
    const tbody = $('#problems-tbody');
    const footer = $('#table-footer-info');
    
    let filtered = getFilteredProblems();
    let sorted = getSortedProblems(filtered);
    
    if (sorted.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7">
            <div class="table-empty">
              <p>${problems.length === 0 ? 'No problems yet. Add your first one!' : 'No problems match your filters.'}</p>
            </div>
          </td>
        </tr>
      `;
      footer.textContent = `0 of ${problems.length} problems`;
      return;
    }
    
    tbody.innerHTML = sorted.map(p => `
      <tr data-id="${p.id}">
        <td>
          <span class="problem-name">${escapeHtml(p.name)}</span>
          ${p.url ? `<a href="${escapeHtml(p.url)}" target="_blank" rel="noopener" class="problem-url" title="Open on LeetCode">↗</a>` : ''}
        </td>
        <td>
          <span class="difficulty-badge ${p.difficulty}">${capitalize(p.difficulty)}</span>
        </td>
        <td>
          <span class="status-badge ${p.status}">
            <span class="status-dot"></span>
            ${capitalize(p.status)}
          </span>
        </td>
        <td class="col-tags">
          <div class="topic-tags">
            ${p.topics.slice(0, 3).map(t => `<span class="topic-tag-sm">${escapeHtml(t)}</span>`).join('')}
            ${p.topics.length > 3 ? `<span class="topic-tag-sm">+${p.topics.length - 3}</span>` : ''}
          </div>
        </td>
        <td class="col-date">${formatDateShort(p.dateAdded)}</td>
        <td>
          <div class="row-actions">
            <button class="row-action-btn" onclick="TrackerApp.editProblem('${p.id}')" title="Edit">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button class="row-action-btn danger" onclick="TrackerApp.deleteProblem('${p.id}')" title="Delete">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
              </svg>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
    
    footer.textContent = `${sorted.length} of ${problems.length} problems`;
    
    // Update sort header arrows
    updateSortHeaders();
  }
  
  function populateTopicFilter() {
    const select = $('#filter-topic');
    const existingTopics = new Set();
    problems.forEach(p => p.topics.forEach(t => existingTopics.add(t)));
    
    // Keep first "All Topics" option
    const options = ['<option value="">All Topics</option>'];
    [...existingTopics].sort().forEach(t => {
      options.push(`<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`);
    });
    select.innerHTML = options.join('');
  }
  
  // ─── Filter & Sort ───
  function getFilteredProblems() {
    return problems.filter(p => {
      if (filters.topic && !p.topics.includes(filters.topic)) return false;
      if (filters.difficulty && p.difficulty !== filters.difficulty) return false;
      if (filters.status && p.status !== filters.status) return false;
      if (filters.search && !p.name.toLowerCase().includes(filters.search) &&
          !p.topics.some(t => t.toLowerCase().includes(filters.search)) &&
          !(p.notes && p.notes.toLowerCase().includes(filters.search))) return false;
      return true;
    });
  }
  
  function getSortedProblems(list) {
    const { key, dir } = currentSort;
    const mult = dir === 'asc' ? 1 : -1;
    
    return [...list].sort((a, b) => {
      if (key === 'name') return mult * a.name.localeCompare(b.name);
      if (key === 'difficulty') {
        const order = { easy: 1, medium: 2, hard: 3 };
        return mult * (order[a.difficulty] - order[b.difficulty]);
      }
      if (key === 'status') {
        const order = { solved: 1, attempted: 2, todo: 3 };
        return mult * (order[a.status] - order[b.status]);
      }
      if (key === 'dateAdded') return mult * (a.dateAdded - b.dateAdded);
      return 0;
    });
  }
  
  function handleSort(key) {
    if (currentSort.key === key) {
      currentSort.dir = currentSort.dir === 'asc' ? 'desc' : 'asc';
    } else {
      currentSort = { key, dir: 'asc' };
    }
    renderTable();
  }
  
  function updateSortHeaders() {
    $$('th[data-sort]').forEach(th => {
      th.classList.remove('sort-active');
      const arrow = th.querySelector('.sort-arrow');
      if (arrow) arrow.textContent = '↕';
      
      if (th.dataset.sort === currentSort.key) {
        th.classList.add('sort-active');
        if (arrow) arrow.textContent = currentSort.dir === 'asc' ? '↑' : '↓';
      }
    });
  }
  
  function clearFilters() {
    filters = { topic: '', difficulty: '', status: '', search: '' };
    $('#filter-topic').value = '';
    $('#filter-difficulty').value = '';
    $('#filter-status').value = '';
    $('#filter-search').value = '';
    renderTable();
  }
  
  // ─── Modal ───
  function openModal(problem = null) {
    editingId = problem ? problem.id : null;
    const modal = $('#modal-overlay');
    const title = $('#modal-title');
    
    title.textContent = problem ? 'Edit Problem' : 'Add Problem';
    
    // Fill form
    $('#input-name').value = problem ? problem.name : '';
    $('#input-url').value = problem ? (problem.url || '') : '';
    $('#input-difficulty').value = problem ? problem.difficulty : 'easy';
    $('#input-status').value = problem ? problem.status : 'todo';
    $('#input-notes').value = problem ? (problem.notes || '') : '';
    
    // Tags
    currentTags = problem ? [...problem.topics] : [];
    renderTagChips();
    
    modal.classList.add('visible');
    setTimeout(() => $('#input-name').focus(), 100);
  }
  
  function closeModal() {
    $('#modal-overlay').classList.remove('visible');
    editingId = null;
    currentTags = [];
    $('#problem-form').reset();
    renderTagChips();
  }
  
  function handleFormSubmit(e) {
    e.preventDefault();
    
    const name = $('#input-name').value.trim();
    if (!name) return;
    
    const data = {
      name,
      url: $('#input-url').value.trim(),
      difficulty: $('#input-difficulty').value,
      status: $('#input-status').value,
      topics: [...currentTags],
      notes: $('#input-notes').value.trim(),
    };
    
    if (editingId) {
      // Update existing
      const idx = problems.findIndex(p => p.id === editingId);
      if (idx !== -1) {
        problems[idx] = { ...problems[idx], ...data };
      }
    } else {
      // Create new
      problems.unshift({
        id: genId(),
        ...data,
        dateAdded: Date.now(),
      });
    }
    
    saveProblems();
    closeModal();
    renderAll();
  }
  
  // ─── Tags ───
  let currentTags = [];
  
  function handleTagInput(e) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const val = e.target.value.trim().replace(/,/g, '');
      if (val) addTag(val);
      e.target.value = '';
    }
    if (e.key === 'Backspace' && e.target.value === '' && currentTags.length > 0) {
      currentTags.pop();
      renderTagChips();
    }
  }
  
  function addTag(tag) {
    const normalized = tag.trim();
    if (normalized && !currentTags.includes(normalized)) {
      currentTags.push(normalized);
      renderTagChips();
      const input = $('#tags-input');
      if (input) input.value = '';
    }
  }
  
  function removeTag(index) {
    currentTags.splice(index, 1);
    renderTagChips();
  }
  
  function renderTagChips() {
    const wrapper = $('#tags-wrapper');
    const input = wrapper.querySelector('.tags-input');
    
    // Remove old chips
    wrapper.querySelectorAll('.tag-chip').forEach(c => c.remove());
    
    // Insert new chips before the input
    currentTags.forEach((tag, i) => {
      const chip = document.createElement('span');
      chip.className = 'tag-chip';
      chip.innerHTML = `${escapeHtml(tag)}<span class="tag-remove" data-index="${i}">×</span>`;
      wrapper.insertBefore(chip, input);
    });
    
    // Bind remove events
    wrapper.querySelectorAll('.tag-remove').forEach(btn => {
      btn.addEventListener('click', () => removeTag(parseInt(btn.dataset.index)));
    });
  }
  
  // ─── CRUD ───
  function editProblem(id) {
    const problem = problems.find(p => p.id === id);
    if (problem) openModal(problem);
  }
  
  function deleteProblem(id) {
    const problem = problems.find(p => p.id === id);
    if (!problem) return;
    if (!confirm(`Delete "${problem.name}"?`)) return;
    
    problems = problems.filter(p => p.id !== id);
    saveProblems();
    renderAll();
  }
  
  // ─── Utilities ───
  function genId() {
    return 't_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 6);
  }
  
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
  
  function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }
  
  function formatDateShort(ts) {
    const d = new Date(ts);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  
  // Expose for inline onclick handlers
  return { init, editProblem, deleteProblem };
})();
