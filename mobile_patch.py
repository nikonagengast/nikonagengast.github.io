"""
mobile_patch.py - makes the network graphs work by touch on phones and tablets.

It changes script.js, network-c.js, network-d.js and styles.css in place and
keeps a .bak copy of each file it changes.

On a phone afterwards:
  - drag a finger across the network: the zoom lens follows the finger
  - lift the finger: the lens stays, so the names can be read
  - tap on or near a topic name: its side panel opens
  - the graph is larger on small screens and the hint text fits the phone
"""
import os, re, shutil, sys

MARK = "/* mobile-touch-patch */"

OLD_LENS_RE = re.compile(
    r"[ \t]*graph\.addEventListener\('mousemove',.*?\}\);\s*"
    r"graph\.addEventListener\('mouseleave',.*?\}\);",
    re.S)

NEW_LENS = r"""  /* mobile-touch-patch */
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
  }"""

OLD_RADIUS_RE = re.compile(r"const LENS_RADIUS\s*=\s*150;")

OLD_SCALE_RE = re.compile(r"const TOPIC_MAX_SCALE\s*=\s*4\.4;")
NEW_SCALE = ("const SMALL_SCREEN = window.innerWidth < 700;   // phones: calmer zoom, readable labels\n"
             "  const TOPIC_MAX_SCALE  = SMALL_SCREEN ? 2.8 : 4.4;")

OLD_FONT_RE = re.compile(r"n\.labelEl\.style\.fontSize = \(0\.75 \+ eased \* 0\.85\) \+ 'rem';")
NEW_FONT = ("n.labelEl.style.fontSize = SMALL_SCREEN\n"
            "          ? ((0.8 + eased * 0.45) / scaleVal).toFixed(3) + 'rem'   // about 0.8-1.25rem on screen\n"
            "          : (0.75 + eased * 0.85) + 'rem';")
NEW_RADIUS = ("const LENS_RADIUS   = Math.round(Math.max(100, Math.min(150, "
              "Math.min(window.innerWidth, window.innerHeight) * 0.32)));")

CSS = """
/* mobile-touch-patch */
/* ==========================================================================
   TOUCH & SMALL SCREENS - the graph takes the finger instead of scrolling,
   and grows to fill the width of a phone
   ========================================================================== */
.panel:not(.open){ box-shadow:none; }   /* no shadow strip at the right edge while closed */

.graph{
  touch-action:none;
  -webkit-tap-highlight-color:transparent;
  -webkit-user-select:none;
  user-select:none;
}

@media (max-width:700px){
  .graph{
    width:min(92vw, 62vh);
    height:min(92vw, 62vh);
  }
  .subnet-stage .graph{
    width:min(90vw, 60vh);
    height:min(90vw, 60vh);
  }
  .subnet-stage{ min-height:auto; padding:1rem 0 3rem; }
  .site-header{ top:1.2rem; left:1.2rem; }
  .hint{ left:1.2rem; right:1.2rem; bottom:3.4rem; }
  .corner-nav{ left:1.2rem; right:auto; bottom:1.4rem; }
  .panel{ width:min(380px, 88vw); padding:2.4rem 1.6rem; }
}
"""

def patch_js(name):
    if not os.path.exists(name):
        print(f"  {name}: not found, skipped"); return
    raw = open(name, "rb").read().decode("utf-8")
    crlf = "\r\n" in raw
    text = raw.replace("\r\n", "\n")
    if MARK in text:
        print(f"  {name}: already patched"); return
    text, n1 = OLD_LENS_RE.subn(lambda m: NEW_LENS, text, count=1)
    if n1 != 1:
        print(f"  {name}: mouse handler not found - file left unchanged"); return
    text, n2 = OLD_RADIUS_RE.subn(NEW_RADIUS, text, count=1)
    text, n3 = OLD_SCALE_RE.subn(lambda m: NEW_SCALE, text, count=1)
    if n3:
        text, n4 = OLD_FONT_RE.subn(lambda m: NEW_FONT, text, count=1)
        if not n4:   # keep the script valid even if the label line was edited by hand
            text = text.replace(NEW_SCALE, "const SMALL_SCREEN = false;\n  const TOPIC_MAX_SCALE  = 4.4;")
    shutil.copyfile(name, name + ".bak")
    if crlf: text = text.replace("\n", "\r\n")
    open(name, "wb").write(text.encode("utf-8"))
    print(f"  {name}: touch support added" + ("" if n2 else " (lens radius kept)"))

def patch_css(name="styles.css"):
    if not os.path.exists(name):
        print(f"  {name}: not found, skipped"); return
    raw = open(name, "rb").read().decode("utf-8")
    if MARK in raw:
        print(f"  {name}: already patched"); return
    shutil.copyfile(name, name + ".bak")
    nl = "\r\n" if "\r\n" in raw else "\n"
    open(name, "wb").write((raw.rstrip() + nl + CSS.replace("\n", nl)).encode("utf-8"))
    print(f"  {name}: mobile styles added")

if __name__ == "__main__":
    if not os.path.exists("index.html"):
        sys.exit("Run this in the website folder (the one with index.html).")
    print("Mobile patch:")
    for f in ("script.js", "network-c.js", "network-d.js"):
        patch_js(f)
    patch_css()
    # keep the .bak copies out of GitHub
    gi = open(".gitignore").read() if os.path.exists(".gitignore") else ""
    if "*.bak" not in gi.split():
        open(".gitignore", "a").write(("" if gi.endswith("\n") or not gi else "\n") + "*.bak\n")
        print("  .gitignore: *.bak added (backups stay on your computer only)")
    print("Done. Test with: python -m http.server 8000")