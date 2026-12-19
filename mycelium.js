(function(){

  /* ------------------------------------------------------------------
     CONFIG
  ------------------------------------------------------------------ */
  const CSV_PATH = 'data/topic-g/books.csv';

  const INITIAL_BRANCHES = 7;   // how many branches leave the root
  const FORK_PROBABILITY = 0.32; // chance a growing tip splits into two
  const STEP_TAPER = 0.945;     // each step shrinks by this factor
  const MIN_STEP = 12;
  const MARGIN = 40;
  const WIGGLE = 0.5;           // radians of random jitter per step

  const stage  = document.getElementById('myceliumStage');
  const canvas = document.getElementById('myceliumCanvas');
  const svg    = document.getElementById('myceliumLines');

  const overlay = document.getElementById('bookModalOverlay');
  const modalTitle  = document.getElementById('bookModalTitle');
  const modalAuthor = document.getElementById('bookModalAuthor');
  const modalClose  = document.getElementById('bookModalClose');

  /* ------------------------------------------------------------------
     0) tiny dependency-free CSV parser
  ------------------------------------------------------------------ */
  function parseCSV(text){
    const rows = [];
    let row = [], field = '', inQuotes = false;
    for(let i=0; i<text.length; i++){
      const c = text[i];
      if(inQuotes){
        if(c === '"'){
          if(text[i+1] === '"'){ field += '"'; i++; }
          else inQuotes = false;
        } else field += c;
      } else {
        if(c === '"') inQuotes = true;
        else if(c === ','){ row.push(field); field = ''; }
        else if(c === '\n' || c === '\r'){
          if(c === '\r' && text[i+1] === '\n') i++;
          row.push(field); field = '';
          if(row.length > 1 || row[0] !== '') rows.push(row);
          row = [];
        } else field += c;
      }
    }
    if(field.length > 0 || row.length > 0){ row.push(field); rows.push(row); }
    return rows;
  }

  function rowsToObjects(rows){
    const header = rows[0].map(h => h.trim().toLowerCase());
    return rows.slice(1).filter(r => r.some(c => c.trim() !== '')).map(r => {
      const obj = {};
      header.forEach((h, i) => { obj[h] = (r[i] || '').trim(); });
      return obj;
    });
  }

  /* ------------------------------------------------------------------
     1) load the books, then grow the structure to fit however many there are
  ------------------------------------------------------------------ */
  fetch(CSV_PATH)
    .then(res => {
      if(!res.ok) throw new Error('CSV not found: ' + CSV_PATH);
      return res.text();
    })
    .then(text => {
      const books = rowsToObjects(parseCSV(text));
      if(books.length === 0){
        stage.innerHTML = '<p style="padding:2rem;font-family:var(--font-ui);color:var(--color-ink-soft);">No books found in the CSV.</p>';
        return;
      }
      initMycelium(books);
    })
    .catch(err => {
      stage.innerHTML = `<p style="padding:2rem;font-family:var(--font-ui);color:var(--color-ink-soft);">
        Couldn't load the book data (${err.message}). This page needs to be served over
        http(s) — e.g. <code>python3 -m http.server</code> — rather than opened directly as a file.
      </p>`;
    });

  /* ------------------------------------------------------------------
     2) grow a branching structure — root has no book, every other
        node consumes one row from the CSV as it's created
  ------------------------------------------------------------------ */
  function growMycelium(targetCount, width, height){
    const cx = width / 2, cy = height / 2;
    const nodes = [{ x: cx, y: cy, isRoot: true }];
    const edges = [];

    const queue = [];
    for(let i = 0; i < INITIAL_BRANCHES; i++){
      const angle = (i / INITIAL_BRANCHES) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      queue.push({
        x: cx, y: cy, angle,
        parentIndex: 0,
        step: Math.min(width, height) * 0.1
      });
    }

    while(queue.length > 0 && nodes.length <= targetCount){
      const tip = queue.shift();
      const angle = tip.angle + (Math.random() - 0.5) * WIGGLE;
      const step = tip.step;
      const nx = tip.x + Math.cos(angle) * step;
      const ny = tip.y + Math.sin(angle) * step;

      if(nx < MARGIN || nx > width - MARGIN || ny < MARGIN || ny > height - MARGIN || step < MIN_STEP){
        continue; // this tip dies off — out of bounds or petered out
      }

      const index = nodes.length;
      nodes.push({ x: nx, y: ny, isRoot: false });
      edges.push([tip.parentIndex, index]);

      if(nodes.length > targetCount) break;

      const nextStep = step * STEP_TAPER;
      queue.push({ x: nx, y: ny, angle, parentIndex: index, step: nextStep });

      if(Math.random() < FORK_PROBABILITY){
        const forkAngle = angle + (Math.random() < 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.55);
        queue.push({ x: nx, y: ny, angle: forkAngle, parentIndex: index, step: nextStep });
      }
    }

    return { nodes, edges };
  }

  /* ------------------------------------------------------------------
     3) render + wire up interactions
  ------------------------------------------------------------------ */
  function initMycelium(books){

    function render(){
      canvas.querySelectorAll('.mycelium-node').forEach(el => el.remove());
      svg.innerHTML = '';

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const { nodes, edges } = growMycelium(books.length, w, h);

      edges.forEach(([a, b]) => {
        const na = nodes[a], nb = nodes[b];
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', na.x); line.setAttribute('y1', na.y);
        line.setAttribute('x2', nb.x); line.setAttribute('y2', nb.y);
        svg.appendChild(line);
      });

      let bookIndex = 0;
      nodes.forEach((n) => {
        const el = document.createElement('div');
        el.style.left = n.x + 'px';
        el.style.top  = n.y + 'px';

        if(n.isRoot){
          el.className = 'mycelium-node root';
          el.style.width = '10px';
          el.style.height = '10px';
        } else {
          const book = books[bookIndex % books.length];
          bookIndex++;
          const paletteIndex = 1 + (bookIndex % 6);
          el.className = 'mycelium-node';
          el.style.width = '13px';
          el.style.height = '13px';
          el.style.background =
            `radial-gradient(circle at 32% 28%, var(--color-node-${paletteIndex}-light), var(--color-node-${paletteIndex}))`;
          el.tabIndex = 0;
          el.setAttribute('role', 'button');
          el.setAttribute('aria-label', book.title + ' by ' + book.author);
          el.addEventListener('click', () => openBook(book));
          el.addEventListener('keydown', (e) => {
            if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); openBook(book); }
          });
        }

        canvas.appendChild(el);
      });
    }

    render();
    window.addEventListener('resize', render);

    function openBook(book){
      modalTitle.textContent = book.title;
      modalAuthor.textContent = book.author;
      overlay.classList.add('open');
    }

    function closeModal(){
      overlay.classList.remove('open');
    }

    modalClose.addEventListener('click', closeModal);
    overlay.addEventListener('click', (e) => { if(e.target === overlay) closeModal(); });
    document.addEventListener('keydown', (e) => { if(e.key === 'Escape') closeModal(); });
  }

})();
