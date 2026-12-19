(function(){

  /* ------------------------------------------------------------------
     CONFIG
  ------------------------------------------------------------------ */
  const CSV_PATH = 'data/topic-e/events.csv';

  const ANGLE_STEP_DEG = 15;   // degrees between adjacent nodes along the arc
  const VISIBLE_RANGE  = 6;    // render current index ± this many, rest hidden
  const CENTER_R  = 32;        // px radius of the current (biggest) node
  const CENTER_BOOST = 1.6;    // how much bigger the current node is vs. the taper
  const STEP_R    = 4;         // px shrink per step away from center
  const MIN_R     = 9;
  const SCROLL_INTERVAL_MS = 650;

  const stage   = document.getElementById('timelineStage');
  const arc     = document.getElementById('timelineArc');
  const svg     = document.getElementById('timelineLines');
  const zoneTop = document.getElementById('scrollZoneTop');
  const zoneBottom = document.getElementById('scrollZoneBottom');

  const overlay = document.getElementById('overlay');
  const panel   = document.getElementById('panel');
  const panelTitle = document.getElementById('panelTitle');
  const panelDate  = document.getElementById('panelDate');
  const panelBody  = document.getElementById('panelBody');
  const panelClose = document.getElementById('panelClose');

  /* ------------------------------------------------------------------
     1) tiny dependency-free CSV parser (handles quoted fields/commas)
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
     2) load the data, sort chronologically, default to newest centered
  ------------------------------------------------------------------ */
  fetch(CSV_PATH)
    .then(res => {
      if(!res.ok) throw new Error('CSV not found: ' + CSV_PATH);
      return res.text();
    })
    .then(text => {
      const events = rowsToObjects(parseCSV(text))
        .map(e => ({ ...e, dateObj: new Date(e.date) }))
        .sort((a, b) => a.dateObj - b.dateObj);

      if(events.length === 0){
        stage.innerHTML = '<p style="padding:2rem;font-family:var(--font-ui);color:var(--color-ink-soft);">No events found in the CSV.</p>';
        return;
      }

      initTimeline(events);
    })
    .catch(err => {
      stage.innerHTML = `<p style="padding:2rem;font-family:var(--font-ui);color:var(--color-ink-soft);">
        Couldn't load the timeline data (${err.message}). This page needs to be served over
        http(s) — e.g. <code>python3 -m http.server</code> — rather than opened directly as a file.
      </p>`;
    });

  /* ------------------------------------------------------------------
     3) build + render the arc
  ------------------------------------------------------------------ */
  function initTimeline(events){
    let centerIndex = events.length - 1; // newest by default
    let scrollTimer = null;

    const nodeEls = events.map(() => {
      const el = document.createElement('div');
      el.className = 'timeline-node';
      const dateLabel = document.createElement('span');
      dateLabel.className = 'date-label';
      el.appendChild(dateLabel);
      arc.appendChild(el);
      return el;
    });

    const labelEls = events.map((ev) => {
      const el = document.createElement('div');
      el.className = 'timeline-event-label';
      el.textContent = ev.event;
      arc.appendChild(el);
      return el;
    });

    // one line between each consecutive pair (i, i+1)
    const lineEls = events.slice(0, -1).map(() => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      svg.appendChild(line);
      return line;
    });

    function formatDate(d, big){
      if(big) return d.toLocaleDateString(undefined, { year:'numeric', month:'long', day:'numeric' });
      return d.toLocaleDateString(undefined, { year:'numeric', month:'short' });
    }

    function render(){
      const w = arc.clientWidth;
      const h = arc.clientHeight;
      const small = w < 700;
      // sizes shrink on narrow screens so nodes and text fit a phone
      const s = Math.max(0.55, Math.min(1, w / 760));
      // the current (centred) event sits at xCurrent; the arc bends away to the left,
      // which leaves the right-hand side free for the event names
      const radius = Math.min(h * 0.44, w * (small ? 0.5 : 0.42));
      const xCurrent = w * (small ? 0.36 : 0.40);
      const cx = xCurrent - radius;
      const cy = h / 2;

      // node sizes first, then angles: neighbouring nodes are spaced along the arc
      // by their sizes, so they never overlap, whatever the screen size
      const sizeOf = (offset) => (offset === 0
        ? CENTER_R * CENTER_BOOST
        : Math.max(MIN_R, CENTER_R - Math.abs(offset) * STEP_R)) * s;
      const gap = 10 * s;
      const minStep = ANGLE_STEP_DEG * Math.PI / 180;
      const thetas = new Array(events.length).fill(0);
      for(let i = centerIndex + 1; i < events.length; i++){
        const a = sizeOf(i - 1 - centerIndex), b = sizeOf(i - centerIndex);
        thetas[i] = thetas[i-1] + Math.max(minStep, (a + b + gap) / radius);
      }
      for(let i = centerIndex - 1; i >= 0; i--){
        const a = sizeOf(i + 1 - centerIndex), b = sizeOf(i - centerIndex);
        thetas[i] = thetas[i+1] - Math.max(minStep, (a + b + gap) / radius);
      }

      const positions = events.map((ev, i) => {
        const offset = i - centerIndex;
        const theta = thetas[i];
        const visible = Math.abs(offset) <= VISIBLE_RANGE && Math.abs(theta) < Math.PI * 0.55;
        const x = cx + radius * Math.cos(theta);
        const y = cy + radius * Math.sin(theta);
        const isCurrent = offset === 0;
        const size = sizeOf(offset);
        const opacity = visible ? Math.max(0.22, 1 - Math.abs(offset) * 0.13) : 0;
        return { x, y, size, isCurrent, visible, offset };
      });

      positions.forEach((p, i) => {
        const nodeEl = nodeEls[i];
        const labelEl = labelEls[i];
        const ev = events[i];

        nodeEl.style.left = p.x + 'px';
        nodeEl.style.top  = p.y + 'px';
        nodeEl.style.width  = p.size * 2 + 'px';
        nodeEl.style.height = p.size * 2 + 'px';
        nodeEl.style.opacity = p.opacity;
        nodeEl.style.pointerEvents = p.visible ? 'auto' : 'none';
        nodeEl.style.background =
          `radial-gradient(circle at 32% 28%, var(--color-node-4-light), var(--color-node-4))`;
        nodeEl.classList.toggle('current', p.isCurrent);

        const dateLabel = nodeEl.querySelector('.date-label');
        dateLabel.textContent = p.size >= 15 ? formatDate(ev.dateObj, p.isCurrent && p.size >= 40) : '';
        dateLabel.style.fontSize = p.isCurrent ? (small ? '0.62rem' : '0.72rem') : '0.58rem';

        const left = p.x + p.size + 12;
        labelEl.style.left = left + 'px';
        labelEl.style.top  = p.y + 'px';
        labelEl.style.whiteSpace = 'normal';                       // long names wrap
        labelEl.style.maxWidth = Math.max(90, w - left - 16) + 'px'; // instead of running off-screen
        labelEl.style.lineHeight = '1.2';
        labelEl.style.opacity = p.opacity;
        labelEl.style.fontSize = p.isCurrent ? (small ? '0.95rem' : '1.05rem') : (small ? '0.72rem' : '0.8rem');
        labelEl.style.pointerEvents = (p.visible && p.isCurrent) ? 'auto' : 'none';
        labelEl.classList.toggle('current', p.isCurrent);
      });

      lineEls.forEach((line, i) => {
        const a = positions[i], b = positions[i+1];
        line.setAttribute('x1', a.x); line.setAttribute('y1', a.y);
        line.setAttribute('x2', b.x); line.setAttribute('y2', b.y);
        line.style.opacity = Math.min(a.opacity, b.opacity) * 0.8;
      });
    }

    render();
    window.addEventListener('resize', render);

    /* -- click the centered event (its name or its node) to open its full description -- */
    nodeEls.forEach((el, i) => {
      el.addEventListener('click', () => { if(i === centerIndex) openPanel(events[i], nodeEls[i]); });
    });
    labelEls.forEach((el, i) => {
      el.addEventListener('click', () => {
        if(i !== centerIndex) return;
        openPanel(events[i], nodeEls[i]);
      });
    });

    function openPanel(ev, nodeEl){
      nodeEl.classList.add('expanded');
      panelTitle.textContent = ev.event;
      panelDate.textContent = formatDate(ev.dateObj, true);

      const key = 'sphere-line:timeline:' + ev.date + ':' + ev.event;
      let body = ev.description;
      try{
        const saved = localStorage.getItem(key);
        if(saved !== null) body = saved;
      }catch(e){}
      panelBody.textContent = body;

      panelBody.oninput = () => {
        try{ localStorage.setItem(key, panelBody.textContent); }catch(e){}
      };

      overlay.classList.add('open');
      panel.classList.add('open');
    }

    function closePanel(){
      nodeEls.forEach(el => el.classList.remove('expanded'));
      overlay.classList.remove('open');
      panel.classList.remove('open');
    }

    panelClose.addEventListener('click', closePanel);
    overlay.addEventListener('click', closePanel);
    document.addEventListener('keydown', (e) => { if(e.key === 'Escape') closePanel(); });

    /* -- scrolling: arrows, mouse wheel, swipe and keyboard -- */
    function step(delta){
      const next = centerIndex + delta;
      if(next < 0 || next > events.length - 1) return;
      centerIndex = next;
      render();
    }

    // arrows: a click or tap moves one event; with a mouse, resting on an
    // arrow keeps scrolling until the pointer leaves it
    function bindZone(zone, delta){
      zone.addEventListener('click', () => { stopScroll(); step(delta); });
      zone.addEventListener('pointerenter', (e) => {
        if(e.pointerType === 'mouse') scrollTimer = setTimeout(() => startScroll(delta), 350);
      });
      zone.addEventListener('pointerleave', stopScroll);
    }
    function stopScroll(){
      if(scrollTimer){ clearInterval(scrollTimer); clearTimeout(scrollTimer); scrollTimer = null; }
    }
    function startScroll(delta){
      stopScroll();
      step(delta);
      scrollTimer = setInterval(() => step(delta), SCROLL_INTERVAL_MS);
    }
    bindZone(zoneTop, -1);
    bindZone(zoneBottom, 1);

    // mouse wheel / trackpad: one event per notch
    let wheelLock = 0;
    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      const now = Date.now();
      if(now - wheelLock < 280 || Math.abs(e.deltaY) < 4) return;
      wheelLock = now;
      step(e.deltaY > 0 ? 1 : -1);
    }, { passive:false });

    // touch: swipe up or down on the arc
    let swipeY = null;
    stage.style.touchAction = 'none';
    stage.addEventListener('pointerdown', (e) => { if(e.pointerType !== 'mouse') swipeY = e.clientY; });
    stage.addEventListener('pointerup', (e) => {
      if(swipeY === null) return;
      const dy = e.clientY - swipeY; swipeY = null;
      if(Math.abs(dy) < 30) return;                       // a tap, not a swipe
      const steps = Math.max(1, Math.min(3, Math.round(Math.abs(dy) / 70)));
      for(let k = 0; k < steps; k++) step(dy < 0 ? 1 : -1); // swipe up = later events
    });
    stage.addEventListener('pointercancel', () => { swipeY = null; });

    // keyboard: arrow up / down
    document.addEventListener('keydown', (e) => {
      if(panel.classList.contains('open')) return;
      if(e.key === 'ArrowUp'){ e.preventDefault(); step(-1); }
      if(e.key === 'ArrowDown'){ e.preventDefault(); step(1); }
    });
  }

})();