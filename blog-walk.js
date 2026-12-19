(function(){

  /* ------------------------------------------------------------------
     CONFIG
  ------------------------------------------------------------------ */
  const CSV_PATH = 'data/topic-f/posts.csv';

  const STEP_MIN = 90;
  const STEP_MAX = 150;
  const MARGIN   = 60;
  const TURN_RANGE = Math.PI * 0.85; // how sharply the walk can turn each step

  const stage  = document.getElementById('walkStage');
  const canvas = document.getElementById('walkCanvas');
  const svg    = document.getElementById('walkLines');

  const overlay   = document.getElementById('blogModalOverlay');
  const modalTitle = document.getElementById('blogModalTitle');
  const modalBody  = document.getElementById('blogModalBody');
  const modalClose = document.getElementById('blogModalClose');

  /* ------------------------------------------------------------------
     0) tiny dependency-free CSV parser (handles quoted fields, commas,
        and embedded blank-line-separated paragraphs within a field)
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
     1) load the sample data, then build the walk once it's in
  ------------------------------------------------------------------ */
  fetch(CSV_PATH)
    .then(res => {
      if(!res.ok) throw new Error('CSV not found: ' + CSV_PATH);
      return res.text();
    })
    .then(text => {
      const posts = rowsToObjects(parseCSV(text)).map(row => ({
        title: row.title,
        body: row.body.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
      }));

      if(posts.length === 0){
        stage.innerHTML = '<p style="padding:2rem;font-family:var(--font-ui);color:var(--color-ink-soft);">No posts found in the CSV.</p>';
        return;
      }

      initWalk(posts);
    })
    .catch(err => {
      stage.innerHTML = `<p style="padding:2rem;font-family:var(--font-ui);color:var(--color-ink-soft);">
        Couldn't load the blog data (${err.message}). This page needs to be served over
        http(s) — e.g. <code>python3 -m http.server</code> — rather than opened directly as a file.
      </p>`;
    });

  /* ------------------------------------------------------------------
     2) generate a bounded random walk — wanders naturally, but steers
        back toward center whenever it nears the edge of the stage
  ------------------------------------------------------------------ */
  function generateWalk(n, width, height){
    const points = [];
    let x = width * 0.5;
    let y = height * 0.5;
    let angle = Math.random() * Math.PI * 2;
    points.push({ x, y });

    for(let i = 1; i < n; i++){
      angle += (Math.random() - 0.5) * TURN_RANGE;
      let step = STEP_MIN + Math.random() * (STEP_MAX - STEP_MIN);
      let nx = x + Math.cos(angle) * step;
      let ny = y + Math.sin(angle) * step;

      if(nx < MARGIN || nx > width - MARGIN || ny < MARGIN || ny > height - MARGIN){
        angle = Math.atan2((height/2) - y, (width/2) - x) + (Math.random() - 0.5) * 0.7;
        step = STEP_MIN + Math.random() * (STEP_MAX - STEP_MIN);
        nx = x + Math.cos(angle) * step;
        ny = y + Math.sin(angle) * step;
        nx = Math.max(MARGIN, Math.min(width - MARGIN, nx));
        ny = Math.max(MARGIN, Math.min(height - MARGIN, ny));
      }

      points.push({ x: nx, y: ny });
      x = nx; y = ny;
    }
    return points;
  }

  /* ------------------------------------------------------------------
     3) render + wire up interactions, once the posts are loaded
  ------------------------------------------------------------------ */
  function initWalk(POSTS){

    function render(){
      canvas.querySelectorAll('.walk-node, .walk-label').forEach(el => el.remove());
      svg.innerHTML = '';

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const points = generateWalk(POSTS.length, w, h);

      points.slice(0, -1).forEach((p, i) => {
        const next = points[i+1];
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', p.x); line.setAttribute('y1', p.y);
        line.setAttribute('x2', next.x); line.setAttribute('y2', next.y);
        svg.appendChild(line);
      });

      points.forEach((p, i) => {
        const paletteIndex = 1 + (i % 6);
        const node = document.createElement('div');
        node.className = 'walk-node';
        node.style.left = p.x + 'px';
        node.style.top  = p.y + 'px';
        node.style.background =
          `radial-gradient(circle at 32% 28%, var(--color-node-${paletteIndex}-light), var(--color-node-${paletteIndex}))`;
        node.tabIndex = 0;
        node.setAttribute('role', 'button');
        node.setAttribute('aria-label', POSTS[i].title);

        const label = document.createElement('span');
        label.className = 'walk-label';
        label.textContent = POSTS[i].title;

        node.addEventListener('click', () => openPost(POSTS[i]));
        node.addEventListener('keydown', (e) => {
          if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); openPost(POSTS[i]); }
        });

        canvas.appendChild(node);
        canvas.appendChild(label);
        label.style.left = p.x + 'px';
        label.style.top  = p.y + 15 + 'px';
      });
    }

    render();
    window.addEventListener('resize', render);

    /* -- click a node -> open its post in the 3/4-page modal -- */
    function openPost(post){
      modalTitle.textContent = post.title;

      const key = 'sphere-line:blog:' + post.title;
      let html = post.body.map(p => `<p>${p}</p>`).join('');
      try{
        const saved = localStorage.getItem(key);
        if(saved !== null) html = saved;
      }catch(e){}
      modalBody.innerHTML = html;

      modalBody.oninput = () => {
        try{ localStorage.setItem(key, modalBody.innerHTML); }catch(e){}
      };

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
