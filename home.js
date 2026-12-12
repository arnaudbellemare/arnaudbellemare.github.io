// Uses el, prepareIntro, root and reduceMotion from site.js.
const main = document.querySelector('.container');
const introContent = main.querySelector('.content');
const stage = document.querySelector('.stage');
const projectList = stage.querySelector('.all');
const shelf = stage.querySelector('.project-shelf');
const projectDrawer = document.getElementById('project-drawer');
const campfire = stage.querySelector('.campfire');
const campfireTrigger = campfire.querySelector('.campfire-trigger');
const campfireSparks = campfire.querySelector('.campfire-sparks');
const editStatus = stage.querySelector('.campfire-edit-status');
const introEdits = [...main.querySelectorAll('.crew-edit')].map(node => ({
  node, original: node.textContent, revision: node.dataset.revision,
}));
const signature = stage.querySelector('.signature path');
const tally = stage.querySelector('.tally');
const crewOn = !reduceMotion && matchMedia('(pointer: fine)').matches;

const projects = [...projectList.children].map((item, index) => ({
  index,
  name: item.querySelector('a').textContent,
  href: item.querySelector('a').href,
  description: item.querySelector('span').textContent,
  preview: item.dataset.preview,
  previewAlt: item.dataset.previewAlt,
  featured: item.hasAttribute('data-featured'),
}));
const featured = projects.filter(project => project.featured);
const seen = new Set();
let skipIntro = false;
let introDone = false;

function previewImage(project, alt = '') {
  const image = el('img');
  image.alt = alt;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.src = project.preview;
  return image;
}

function updateTally() {
  if (seen.size < projects.length) {
    tally.textContent = `${seen.size} of ${projects.length} seen`;
  } else if (!tally.querySelector('a')) {
    const contact = el('a', null, 'Write to me ↗');
    contact.href = 'mailto:info@gestionvelora.com';
    tally.replaceChildren(contact);
  }
}

