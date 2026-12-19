(function(){

  /* ------------------------------------------------------------------
     CONFIG
  ------------------------------------------------------------------ */
  const N = 200;              // total nodes, like networkx.barabasi_albert_graph(n, m)
  const M = 2;                // edges each new node attaches with (controls density/hubs)
  const TOPIC_COUNT = 6;      // only this many nodes carry a real topic

  const FILLER_R = 5;         // base radius, empty nodes
  const TOPIC_R  = 7;         // base radius, topic nodes

  const LENS_RADIUS   = Math.round(Math.max(100, Math.min(150, Math.min(window.innerWidth, window.innerHeight) * 0.32)));  // px — how far the mouse's "zoom" reaches
  const FILLER_MAX_SCALE = 2.4;
  const SMALL_SCREEN = window.innerWidth < 700;   // phones: calmer zoom, readable labels
  const TOPIC_MAX_SCALE  = SMALL_SCREEN ? 2.8 : 4.4;
  const REST_OPACITY  = 0.18; // far from mouse: light, transparent
  const FULL_OPACITY  = 1;    // right under the mouse: dense, real colour

  // one entry per topic — label shown on the node, file is its own page,
  // teaser is the short line shown in the side panel before "Read more"
  const TOPIC_DATA = [
    { label:"Advanced Manufacturing", file:"topic-d-1.html", teaser:"Since I built my own 3D printer (2013), when it was not as plug-and-play as it is today, I am interested in all types of manufacturing processes (which ultimately led to creating my own personal lab at home with various 3D printers, filament extruder, laser, electronic components, etc.)." },
    { label:"Computational Engineering", file:"topic-d-2.html", teaser:"Always interested, but since a couple of years consumed by modeling, coding, and realising my physical engineering ideas and projects into the digital world." },
    { label:"Complex Systems & Networks", file:"topic-d-3.html", teaser:"System Science and engineering is a pivotal part of my current and future research." },
    { label:"Sustainability & Innovation", file:"topic-d-4.html", teaser:"A core interest of my academic work is the cyber-physical design, engineering, realisation, assessement, and interpretation of sustainability and sustainable (product) system engineering." },
    { label:"Measurement & Electronics", file:"topic-d-5.html", teaser:"With the combination of computational and physical systems, an interesting part is to validate or support computational models by self-designed measurement devices." },
    { label:"Software Engineering", file:"topic-d-6.html", teaser:"The digitalisation of repetitive procedures catalysed my explorations in software architecture and design." }
  ];

  const PALETTE_SIZE = 6; // matches --color-node-1 .. --color-node-6 in config.css

  const graph   = document.getElementById('graph');
  const svg     = document.getElementById('lines');
  const overlay = document.getElementById('overlay');
  const panel   = document.getElementById('panel');
  const panelTitle   = document.getElementById('panelTitle');
  const panelEyebrow = document.getElementById('panelEyebrow');
  const panelBody    = document.getElementById('panelBody');
  const panelLink    = document.getElementById('panelLink');
  const panelClose   = document.getElementById('panelClose');

  /* ------------------------------------------------------------------
     1) Barabási–Albert graph generation (preferential attachment) —
        gives the network real hub structure, same idea as
        networkx.barabasi_albert_graph(n, m)
  ------------------------------------------------------------------ */
  function pickUniqueTargets(pool, m){
    const chosen = new Set();
    while(chosen.size < m){
      chosen.add(pool[Math.floor(Math.random() * pool.length)]);
    }
    return Array.from(chosen);
  }

  function barabasiAlbert(n, m){
    const edges = [];
    const repeatedNodes = [];
    let targets = Array.from({length:m}, (_,i)=>i);

    for(let source = m; source < n; source++){
      targets.forEach(t => edges.push({ source, target: t }));
      repeatedNodes.push(...targets);
      for(let i=0;i<m;i++) repeatedNodes.push(source);
      targets = pickUniqueTargets(repeatedNodes, m);
    }

    const nodes = Array.from({length:n}, (_,i)=>({ id:i }));
    return { nodes, edges };
  }

  const { nodes, edges } = barabasiAlbert(N, M);

  nodes.forEach(n=>{
    n.paletteIndex = 1 + Math.floor(Math.random() * PALETTE_SIZE);
  });

  /* ------------------------------------------------------------------
     2) force-directed layout — Fruchterman–Reingold, the same algorithm
        networkx.spring_layout uses. No external library, no CDN, so it
        can never fail to load once the page itself has loaded.
  ------------------------------------------------------------------ */
  function forceLayout(nodes, edges, width, height, iterations){
    const area = width * height;
    const k = Math.sqrt(area / nodes.length) * 0.85; // ideal spacing constant

    nodes.forEach(n=>{
      n.x = Math.random() * width;
      n.y = Math.random() * height;
    });

    let temperature = width / 10;
    const cooling = temperature / iterations;

    for(let iter = 0; iter < iterations; iter++){
      nodes.forEach(n=>{ n.dx = 0; n.dy = 0; });

      for(let i=0; i<nodes.length; i++){
        for(let j=i+1; j<nodes.length; j++){
          const v = nodes[i], u = nodes[j];
          let dx = v.x - u.x, dy = v.y - u.y;
          let dist = Math.sqrt(dx*dx + dy*dy) || 0.01;
          const force = (k*k) / dist;
          dx = (dx/dist) * force; dy = (dy/dist) * force;
          v.dx += dx; v.dy += dy;
          u.dx -= dx; u.dy -= dy;
        }
      }

      edges.forEach(({source, target})=>{
        const v = nodes[source], u = nodes[target];
        let dx = v.x - u.x, dy = v.y - u.y;
        let dist = Math.sqrt(dx*dx + dy*dy) || 0.01;
        const force = (dist*dist) / k;
        dx = (dx/dist) * force; dy = (dy/dist) * force;
        v.dx -= dx; v.dy -= dy;
        u.dx += dx; u.dy += dy;
      });

      nodes.forEach(n=>{
        const disp = Math.sqrt(n.dx*n.dx + n.dy*n.dy) || 0.01;
        n.x += (n.dx/disp) * Math.min(disp, temperature);
        n.y += (n.dy/disp) * Math.min(disp, temperature);
      });

      temperature -= cooling;
    }
  }

  const w = graph.clientWidth;
  const h = graph.clientHeight;
  forceLayout(nodes, edges, w, h, 260);

  // fit the whole organic shape into the box by scaling uniformly,
  // rather than clamping each node individually (which flattens the
  // natural shape into straight edges)
  const PAD = 20;
  let minX=Infinity, maxX=-Infinity, minY=Infinity, maxY=-Infinity;
  nodes.forEach(n=>{
    minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x);
    minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y);
  });
  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);
  const boxW = w - PAD*2, boxH = h - PAD*2;
  const scale = Math.min(boxW / spanX, boxH / spanY);
  const offX = PAD + (boxW - spanX*scale) / 2;
  const offY = PAD + (boxH - spanY*scale) / 2;

  nodes.forEach(n=>{
    n.x = offX + (n.x - minX) * scale;
    n.y = offY + (n.y - minY) * scale;
  });

  /* ------------------------------------------------------------------
     3) pick topic nodes spread evenly around the network, rather than
        wherever randomness happens to land — one target point per
        topic, arranged in a ring, each claimed by its nearest node
  ------------------------------------------------------------------ */
  function assignTopicsSpatially(nodes, count, w, h){
    const cx = w/2, cy = h/2;
    const radius = Math.min(w, h) * 0.34;
    const claimed = new Set();
    const chosen = [];

    for(let i=0; i<count; i++){
      const angle = (i / count) * Math.PI * 2 - Math.PI/2;
      const tx = cx + radius * Math.cos(angle);
      const ty = cy + radius * Math.sin(angle);

      let best = null, bestDist = Infinity;
      nodes.forEach(n=>{
        if(claimed.has(n.id)) return;
        const d = Math.hypot(n.x - tx, n.y - ty);
        if(d < bestDist){ bestDist = d; best = n; }
      });
      if(best){ claimed.add(best.id); chosen.push(best.id); }
    }
    return chosen;
  }

  const topicNodeIds = assignTopicsSpatially(nodes, TOPIC_COUNT, w, h);
  topicNodeIds.forEach((id, i)=>{
    nodes[id].topic = i;
  });

  nodes.forEach(n=>{
    n.isTopic = n.topic !== undefined;
    n.r = n.isTopic ? TOPIC_R : FILLER_R;
    n.maxScale = n.isTopic ? TOPIC_MAX_SCALE : FILLER_MAX_SCALE;
  });

  /* ------------------------------------------------------------------
     4) render nodes at rest — small, faint, transparent
  ------------------------------------------------------------------ */
  nodes.forEach(n=>{
    const el = document.createElement('div');
    el.className = 'node';
    el.style.left = n.x + 'px';
    el.style.top  = n.y + 'px';
    el.style.setProperty('--r', n.r + 'px');
    el.style.transform = 'translate(-50%,-50%) scale(1)';

    const sphere = document.createElement('div');
    sphere.className = 'sphere';
    sphere.style.background =
      `radial-gradient(circle at 32% 28%, var(--color-node-${n.paletteIndex}-light), var(--color-node-${n.paletteIndex}))`;
    sphere.style.opacity = REST_OPACITY;
    el.appendChild(sphere);
    n.sphereEl = sphere;

    if(n.isTopic){
      const data = TOPIC_DATA[n.topic];
      n.label = data.label;

      el.tabIndex = 0;
      el.setAttribute('role','button');
      el.setAttribute('aria-label', data.label);

      const label = document.createElement('span');
      label.className = 'label';
      label.textContent = data.label;
      label.style.opacity = 0;
      label.style.fontSize = '0.7rem';
      el.appendChild(label);
      n.labelEl = label;

      el.addEventListener('click', ()=> openPanel(n));
      el.addEventListener('keydown', (e)=>{
        if(e.key==='Enter' || e.key===' '){ e.preventDefault(); openPanel(n); }
      });
    }

    graph.appendChild(el);
    n.el = el;
  });

  /* ------------------------------------------------------------------
     5) render every edge as a visible SVG line
  ------------------------------------------------------------------ */
  const lineEls = edges.map(({source, target})=>{
    const line = document.createElementNS('http://www.w3.org/2000/svg','line');
    line.setAttribute('x1', nodes[source].x);
    line.setAttribute('y1', nodes[source].y);
    line.setAttribute('x2', nodes[target].x);
    line.setAttribute('y2', nodes[target].y);
    svg.appendChild(line);
    return { el:line,
      mx:(nodes[source].x+nodes[target].x)/2, my:(nodes[source].y+nodes[target].y)/2 };
  });

  /* ------------------------------------------------------------------
     6) the mouse "lens": every node's size/opacity depends on how close
        the cursor currently is — a real zoom-through-the-network feel
  ------------------------------------------------------------------ */
  let mouseX = null, mouseY = null;
  let rafPending = false;

  function applyLens(){
    rafPending = false;
    nodes.forEach(n=>{
      let factor = 0;
      if(mouseX !== null){
        const dist = Math.hypot(mouseX - n.x, mouseY - n.y);
        factor = Math.max(0, 1 - dist / LENS_RADIUS);
      }
      const eased = factor * factor; // sharper falloff — reads like a lens edge

      const scaleVal = 1 + eased * (n.maxScale - 1);
      n.el.style.transform = `translate(-50%,-50%) scale(${scaleVal.toFixed(3)})`;
      n.sphereEl.style.opacity = REST_OPACITY + eased * (FULL_OPACITY - REST_OPACITY);

      if(n.isTopic){
        n.labelEl.style.opacity = eased;
        n.labelEl.style.fontSize = SMALL_SCREEN
          ? ((0.8 + eased * 0.45) / scaleVal).toFixed(3) + 'rem'   // about 0.8-1.25rem on screen
          : (0.75 + eased * 0.85) + 'rem';
      }
    });

    lineEls.forEach(({el, mx, my})=>{
      let factor = 0;
      if(mouseX !== null){
        const dist = Math.hypot(mouseX - mx, mouseY - my);
        factor = Math.max(0, 1 - dist / LENS_RADIUS);
      }
      el.style.opacity = 0.35 + factor * 0.55;
      el.style.strokeWidth = (0.8 + factor * 1.1).toFixed(2);
    });
  }

  function scheduleLens(){
    if(!rafPending){
      rafPending = true;
      requestAnimationFrame(applyLens);
    }
  }

  /* mobile-touch-patch */
  // mouse: the lens follows the pointer and disappears when it leaves.
  // touch: the lens follows the finger, stays after lifting it, and a tap
  // on or near a topic opens its panel.
  const TAP_RADIUS = 46;          // px around the finger that counts as hitting a topic
  let downX = 0, downY = 0, moved = false, tapTopic = null;

  function lensFromEvent(e){
    const rect = graph.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
    scheduleLens();
  }

  graph.addEventListener('pointermove', (e)=>{
    if(e.pointerType !== 'mouse'){
      if(Math.hypot(e.clientX - downX, e.clientY - downY) > 10) moved = true;
    }
    lensFromEvent(e);
  });

  graph.addEventListener('pointerdown', (e)=>{
    downX = e.clientX; downY = e.clientY; moved = false;
    if(e.pointerType !== 'mouse') lensFromEvent(e);
  });

  graph.addEventListener('pointerup', (e)=>{
    tapTopic = null;
    if(e.pointerType === 'mouse' || moved) return;
    const rect = graph.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    let best = null, bestD = TAP_RADIUS;
    nodes.forEach(n=>{
      if(!n.isTopic) return;
      const d = Math.hypot(n.x - x, n.y - y);
      if(d < bestD){ bestD = d; best = n; }
    });
    tapTopic = best;              // opened on the click that follows, so that
  });                             // this same tap cannot close it again

  graph.addEventListener('click', ()=>{
    if(tapTopic){ openPanel(tapTopic); tapTopic = null; }
  });

  graph.addEventListener('pointerleave', (e)=>{
    if(e.pointerType !== 'mouse') return;   // on touch the lens stays where the finger was
    mouseX = null; mouseY = null;
    scheduleLens();
  });

  // labels of topics near the left/right edge open inwards, so they stay on screen
  nodes.forEach(n=>{
    if(!n.isTopic) return;
    const fx = n.x / graph.clientWidth;
    if(fx > 0.62){ n.labelEl.style.left = 'auto'; n.labelEl.style.right = '0'; n.labelEl.style.transform = 'none'; }
    else if(fx < 0.38){ n.labelEl.style.left = '0'; n.labelEl.style.transform = 'none'; }
  });

  // phones and tablets: explain the touch gesture in the hint line, if the page has one
  if(window.matchMedia && window.matchMedia('(hover: none)').matches){
    const hintEl = document.querySelector('.hint');
    if(hintEl) hintEl.textContent = 'Drag across the network \u2014 tap a name';
  }

  applyLens(); // paint the resting state immediately

  /* ------------------------------------------------------------------
     7) click a topic node -> panel with teaser + "Read more" link
  ------------------------------------------------------------------ */
  function openPanel(n){
    const data = TOPIC_DATA[n.topic];
    nodes.forEach(m => { if(m.isTopic) m.el.classList.toggle('active', m.id === n.id); });
    panelEyebrow.textContent = 'Topic';
    panelTitle.textContent = data.label;
    panelBody.textContent = data.teaser;
    panelLink.href = data.file;
    overlay.classList.add('open');
    panel.classList.add('open');
  }

  function closePanel(){
    nodes.forEach(m => { if(m.isTopic) m.el.classList.remove('active'); });
    overlay.classList.remove('open');
    panel.classList.remove('open');
  }

  panelClose.addEventListener('click', closePanel);
  overlay.addEventListener('click', closePanel);
  document.addEventListener('keydown', (e)=>{ if(e.key === 'Escape') closePanel(); });

})();
