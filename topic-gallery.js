document.addEventListener('DOMContentLoaded', () => {
  const overlay = document.getElementById('lightboxOverlay');
  const imgEl   = document.getElementById('lightboxImage');
  const capEl   = document.getElementById('lightboxCaption');
  const closeBtn = document.getElementById('lightboxClose');
  const nodes   = document.querySelectorAll('.mini-node');

  if(!overlay || nodes.length === 0) return;

  function keyFor(id){ return 'sphere-line:' + location.pathname + ':caption:' + id; }

  let activeNode = null;

  nodes.forEach(node => {
    const id = node.dataset.id;

    // restore any locally-saved caption edit for this image
    try{
      const saved = localStorage.getItem(keyFor(id));
      if(saved !== null) node.dataset.caption = saved;
    }catch(e){}

    node.addEventListener('click', () => openLightbox(node));
  });

  function openLightbox(node){
    const img = node.querySelector('img');
    imgEl.src = img.src;
    imgEl.alt = img.alt;
    capEl.textContent = node.dataset.caption || '';
    activeNode = node;
    overlay.classList.add('open');
  }

  function closeLightbox(){
    overlay.classList.remove('open');
    activeNode = null;
  }

  capEl.addEventListener('input', () => {
    if(!activeNode) return;
    const id = activeNode.dataset.id;
    activeNode.dataset.caption = capEl.textContent;
    try{ localStorage.setItem(keyFor(id), capEl.textContent); }catch(e){}
  });

  closeBtn.addEventListener('click', closeLightbox);
  overlay.addEventListener('click', (e) => { if(e.target === overlay) closeLightbox(); });
  document.addEventListener('keydown', (e) => { if(e.key === 'Escape') closeLightbox(); });
});