function setupProjects() {
  const scroll = projectDrawer.querySelector('.project-drawer-scroll');
  const rows = projectDrawer.querySelector('.project-drawer-list');
  const previous = projectDrawer.querySelector('[data-project-prev]');
  const next = projectDrawer.querySelector('[data-project-next]');
  const pageStatus = projectDrawer.querySelector('.project-drawer-page');
  const expand = projectDrawer.querySelector('[data-project-expand]');
  const close = projectDrawer.querySelector('.project-drawer-actions [data-project-close]');
  const triggers = [...document.querySelectorAll('[data-project-open]')];
  const pageSize = 6;
  const pageCount = Math.ceil(projects.length / pageSize);
  let page = 0;
  let opener;

  const viewed = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting || entry.intersectionRatio < .65) continue;
      seen.add(Number(entry.target.dataset.projectIndex));
      viewed.unobserve(entry.target);
    }
    updateTally();
  }, { root: scroll, threshold: .65 });

  function showPage(pageNumber) {
    page = Math.max(0, Math.min(pageNumber, pageCount - 1));
    viewed.disconnect();
    rows.replaceChildren();
    const start = page * pageSize;
    for (const project of projects.slice(start, start + pageSize)) {
      const row = el('li');
      row.dataset.projectIndex = String(project.index);
      const link = el('a', 'project-entry');
      link.href = project.href;
      const copy = el('span', 'project-entry-copy');
      copy.append(el('strong', 'project-entry-name', project.name),
        el('span', 'project-entry-description', project.description));
      const arrow = el('span', 'project-entry-arrow', '↗');
      arrow.setAttribute('aria-hidden', 'true');
      link.append(previewImage(project, project.previewAlt), copy, arrow);
      row.append(link);
      rows.append(row);
      if (!seen.has(project.index)) viewed.observe(row);
    }
    scroll.scrollTop = 0;
    previous.disabled = page === 0;
    next.disabled = page === pageCount - 1;
    pageStatus.replaceChildren(
      el('span', 'sr-only', `Page ${page + 1} of ${pageCount}`),
      el('span', null, `${page + 1} / ${pageCount}`),
    );
    pageStatus.lastElementChild.setAttribute('aria-hidden', 'true');
  }

  function updateOpenState() {
    const open = !projectDrawer.hidden;
    main.inert = open;
    root.classList.toggle('projects-covered', open);
    for (const trigger of triggers) trigger.setAttribute('aria-expanded', String(open));
  }

  function openProjects(trigger, project) {
    skipIntro = true;
    opener = trigger;
    projectDrawer.hidden = false;
    showPage(project ? Math.floor(project.index / pageSize) : 0);
    updateOpenState();
    if (project) {
      const row = rows.children[project.index % pageSize];
      scroll.scrollTop = row.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 12;
      row.firstElementChild.focus({ preventScroll: true });
    } else {
      close.focus({ preventScroll: true });
    }
  }

  function setExpanded(expanded) {
    projectDrawer.classList.toggle('expanded', expanded);
    expand.setAttribute('aria-pressed', String(expanded));
  }

  function closeProjects() {
    projectDrawer.hidden = true;
    setExpanded(false);
    updateOpenState();
    opener.focus({ preventScroll: true });
  }

  for (const button of triggers) {
    button.hidden = false;
    button.addEventListener('click', () => {
      if (projectDrawer.hidden) openProjects(button);
      else closeProjects();
    });
  }

  for (const project of featured) {
    const tile = el('button', 'project-shelf-tile');
    tile.type = 'button';
    tile.setAttribute('aria-controls', projectDrawer.id);
    tile.setAttribute('aria-expanded', 'false');
    tile.append(previewImage(project), el('span', null, project.name));
    tile.addEventListener('click', () => openProjects(tile, project));
    shelf.append(tile);
    triggers.push(tile);
    seen.add(project.index);
  }
  shelf.hidden = false;
  projectList.hidden = true;
  updateTally();

  projectDrawer.querySelectorAll('[data-project-close]').forEach(button => {
    button.addEventListener('click', closeProjects);
  });
  projectDrawer.querySelector('[data-project-top]').addEventListener('click', () => showPage(0));
  previous.addEventListener('click', () => {
    showPage(page - 1);
    if (previous.disabled) next.focus();
  });
  next.addEventListener('click', () => {
    showPage(page + 1);
    if (next.disabled) previous.focus();
  });
  expand.addEventListener('click', () => {
    setExpanded(!projectDrawer.classList.contains('expanded'));
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || projectDrawer.hidden) return;
    event.preventDefault();
    closeProjects();
  });
}

// The crew rests around the fire after the introduction.
function makeCursor(color) {
  const cursor = el('div', 'cursor');
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML = '<svg width="16" height="18" viewBox="0 0 18 20">'
    + `<path d="M1 1L14.5 8.7L8.4 10.4L5.3 16.9Z" fill="${color}" stroke="#fff" stroke-width="1.1" stroke-linejoin="round"/></svg>`;
  main.append(cursor);
  let x = 0;
  let y = 0;
  const paint = (left, top) => {
    x = left;
    y = top;
    cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };
  const local = (left, top) => {
    const rect = main.getBoundingClientRect();
    return [left - rect.left, top - rect.top];
  };

  return {
    el: cursor,
    placeLocal: paint,
    place(left, top) { paint(...local(left, top)); },
    move(left, top, duration) {
      const [endX, endY] = local(left, top);
      if (skipIntro) { paint(endX, endY); return; }
      const startX = x;
      const startY = y;
      const start = performance.now();
      return new Promise(resolve => {
        function frame(now) {
          const t = skipIntro ? 1 : Math.min(1, (now - start) / duration);
          const progress = 1 - (1 - t) ** 3;
          const lift = Math.sin(progress * Math.PI) * 14;
          paint(startX + (endX - startX) * progress, startY + (endY - startY) * progress - lift);
          if (t < 1) requestAnimationFrame(frame);
          else resolve();
        }
        requestAnimationFrame(frame);
      });
    },
  };
}

const crew = ['#ee8b7b', '#8eb5e5', '#a6c3a0'].map(makeCursor);

