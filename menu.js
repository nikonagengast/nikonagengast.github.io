/* menu.js — site-wide dropdown. Edit the MENU list below to rename/add pages. */
(function(){
  var MENU = [
    { label:'Home', href:'index.html' },
    { label:'About Me', href:'topic-a.html' },
    { label:'Photography', href:'topic-b.html' },
    { label:'Interests', href:'topic-c.html', children:[
      { label:'Social Engagement', href:'topic-c-1.html' },
      { label:'Freelancing', href:'topic-c-2.html' },
      { label:'Craftmanship', href:'topic-c-3.html' } ] },
    { label:'Science & Work', href:'topic-d.html', children:[
      { label:'Advanced Manufacturing', href:'topic-d-1.html' },
      { label:'Computational Engineering', href:'topic-d-2.html' },
      { label:'Complex Systems & Networks', href:'topic-d-3.html' },
      { label:'Sustainability & Innovation', href:'topic-d-4.html' },
      { label:'Measurement & Electronics', href:'topic-d-5.html' },
      { label:'Software Engineering', href:'topic-d-6.html' } ] },
    { label:'Events', href:'topic-e.html' },
    { label:'Blog', href:'topic-f.html' },
    { label:'Library', href:'topic-g.html' }
  ];

  var css = '\
.nm-wrap{position:fixed;top:1.3rem;right:1.6rem;z-index:25;font-family:var(--font-ui,sans-serif);}\
.nm-btn{display:block;width:54px;height:54px;padding:0;border:none;background:none;cursor:pointer;}\
.nm-btn svg{width:100%;height:100%;overflow:visible;}\
.nm-btn line{stroke:var(--color-line);stroke-width:1.2;opacity:.65;transition:opacity .2s,stroke .2s;}\
.nm-btn circle{transition:transform .25s cubic-bezier(.2,.9,.3,1.3);transform-box:fill-box;transform-origin:center;filter:drop-shadow(0 2px 3px rgba(0,0,0,.22));}\
.nm-btn:hover circle,.nm-btn:focus-visible circle,.nm-wrap.open .nm-btn circle{transform:scale(1.28);}\
.nm-btn:hover line,.nm-wrap.open .nm-btn line{opacity:1;stroke:var(--color-ink);}\
.nm-btn:focus-visible{outline:none;}\
.nm-list{display:none;position:absolute;right:0;top:calc(100% + .2rem);min-width:250px;max-height:78vh;overflow-y:auto;padding:1.2rem 1.5rem 1.2rem 1.3rem;background:var(--color-bg);border-radius:6px;box-shadow:0 24px 60px rgba(0,0,0,.28);}\
.nm-wrap.open .nm-list{display:block;animation:nmIn .25s cubic-bezier(.2,.9,.2,1);}\
@keyframes nmIn{from{opacity:0;transform:translateY(-6px) scale(.97);}to{opacity:1;transform:none;}}\
.nm-inner{position:relative;display:flex;flex-direction:column;gap:.15rem;}\
.nm-inner::before{content:"";position:absolute;left:5px;top:12px;bottom:12px;width:1px;background:var(--color-line);opacity:.55;}\
.nm-list a{position:relative;display:flex;align-items:center;gap:.8rem;padding:.38rem 0;color:var(--color-ink-soft);text-decoration:none;font-size:.75rem;letter-spacing:.1em;text-transform:uppercase;white-space:nowrap;transition:color .2s;}\
.nm-list a:hover,.nm-list a:focus-visible{color:var(--color-ink);outline:none;}\
.nm-dot{position:relative;flex:0 0 auto;width:11px;height:11px;border-radius:50%;box-shadow:inset -1px -2px 3px rgba(0,0,0,.25),inset 1px 1px 2px rgba(255,255,255,.18),0 1px 3px rgba(0,0,0,.18);transition:transform .25s cubic-bezier(.2,.9,.3,1.3);}\
.nm-list a:hover .nm-dot{transform:scale(1.5);}\
.nm-list a.cur{color:var(--color-ink);font-weight:600;}\
.nm-list a.cur .nm-dot{transform:scale(1.35);}\
.nm-list a.sub{padding-left:1.1rem;font-size:.68rem;}\
.nm-list a.sub .nm-dot{width:8px;height:8px;margin:0 1.5px;}\
@media (max-width:600px){.nm-wrap{top:.6rem;right:.8rem;}.nm-btn{width:46px;height:46px;}.nm-list{min-width:220px;}}';

  function file(p){ var f = p.split('/').pop(); return f || 'index.html'; }

  var COLORS = ['--color-node-1','--color-node-3','--color-node-4','--color-node-2','--color-node-5','--color-node-6'];

  function build(){
    var style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
    var here = file(location.pathname);
    var wrap = document.createElement('div'); wrap.className = 'nm-wrap';
    var btn = document.createElement('button'); btn.className = 'nm-btn'; btn.type = 'button';
    btn.setAttribute('aria-label','Menu'); btn.setAttribute('aria-haspopup','true'); btn.setAttribute('aria-expanded','false');
    btn.innerHTML = '<svg viewBox="0 0 54 54" aria-hidden="true">' +
      '<line x1="14" y1="16" x2="38" y2="12"/><line x1="14" y1="16" x2="22" y2="40"/>' +
      '<line x1="38" y1="12" x2="22" y2="40"/><line x1="38" y1="12" x2="44" y2="34"/><line x1="22" y1="40" x2="44" y2="34"/>' +
      '<circle cx="14" cy="16" r="5" style="fill:var(--color-node-1)"/>' +
      '<circle cx="38" cy="12" r="4" style="fill:var(--color-node-3)"/>' +
      '<circle cx="22" cy="40" r="6" style="fill:var(--color-node-4)"/>' +
      '<circle cx="44" cy="34" r="3.5" style="fill:var(--color-node-2)"/></svg>';
    var list = document.createElement('nav'); list.className = 'nm-list';
    var inner = document.createElement('div'); inner.className = 'nm-inner'; list.appendChild(inner);
    var n = 0;

    function add(item, sub){
      var a = document.createElement('a'); a.href = item.href;
      var dot = document.createElement('span'); dot.className = 'nm-dot';
      dot.style.background = 'var(' + COLORS[n++ % COLORS.length] + ')';
      a.appendChild(dot); a.appendChild(document.createTextNode(item.label));
      if(sub) a.className = 'sub';
      if(file(item.href) === here) a.className += ' cur';
      inner.appendChild(a);
    }
    MENU.forEach(function(it){
      add(it, false);
      if(it.children){
        var inGroup = file(it.href) === here || it.children.some(function(c){ return file(c.href) === here; });
        if(inGroup) it.children.forEach(function(c){ add(c, true); });
      }
    });

    function set(o){ wrap.classList.toggle('open', o); btn.setAttribute('aria-expanded', o); }
    btn.addEventListener('click', function(e){ e.stopPropagation(); set(!wrap.classList.contains('open')); });
    document.addEventListener('click', function(e){ if(!wrap.contains(e.target)) set(false); });
    document.addEventListener('keydown', function(e){ if(e.key === 'Escape') set(false); });

    wrap.appendChild(btn); wrap.appendChild(list); document.body.appendChild(wrap);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();