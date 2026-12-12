// Shared by the home page and the blog: the line-by-line text reveal.
const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

// Wrap each word in a span (a link stays whole, punctuation stays with its word).
function wrapWords(node) {
  const units = [[]];
  for (const child of [...node.childNodes]) {
    if (child.nodeType !== Node.TEXT_NODE) { units.at(-1).push(child); continue; }
    child.textContent.split(/(\s+)/).forEach(part => {
      if (!part) return;
      if (/^\s+$/.test(part)) { if (units.at(-1).length) units.push([]); }
      else units.at(-1).push(document.createTextNode(part));
    });
  }
  node.textContent = '';
  units.filter(u => u.length).forEach((u, i) => {
    if (i) node.append(' ');
    const w = el('span', 'w');
    w.append(...u);
    node.append(w);
  });
}

// Number each word by the visual line it lands on, so lines reveal in turn.
function staggerLines(container) {
  let line = -1, lastTop = null;
  container.querySelectorAll('.w').forEach(w => {
    const top = Math.round(w.getBoundingClientRect().top);
    if (top !== lastTop) { line++; lastTop = top; }
    w.style.setProperty('--i', line);
  });
  return line + 1;
}

// Prepare the intro (.text) once fonts are in. Resolves with its number of lines;
// the page then adds .ready to <html> to start every animation together.
function prepareIntro() {
  document.querySelectorAll('.text p, .text h1').forEach(wrapWords);
  return document.fonts.ready.then(() => {
    root.classList.remove('js-pending');
    const lines = staggerLines(document.querySelector('.text'));
    root.style.setProperty('--n', lines);
    return lines;
  });
}