// The fallback image uses the same camera and seat locations as the live scene.
let seats = [
  { x: .264, y: .690, angle: 61 },
  { x: .735, y: .670, angle: 29 },
  { x: .455, y: .867, angle: 48 },
];
let flightFrame = 0;
let edited = false;
let activeEdits = [];
let editStatusTimer;

function seatPosition(rect, index) {
  const { x, y } = seats[index];
  return [rect.left + rect.width * x, rect.top + rect.height * y];
}

async function seatCursor(cursor, index, animate = false) {
  const [left, top] = seatPosition(campfire.getBoundingClientRect(), index);
  cursor.el.style.setProperty('--cursor-angle', seats[index].angle + 'deg');
  cursor.el.style.removeProperty('--cursor-gray');
  if (animate) await cursor.move(left, top, 570 + index * 45);
  else cursor.place(left, top);
  cursor.el.classList.remove('startled');
  cursor.el.classList.add('in', 'idle');
}

// The three cursors approach from different sides, then cross back to their seats.
const flightLanes = [
  [[.14, .77], [.20, .24], [.34, .53]],
  [[.86, .73], [.78, .37], [.71, .60]],
  [[.65, .94], [.54, .52], [.53, .76]],
];

function routePoint(points, progress) {
  const step = progress * (points.length - 1);
  const leg = Math.min(Math.floor(step), points.length - 2);
  const t = step - leg;
  const start = points[leg];
  const end = points[leg + 1];
  const before = points[leg - 1] ?? start;
  const after = points[leg + 2] ?? end;
  return start.map((value, axis) => {
    const tangentIn = (end[axis] - before[axis]) * .35;
    const tangentOut = (after[axis] - value) * .35;
    const distance = end[axis] - value;
    return value + t * (tangentIn + t * (3 * distance - 2 * tangentIn - tangentOut
      + t * (tangentIn + tangentOut - 2 * distance)));
  });
}

function flightPose(route, time, startAngle, endAngle) {
  const progress = 1 - (1 - time) ** 1.4;
  const [x, y] = routePoint(route, progress);
  const [nextX, nextY] = routePoint(route, Math.min(1, progress + .008));
  const heading = Math.atan2(nextY - y, nextX - x) * 180 / Math.PI + 117;
  const angle = time < .5 ? startAngle : endAngle;
  const turn = (heading - angle + 540) % 360 - 180;
  const steer = Math.min(1, time / .12, (1 - time) / .18);
  return [x, y, angle + turn * steer];
}

function positionInMain(x, y) {
  const rect = main.getBoundingClientRect();
  return [x - rect.left, y - rect.top];
}

function editAnchor(node, fallback) {
  const fragment = [...node.getClientRects()].findLast(box => box.bottom > 12 && box.top < innerHeight - 12);
  if (!fragment) return fallback;
  return positionInMain(fragment.right + 9, fragment.top + fragment.height * .58);
}

function showEditCaret(edit) {
  edit.visual = el('span');
  edit.visual.setAttribute('aria-hidden', 'true');
  const previous = edit.from.join('');
  edit.visibleText = document.createTextNode(previous);
  edit.caret = el('span', 'crew-edit-caret');
  edit.accessibleText = el('span', 'sr-only', previous);
  edit.visual.append(edit.visibleText, edit.caret);
  edit.node.replaceChildren(edit.visual, edit.accessibleText);
}

function typeEmberLetters(edit, count, elapsed, interval) {
  const starting = edit.typedCount === undefined;
  if (starting) {
    edit.visibleText.remove();
    edit.visual.classList.add('crew-typing');
    edit.typedCount = 0;
  }
  if (count <= edit.typedCount) return starting;

  const letters = document.createDocumentFragment();
  for (let i = edit.typedCount; i < count; i++) {
    const char = edit.to[i];
    if (char === ' ') {
      letters.append(' ');
      continue;
    }
    const ember = el('span', 'crew-ember-letter', char);
    const age = Math.max(0, elapsed - (i + 1) * interval);
    ember.style.animationDelay = -age + 'ms';
    letters.append(ember);
  }
  edit.visual.insertBefore(letters, edit.caret);
  edit.typedCount = count;
  return true;
}

