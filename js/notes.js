/* ============================================================
   NOTES APP — CRUD, [[Link]] Parsing, Graph View, localStorage
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  NotesApp.init();
});

const NotesApp = (() => {
  const STORAGE_KEY = 'linked-notes-data';
  
  let notes = [];
  let activeNoteId = null;
  let graphVisible = false;
  let graphAnimId = null;
  
  // ─── DOM Refs ───
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);
  
  // ─── Init ───
  function init() {
    loadNotes();
    bindEvents();
    renderNoteList();
    updateNoteCount();
    
    // Select first note if exists
    if (notes.length > 0) {
      selectNote(notes[0].id);
    } else {
      showEmptyEditor();
    }
  }
  
  // ─── localStorage ───
  function loadNotes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      notes = raw ? JSON.parse(raw) : [];
    } catch {
      notes = [];
    }
    // Seed with sample notes if empty
    if (notes.length === 0) {
      seedSampleNotes();
    }
  }
  
  function saveNotes() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  }
  
  function seedSampleNotes() {
    const now = new Date().toISOString();
    notes = [
      {
        id: genId(),
        title: 'Welcome to Linked Notes',
        content: 'This is your personal knowledge base. Create notes and link them together using [[double brackets]].\n\nTry linking to [[Machine Learning Basics]] or [[Neural Networks]] to see how connections work.\n\nUse the graph view (node icon) to visualize your note connections.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: genId(),
        title: 'Machine Learning Basics',
        content: 'Machine Learning is a subset of AI that enables systems to learn from data.\n\nKey concepts:\n- Supervised Learning\n- Unsupervised Learning\n- Reinforcement Learning\n\nRelated: [[Neural Networks]] are a core technique used in modern ML.\n\nSee also: [[Welcome to Linked Notes]]',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: genId(),
        title: 'Neural Networks',
        content: 'Neural Networks are computing systems inspired by biological neural networks.\n\nArchitectures:\n- Feedforward (MLP)\n- Convolutional (CNN)\n- Recurrent (RNN/LSTM)\n- Transformer\n\nFoundation of [[Machine Learning Basics]] and modern deep learning.\n\nApplications: NLP, Computer Vision, Generative AI.',
        createdAt: now,
        updatedAt: now,
      },
    ];
    saveNotes();
  }
  
  // ─── Event Binding ───
  function bindEvents() {
    // New note
    $('#btn-new-note').addEventListener('click', createNewNote);
    
    // Search
    $('#note-search').addEventListener('input', (e) => {
      renderNoteList(e.target.value.trim().toLowerCase());
    });
    
    // Graph toggle
    $('#btn-graph-toggle').addEventListener('click', toggleGraph);
    $('#btn-close-graph').addEventListener('click', toggleGraph);
    
    // Delete note
    $('#btn-delete-note').addEventListener('click', deleteActiveNote);
    
    // Auto-save on edit
    $('#editor-title').addEventListener('input', handleEditorChange);
    $('#editor-body').addEventListener('input', handleEditorChange);
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        createNewNote();
      }
      if (e.key === 'Escape' && graphVisible) {
        toggleGraph();
      }
    });
    
    // Mobile sidebar collapse
    const collapseBtn = $('#sidebar-collapse');
    if (collapseBtn) {
      collapseBtn.addEventListener('click', () => {
        $('.notes-sidebar').classList.toggle('collapsed');
        collapseBtn.textContent = 
          $('.notes-sidebar').classList.contains('collapsed') ? '▼ Show Notes' : '▲ Collapse';
      });
    }

    // Tab key in textarea: insert spaces instead of changing focus
    $('#editor-body').addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const ta = e.target;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        ta.value = ta.value.substring(0, start) + '  ' + ta.value.substring(end);
        ta.selectionStart = ta.selectionEnd = start + 2;
        handleEditorChange();
      }
    });
  }
  
  // ─── CRUD Operations ───
  function createNewNote() {
    const note = {
      id: genId(),
      title: 'Untitled Note',
      content: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    notes.unshift(note);
    saveNotes();
    renderNoteList();
    selectNote(note.id);
    updateNoteCount();
    
    // Focus title for immediate editing
    setTimeout(() => {
      const titleEl = $('#editor-title');
      if (titleEl) {
        titleEl.focus();
        titleEl.select();
      }
    }, 50);
  }
  
  function deleteActiveNote() {
    if (!activeNoteId) return;
    
    const note = getNoteById(activeNoteId);
    if (!note) return;
    
    // Confirm deletion
    if (!confirm(`Delete "${note.title}"? This cannot be undone.`)) return;
    
    notes = notes.filter(n => n.id !== activeNoteId);
    saveNotes();
    activeNoteId = null;
    
    renderNoteList();
    updateNoteCount();
    
    if (notes.length > 0) {
      selectNote(notes[0].id);
    } else {
      showEmptyEditor();
    }
  }
  
  function handleEditorChange() {
    if (!activeNoteId) return;
    
    const note = getNoteById(activeNoteId);
    if (!note) return;
    
    const newTitle = $('#editor-title').value.trim() || 'Untitled Note';
    const newContent = $('#editor-body').value;
    
    note.title = newTitle;
    note.content = newContent;
    note.updatedAt = new Date().toISOString();
    
    saveNotes();
    
    // Update sidebar item without full re-render
    const listItem = document.querySelector(`.note-list-item[data-id="${activeNoteId}"]`);
    if (listItem) {
      listItem.querySelector('.note-item-title').textContent = newTitle;
      listItem.querySelector('.note-item-preview').textContent = getPreview(newContent);
      const linkCount = parseLinks(newContent).length;
      listItem.querySelector('.link-count').textContent = `${linkCount} links`;
    }
    
    // Update backlinks
    renderBacklinks(note);
    
    // Update toolbar info
    updateToolbarInfo(note);
  }
  
  // ─── Selection & Rendering ───
  function selectNote(id) {
    activeNoteId = id;
    const note = getNoteById(id);
    if (!note) return;
    
    // Update sidebar active state
    $$('.note-list-item').forEach(el => el.classList.remove('active'));
    const activeItem = document.querySelector(`.note-list-item[data-id="${id}"]`);
    if (activeItem) activeItem.classList.add('active');
    
    // Show editor
    showEditor(note);
  }
  
  function showEditor(note) {
    const editorPane = $('.notes-editor');
    editorPane.innerHTML = `
      <div class="editor-toolbar">
        <div class="editor-toolbar-left">
          <span id="toolbar-date">${formatDate(note.updatedAt)}</span>
          <span>·</span>
          <span id="toolbar-words">${wordCount(note.content)} words</span>
        </div>
        <div class="editor-toolbar-right">
          <button class="btn-icon danger" id="btn-delete-note" title="Delete note">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
            </svg>
          </button>
        </div>
      </div>
      <div class="editor-content">
        <input type="text" class="editor-title" id="editor-title" value="${escapeHtml(note.title)}" placeholder="Note title..." spellcheck="false">
        <textarea class="editor-body" id="editor-body" placeholder="Start writing... Use [[double brackets]] to link to other notes.">${escapeHtml(note.content)}</textarea>
      </div>
      <div class="backlinks-section" id="backlinks-section"></div>
    `;
    
    // Rebind events
    $('#btn-delete-note').addEventListener('click', deleteActiveNote);
    $('#editor-title').addEventListener('input', handleEditorChange);
    $('#editor-body').addEventListener('input', handleEditorChange);
    $('#editor-body').addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const ta = e.target;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        ta.value = ta.value.substring(0, start) + '  ' + ta.value.substring(end);
        ta.selectionStart = ta.selectionEnd = start + 2;
        handleEditorChange();
      }
    });
    
    // Render backlinks
    renderBacklinks(note);
  }
  
  function showEmptyEditor() {
    const editorPane = $('.notes-editor');
    editorPane.innerHTML = `
      <div class="editor-empty">
        <h3>No note selected</h3>
        <p>Select a note from the sidebar or create a new one to get started.</p>
        <p style="margin-top: var(--sp-2);"><kbd>Ctrl</kbd> + <kbd>N</kbd> to create a new note</p>
      </div>
    `;
  }
  
  function renderNoteList(searchQuery = '') {
    const list = $('#note-list');
    
    let filtered = notes;
    if (searchQuery) {
      filtered = notes.filter(n => 
        n.title.toLowerCase().includes(searchQuery) || 
        n.content.toLowerCase().includes(searchQuery)
      );
    }
    
    if (filtered.length === 0) {
      list.innerHTML = `
        <div class="note-list-empty">
          <p>${searchQuery ? 'No notes match your search.' : 'No notes yet. Create one!'}</p>
        </div>
      `;
      return;
    }
    
    list.innerHTML = filtered.map(note => {
      const links = parseLinks(note.content);
      return `
        <div class="note-list-item ${note.id === activeNoteId ? 'active' : ''}" data-id="${note.id}">
          <div class="note-item-title">${escapeHtml(note.title)}</div>
          <div class="note-item-preview">${escapeHtml(getPreview(note.content))}</div>
          <div class="note-item-meta">
            <span>${formatDateShort(note.updatedAt)}</span>
            <span>·</span>
            <span class="link-count">${links.length} links</span>
          </div>
        </div>
      `;
    }).join('');
    
    // Bind click events
    $$('.note-list-item').forEach(item => {
      item.addEventListener('click', () => {
        selectNote(item.dataset.id);
        // On mobile, collapse sidebar after selection
        if (window.innerWidth <= 768) {
          $('.notes-sidebar').classList.add('collapsed');
          const collapseBtn = $('#sidebar-collapse');
          if (collapseBtn) collapseBtn.textContent = '▼ Show Notes';
        }
      });
    });
  }
  
  function renderBacklinks(note) {
    const section = $('#backlinks-section');
    if (!section) return;
    
    const backlinks = getBacklinks(note.title);
    
    if (backlinks.length === 0) {
      section.innerHTML = `
        <div class="backlinks-header">
          ← Backlinks <span class="backlink-count">0</span>
        </div>
        <p class="no-backlinks">No other notes link to this one yet.</p>
      `;
      return;
    }
    
    section.innerHTML = `
      <div class="backlinks-header">
        ← Backlinks <span class="backlink-count">${backlinks.length}</span>
      </div>
      ${backlinks.map(bl => `
        <div class="backlink-item" data-id="${bl.id}">
          <span class="backlink-icon">↩</span>
          <span class="backlink-title">${escapeHtml(bl.title)}</span>
        </div>
      `).join('')}
    `;
    
    // Bind backlink clicks
    section.querySelectorAll('.backlink-item').forEach(item => {
      item.addEventListener('click', () => {
        selectNote(item.dataset.id);
        renderNoteList($('#note-search').value.trim().toLowerCase());
      });
    });
  }
  
  function updateToolbarInfo(note) {
    const dateEl = $('#toolbar-date');
    const wordsEl = $('#toolbar-words');
    if (dateEl) dateEl.textContent = formatDate(note.updatedAt);
    if (wordsEl) wordsEl.textContent = `${wordCount(note.content)} words`;
  }
  
  function updateNoteCount() {
    const countEl = $('#note-count');
    if (countEl) countEl.textContent = notes.length;
  }
  
  // ─── [[Link]] Parsing ───
  function parseLinks(content) {
    const regex = /\[\[([^\]]+)\]\]/g;
    const links = [];
    let match;
    while ((match = regex.exec(content)) !== null) {
      links.push(match[1].trim());
    }
    return [...new Set(links)]; // deduplicate
  }
  
  function getBacklinks(title) {
    return notes.filter(n => {
      if (n.title === title) return false;
      const links = parseLinks(n.content);
      return links.some(link => link.toLowerCase() === title.toLowerCase());
    });
  }
  
  function buildGraph() {
    // Build nodes and edges from all notes
    const nodes = notes.map(n => ({
      id: n.id,
      title: n.title,
      linkCount: parseLinks(n.content).length + getBacklinks(n.title).length,
    }));
    
    const edges = [];
    const edgeSet = new Set();
    
    notes.forEach(note => {
      const links = parseLinks(note.content);
      links.forEach(linkTitle => {
        const target = notes.find(n => n.title.toLowerCase() === linkTitle.toLowerCase());
        if (target) {
          const edgeKey = [note.id, target.id].sort().join('-');
          if (!edgeSet.has(edgeKey)) {
            edgeSet.add(edgeKey);
            edges.push({ source: note.id, target: target.id });
          }
        }
      });
    });
    
    return { nodes, edges };
  }
  
  // ─── Graph View ───
  function toggleGraph() {
    const overlay = $('#graph-overlay');
    graphVisible = !graphVisible;
    
    if (graphVisible) {
      overlay.classList.add('visible');
      $('#btn-graph-toggle').classList.add('active');
      renderGraph();
    } else {
      overlay.classList.remove('visible');
      $('#btn-graph-toggle').classList.remove('active');
      if (graphAnimId) {
        cancelAnimationFrame(graphAnimId);
        graphAnimId = null;
      }
    }
  }
  
  function renderGraph() {
    const canvas = $('#graph-canvas');
    const container = $('.graph-container');
    if (!canvas || !container) return;
    
    const ctx = canvas.getContext('2d');
    const { nodes: rawNodes, edges } = buildGraph();
    
    if (rawNodes.length === 0) {
      container.innerHTML = `
        <div class="graph-empty">
          <p>No notes to visualize. Create some notes first!</p>
        </div>
      `;
      return;
    }
    
    // Set canvas size
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    
    const W = rect.width;
    const H = rect.height;
    
    // Initialize node positions
    const graphNodes = rawNodes.map((n, i) => {
      const angle = (2 * Math.PI * i) / rawNodes.length;
      const radius = Math.min(W, H) * 0.25;
      return {
        ...n,
        x: W / 2 + Math.cos(angle) * radius + (Math.random() - 0.5) * 50,
        y: H / 2 + Math.sin(angle) * radius + (Math.random() - 0.5) * 50,
        vx: 0,
        vy: 0,
        radius: Math.max(6, Math.min(14, 6 + n.linkCount * 2)),
      };
    });
    
    const nodeMap = {};
    graphNodes.forEach(n => { nodeMap[n.id] = n; });
    
    // Drag state
    let dragNode = null;
    let mouseX = 0, mouseY = 0;
    let hoveredNode = null;
    
    canvas.addEventListener('mousedown', (e) => {
      const { x, y } = getCanvasPos(e);
      dragNode = findNodeAt(x, y);
    });
    
    canvas.addEventListener('mousemove', (e) => {
      const { x, y } = getCanvasPos(e);
      mouseX = x;
      mouseY = y;
      if (dragNode) {
        dragNode.x = x;
        dragNode.y = y;
        dragNode.vx = 0;
        dragNode.vy = 0;
      }
      hoveredNode = findNodeAt(x, y);
      canvas.style.cursor = hoveredNode ? 'pointer' : 'grab';
    });
    
    canvas.addEventListener('mouseup', () => {
      if (dragNode) {
        dragNode = null;
      }
    });
    
    canvas.addEventListener('click', (e) => {
      const { x, y } = getCanvasPos(e);
      const node = findNodeAt(x, y);
      if (node && !dragNode) {
        selectNote(node.id);
        renderNoteList($('#note-search').value.trim().toLowerCase());
        toggleGraph();
      }
    });
    
    function getCanvasPos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    
    function findNodeAt(x, y) {
      for (let i = graphNodes.length - 1; i >= 0; i--) {
        const n = graphNodes[i];
        const dx = n.x - x, dy = n.y - y;
        if (Math.sqrt(dx * dx + dy * dy) < n.radius + 6) return n;
      }
      return null;
    }
    
    // Physics simulation
    function simulate() {
      const damping = 0.85;
      const repulsion = 1200;
      const attraction = 0.008;
      const centerForce = 0.002;
      
      // Repulsion between all nodes
      for (let i = 0; i < graphNodes.length; i++) {
        for (let j = i + 1; j < graphNodes.length; j++) {
          const a = graphNodes[i], b = graphNodes[j];
          let dx = a.x - b.x, dy = a.y - b.y;
          let dist = Math.sqrt(dx * dx + dy * dy) || 1;
          let force = repulsion / (dist * dist);
          let fx = (dx / dist) * force;
          let fy = (dy / dist) * force;
          
          if (a !== dragNode) { a.vx += fx; a.vy += fy; }
          if (b !== dragNode) { b.vx -= fx; b.vy -= fy; }
        }
      }
      
      // Attraction along edges
      edges.forEach(e => {
        const a = nodeMap[e.source], b = nodeMap[e.target];
        if (!a || !b) return;
        let dx = b.x - a.x, dy = b.y - a.y;
        let dist = Math.sqrt(dx * dx + dy * dy) || 1;
        let force = (dist - 120) * attraction;
        let fx = (dx / dist) * force;
        let fy = (dy / dist) * force;
        
        if (a !== dragNode) { a.vx += fx; a.vy += fy; }
        if (b !== dragNode) { b.vx -= fx; b.vy -= fy; }
      });
      
      // Center gravity
      graphNodes.forEach(n => {
        if (n === dragNode) return;
        n.vx += (W / 2 - n.x) * centerForce;
        n.vy += (H / 2 - n.y) * centerForce;
      });
      
      // Apply velocity
      graphNodes.forEach(n => {
        if (n === dragNode) return;
        n.vx *= damping;
        n.vy *= damping;
        n.x += n.vx;
        n.y += n.vy;
        
        // Keep in bounds
        const pad = 30;
        n.x = Math.max(pad, Math.min(W - pad, n.x));
        n.y = Math.max(pad, Math.min(H - pad, n.y));
      });
    }
    
    // Render loop
    function draw() {
      simulate();
      ctx.clearRect(0, 0, W, H);
      
      // Draw edges
      edges.forEach(e => {
        const a = nodeMap[e.source], b = nodeMap[e.target];
        if (!a || !b) return;
        
        const isHighlighted = hoveredNode && (hoveredNode.id === a.id || hoveredNode.id === b.id);
        
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = isHighlighted 
          ? 'rgba(129, 140, 248, 0.5)' 
          : 'rgba(129, 140, 248, 0.15)';
        ctx.lineWidth = isHighlighted ? 2 : 1;
        ctx.stroke();
      });
      
      // Draw nodes
      graphNodes.forEach(n => {
        const isHovered = hoveredNode === n;
        const isActive = n.id === activeNoteId;
        
        // Glow
        if (isHovered || isActive) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.radius + 8, 0, Math.PI * 2);
          ctx.fillStyle = isActive 
            ? 'rgba(244, 114, 182, 0.15)' 
            : 'rgba(129, 140, 248, 0.15)';
          ctx.fill();
        }
        
        // Node circle
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        
        if (isActive) {
          ctx.fillStyle = '#f472b6';
        } else if (isHovered) {
          ctx.fillStyle = '#818cf8';
        } else {
          ctx.fillStyle = 'rgba(129, 140, 248, 0.6)';
        }
        ctx.fill();
        
        // Border
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.strokeStyle = isActive ? '#f472b6' : 'rgba(129, 140, 248, 0.3)';
        ctx.lineWidth = isHovered || isActive ? 2 : 1;
        ctx.stroke();
        
        // Label
        ctx.font = `${isHovered || isActive ? '600' : '500'} 12px 'Inter', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = isHovered || isActive ? '#f0f0f5' : '#a1a1aa';
        
        const label = n.title.length > 20 ? n.title.substring(0, 18) + '…' : n.title;
        ctx.fillText(label, n.x, n.y + n.radius + 6);
      });
      
      graphAnimId = requestAnimationFrame(draw);
    }
    
    draw();
    
    // Handle resize
    const resizeObserver = new ResizeObserver(() => {
      if (!graphVisible) return;
      const newRect = container.getBoundingClientRect();
      canvas.width = newRect.width * window.devicePixelRatio;
      canvas.height = newRect.height * window.devicePixelRatio;
      canvas.style.width = newRect.width + 'px';
      canvas.style.height = newRect.height + 'px';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    });
    resizeObserver.observe(container);
  }
  
  // ─── Utilities ───
  function genId() {
    return 'n_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 6);
  }
  
  function getNoteById(id) {
    return notes.find(n => n.id === id);
  }
  
  function getPreview(content) {
    if (!content) return 'Empty note';
    // Remove [[links]] for preview
    const clean = content.replace(/\[\[([^\]]+)\]\]/g, '$1');
    return clean.substring(0, 80).replace(/\n/g, ' ');
  }
  
  function wordCount(text) {
    if (!text || !text.trim()) return 0;
    return text.trim().split(/\s+/).length;
  }
  
  function formatDate(isoStr) {
    const d = new Date(isoStr);
    return d.toLocaleDateString('en-US', { 
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }
  
  function formatDateShort(isoStr) {
    const d = new Date(isoStr);
    const now = new Date();
    const diffMs = now - d;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHrs = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHrs < 24) return `${diffHrs}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
  
  return { init };
})();
