document.addEventListener('DOMContentLoaded', () => {
  const editable = document.querySelector('[data-editable]');
  if(!editable) return;

  const key = 'sphere-line:' + location.pathname;

  try{
    const saved = localStorage.getItem(key);
    if(saved !== null) editable.innerHTML = saved;
  }catch(e){
    // localStorage unavailable (private browsing, etc.) — just skip restoring
  }

  editable.addEventListener('input', () => {
    try{ localStorage.setItem(key, editable.innerHTML); }catch(e){}
  });
});