function advanceIntroEdit(flight, elapsed) {
  const { edit, arrivesAt, erasesAt, eraseDuration, typesAt, typingDuration, leavesAt } = flight;
  if (edit.finished || elapsed < arrivesAt) return false;
  if (elapsed >= leavesAt) {
    commitIntroEdit(edit);
    return true;
  }
  if (!edit.caret) showEditCaret(edit);

  const erasing = elapsed < typesAt;
  const letters = erasing ? edit.from : edit.to;
  const time = erasing ? (elapsed - erasesAt) / eraseDuration : (elapsed - typesAt) / typingDuration;
  const progress = Math.max(0, Math.min(1, time));
  const steps = Math.floor(progress * letters.length);
  const phase = progress === 0 || progress === 1 ? 'paused' : erasing ? 'erasing' : 'typing';
  const changed = edit.node.dataset.editState !== phase;
  if (changed) edit.node.dataset.editState = phase;
  if (!erasing) {
    return typeEmberLetters(edit, steps, elapsed - typesAt, typingDuration / letters.length) || changed;
  }
  const visible = letters.slice(0, letters.length - steps).join('');
  if (edit.visibleText.data === visible) return changed;
  edit.visibleText.data = visible;
  return true;
}

function caretAnchor(edit, fallback) {
  const rect = edit.caret.getBoundingClientRect();
  if (rect.bottom < 12 || rect.top > innerHeight - 12) return fallback;
  return positionInMain(rect.right + 9, rect.top + rect.height * .64);
}

function commitIntroEdit(edit) {
  const { node, text, visual, caret, accessibleText } = edit;
  delete node.dataset.editState;
  edit.finished = true;
  if (edit.typedCount !== edit.to.length) {
    node.textContent = text;
    return;
  }
  caret.remove();
  accessibleText.textContent = text;
  const cooling = visual.getAnimations({ subtree: true });
  Promise.allSettled(cooling.map(animation => animation.finished)).then(() => {
    if (visual.parentNode === node) node.textContent = text;
  });
}

function finishIntroEdits() {
  if (!activeEdits.length) return;
  for (const edit of activeEdits) {
    if (!edit.finished) commitIntroEdit(edit);
  }
  activeEdits = [];
  introContent.style.removeProperty('min-block-size');
  editStatus.textContent = 'Intro revised';
  editStatusTimer = setTimeout(() => { editStatus.textContent = ''; }, 1600);
}

function igniteSparks({ width, height }) {
  campfire.animate([{ filter: 'brightness(1.16)' }, { filter: 'brightness(1)' }], {
    duration: 220, easing: 'ease-out',
  });

  const context = campfireSparks.getContext('2d');
  if (!context) return;
  const density = Math.min(devicePixelRatio, 2);
  campfireSparks.width = Math.round(width * density);
  campfireSparks.height = Math.round(height * density);
  campfireSparks.hidden = false;
  context.setTransform(density, 0, 0, density, 0, 0);
  context.globalCompositeOperation = 'lighter';
  context.lineCap = 'round';
  context.strokeStyle = '#fa812d';
  context.fillStyle = '#ffd480';

  const scale = width / 340;
  const originX = width * .5;
  const originY = height * .61;
  const gravity = 174;
  const sparkCount = 16;
  const sparks = Array.from({ length: sparkCount }, (_, index) => ({
    offset: (Math.random() - .5) * 17,
    vx: (index / (sparkCount - 1) - .5) * 316 + (Math.random() - .5) * 34,
    vy: -125 - Math.random() * 123,
    size: .75 + Math.random() * .9,
    delay: index < sparkCount / 2 ? 0 : Math.random() * .048,
    life: .30 + Math.random() * .25,
  }));
  const duration = Math.max(...sparks.map(({ delay, life }) => delay + life));

  return elapsed => {
    if (campfireSparks.hidden) return;
    if (elapsed >= duration) {
      campfireSparks.hidden = true;
      return;
    }
    context.clearRect(0, 0, width, height);
    for (const { offset, vx, vy, size, delay, life } of sparks) {
      const age = elapsed - delay;
      if (age < 0 || age >= life) continue;
      const fade = 1 - age / life;
      const x = originX + (offset + vx * age) * scale;
      const y = originY + (vy * age + gravity * age * age) * scale;
      const trail = Math.min(age, .024) * scale * fade;
      context.globalAlpha = .64 * fade;
      context.lineWidth = size * scale;
      context.beginPath();
      context.moveTo(x - vx * trail, y - (vy + 2 * gravity * age) * trail);
      context.lineTo(x, y);
      context.stroke();
      context.globalAlpha = fade;
      context.beginPath();
      context.arc(x, y, size * scale * (.6 + .4 * fade), 0, 2 * Math.PI);
      context.fill();
    }
  };
}

