document.addEventListener('DOMContentLoaded', () => {
  const overlay  = document.getElementById('cornerModalOverlay');
  const closeBtn = document.getElementById('cornerModalClose');
  const navLinks = document.querySelectorAll('.corner-nav-link');
  const panels   = document.querySelectorAll('.corner-modal-panel');

  if(!overlay) return;

  function openModal(which){
    panels.forEach(p => p.classList.toggle('active', p.dataset.panel === which));
    overlay.classList.add('open');
  }

  function closeModal(){
    overlay.classList.remove('open');
  }

  navLinks.forEach(btn=>{
    btn.addEventListener('click', () => openModal(btn.dataset.modal));
  });

  closeBtn.addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => { if(e.target === overlay) closeModal(); });
  document.addEventListener('keydown', (e) => { if(e.key === 'Escape') closeModal(); });

  // same lightweight persistence pattern used on the topic pages
  document.querySelectorAll('[data-editable-key]').forEach(el => {
    const key = 'sphere-line:corner:' + el.dataset.editableKey;
    try{
      const saved = localStorage.getItem(key);
      if(saved !== null) el.innerHTML = saved;
    }catch(e){}
    el.addEventListener('input', () => {
      try{ localStorage.setItem(key, el.innerHTML); }catch(e){}
    });
  });
});