async function startleCrew() {
  skipIntro = true;
  await intro;
  if (flightFrame || main.inert) return;
  clearTimeout(editStatusTimer);
  editStatus.textContent = '';
  edited = !edited;
  activeEdits = introEdits.map(edit => {
    const text = edited ? edit.revision : edit.original;
    return { ...edit, text, from: Array.from(edited ? edit.original : edit.revision), to: Array.from(text) };
  });
  if (reduceMotion) {
    campfire.animate([{ filter: 'brightness(1.15)' }, { filter: 'brightness(1.15)' }], 220);
    settleCrew();
    return;
  }

  // Keep the projects and fire in place when backspacing temporarily shortens the intro.
  introContent.style.minBlockSize = introContent.getBoundingClientRect().height + 'px';
  const scene = campfire.getBoundingClientRect();
  const page = main.getBoundingClientRect();
  const flameX = scene.left + scene.width * .5;
  const flameY = scene.top + scene.height * .58;
  const left = Math.max(page.left + 22, flameX - 480);
  const right = Math.min(page.right - 22, flameX + 480);
  const top = Math.max(page.top + 90, Math.min(scene.top - 190, innerHeight * .32), 22);
  const bottom = Math.max(top, Math.min(page.bottom - 22, innerHeight - 22));
  const flights = crew.map((cursor, index) => {
    const seat = seatPosition(scene, index);
    const toLocal = ([x, y]) => [x - page.left, y - page.top];
    const [escape, approach, wayHome] = flightLanes[index].map(([x, y]) => toLocal([
      left + x * (right - left), top + y * (bottom - top),
    ]));
    const edit = activeEdits[index];
    const anchor = editAnchor(edit.node, approach);
    cursor.el.classList.remove('idle');
    cursor.el.classList.add('startled');
    const arrivesAt = 690 + index * 185;
    const erasesAt = arrivesAt + 185;
    const eraseDuration = Math.min(880, 180 + edit.from.length * 10);
    const typesAt = erasesAt + eraseDuration + 125;
    const typingDuration = Math.min(1260, 230 + edit.to.length * 14);
    const leavesAt = typesAt + typingDuration + 430;
    return {
      cursor, index, edit, anchor, approach, wayHome,
      outward: [toLocal(seat), escape, approach, anchor],
      restAngle: seats[index].angle,
      editAngle: -62 + index * 6,
      warmRadius: Math.hypot(seat[0] - flameX, seat[1] - flameY) + 8,
      arrivesAt, erasesAt, eraseDuration, typesAt, typingDuration, leavesAt, endsAt: leavesAt + 760 + index * 65,
    };
  });

  const origin = positionInMain(flameX, flameY);
  const drawSparks = igniteSparks(scene);
  const start = performance.now();
  drawSparks?.(0);
  function frame(now) {
    const elapsed = Math.max(0, now - start);
    drawSparks?.(elapsed * .001);

    let textChanged = false;
    for (const flight of flights) {
      if (advanceIntroEdit(flight, elapsed)) textChanged = true;
    }
    if (textChanged) {
      for (const flight of flights) {
        const { edit, approach, outward } = flight;
        if (edit.finished) continue;
        flight.anchor = edit.caret ? caretAnchor(edit, approach) : editAnchor(edit.node, approach);
        outward[outward.length - 1] = flight.anchor;
      }
    }

    for (const flight of flights) {
      const { cursor, index, anchor, outward, wayHome, restAngle, editAngle, warmRadius,
        arrivesAt, leavesAt, endsAt } = flight;
      let pose;
      if (elapsed < arrivesAt) {
        pose = flightPose(outward, elapsed / arrivesAt, restAngle, editAngle);
      } else if (elapsed < leavesAt) {
        pose = [...anchor, editAngle];
      } else {
        flight.homeward ??= [anchor, wayHome, positionInMain(...seatPosition(campfire.getBoundingClientRect(), index))];
        pose = flightPose(flight.homeward, Math.min(1, (elapsed - leavesAt) / (endsAt - leavesAt)), editAngle, restAngle);
      }
      const [x, y, angle] = pose;
      const gray = Math.min(1, Math.max(0, (Math.hypot(x - origin[0], y - origin[1]) - warmRadius) / 84));
      cursor.placeLocal(x, y);
      cursor.el.style.setProperty('--cursor-angle', angle + 'deg');
      cursor.el.style.setProperty('--cursor-gray', gray);
    }
    if (flights.some(({ endsAt }) => elapsed < endsAt)) flightFrame = requestAnimationFrame(frame);
    else settleCrew();
  }
  flightFrame = requestAnimationFrame(frame);
}

function settleCrew() {
  cancelAnimationFrame(flightFrame);
  flightFrame = 0;
  campfireSparks.hidden = true;
  finishIntroEdits();
  crew.forEach((cursor, index) => seatCursor(cursor, index));
}

if (!reduceMotion) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    import('./campfire.js').then(({ mountCampfire }) => {
      seats = mountCampfire(campfire);
      if (introDone && !flightFrame) settleCrew();
    }).catch(() => {
      campfire.classList.add('fallback-motion');
    });
  }, { rootMargin: '120px' });
  observer.observe(campfire);
}

async function drawSignature(cursor) {
  const length = signature.getTotalLength();
  const svg = signature.ownerSVGElement;
  let matrix = svg.getScreenCTM();
  if (!matrix) return;
  const first = signature.getPointAtLength(0).matrixTransform(matrix);
  await cursor.move(first.x, first.y, 350);
  const start = performance.now();
  await new Promise(resolve => {
    function frame(now) {
      const t = skipIntro ? 1 : Math.min(1, (now - start) / 760);
      const progress = t * t * (3 - 2 * t);
      signature.style.strokeDashoffset = 1 - progress;
      matrix = svg.getScreenCTM();
      if (matrix) {
        const point = signature.getPointAtLength(length * progress).matrixTransform(matrix);
        cursor.place(point.x, point.y);
      }
      if (t < 1) requestAnimationFrame(frame);
      else resolve();
    }
    requestAnimationFrame(frame);
  });
}

let resizeFrame = 0;
addEventListener('resize', () => {
  if (!introDone) return;
  cancelAnimationFrame(flightFrame);
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(settleCrew);
});
addEventListener('pointerdown', () => { skipIntro = true; }, { once: true });

setupProjects();

if (crewOn) signature.style.strokeDashoffset = 1;
const intro = prepareIntro().then(async () => {
  root.classList.add('ready');
  if (crewOn && !skipIntro) {
    await new Promise(resolve => setTimeout(resolve, 390));
    const rect = shelf.hidden ? stage.getBoundingClientRect() : shelf.getBoundingClientRect();
    for (const [index, cursor] of crew.entries()) {
      cursor.place(rect.left + rect.width * (index + .5) / crew.length, rect.top + rect.height * .35);
      cursor.el.classList.add('in');
    }
    await Promise.all(crew.map(async (cursor, index) => {
      if (index === 2) await drawSignature(cursor);
      await seatCursor(cursor, index, true);
    }));
  }
  signature.style.strokeDashoffset = 0;
  introDone = true;
  settleCrew();
});

campfireTrigger.hidden = false;
campfireTrigger.addEventListener('click', startleCrew);
