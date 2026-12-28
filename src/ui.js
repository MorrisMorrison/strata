// The play page. Everything here is DOM; puzzle logic lives in the other modules.

import { dailyPuzzle, practicePuzzle, practiceCode, parseCode, PRACTICE_KINDS, dateKey, EPOCH, puzzleNumber, strengthFor, hasFault, hasCoal } from './daily.js';
import { solutionGrid, layersOf, ROCK_NAMES, SAND, CLAY, STONE, COAL, faultAt } from './model.js';
import { GENERATOR_VERSION } from './generator.js';
import { nextHint } from './human.js';

const EMPTY = -1;
const params = new URLSearchParams(location.search);
const isLocalHost = ['localhost', '127.0.0.1'].includes(location.hostname);
// Development only: ?today=YYYY-MM-DD pretends it's another day (for testing the archive and streaks).
const fakeToday = isLocalHost && /^\d{4}-\d{2}-\d{2}$/.test(params.get('today') ?? '') ? params.get('today') : null;
const today = fakeToday ?? dateKey();
// ?date= plays a past day from the archive. Future days only on localhost (for development).
const asked = params.get('date') ?? '';
const key =
  /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked >= EPOCH && (asked <= today || isLocalHost) ? asked : today;
// ?practice=<kind>-<seed> plays an extra puzzle outside the daily calendar.
const practiceMatch = /^(gentle|deep|fault|coal)-(\d{1,9})$/.exec(params.get('practice') ?? '');
const practice = practiceMatch ? { kind: practiceMatch[1], seed: +practiceMatch[2] } : null;
const fromArchive = !!practice || key !== today; // neither counts towards the streak
const daily = practice ? practicePuzzle(practice.kind, practice.seed) : dailyPuzzle(key);
const { puzzle, solution } = daily;
const { w, h, clues } = puzzle;
const layers = layersOf(puzzle); // top to bottom
const rank = (v) => layers.indexOf(v);
const isCoal = layers.includes(COAL);
const answer = solutionGrid(solution, h, layers);
// Practice keeps one save slot (the puzzle in progress), so old practice boards don't pile up.
const storeKey = practice ? 'strata:practice' : `strata:v${GENERATOR_VERSION}:${key}`;

// ---------- state ----------
const locked = Array.from({ length: h }, (_, r) => Array(w).fill(r === 0 || r === h - 1));
let cells = Array.from({ length: h }, (_, r) => Array(w).fill(r === 0 ? SAND : r === h - 1 ? STONE : EMPTY));
for (const s of clues.samples) {
  cells[s.row][s.col] = s.rock;
  locked[s.row][s.col] = true;
}
let elapsed = 0;
let hintsUsed = 0;
let touched = false; // has the player painted anything yet (for the archive's "in progress")
let solved = false;
let first = null; // { elapsed, hints } of the first solve; kept when the puzzle is played again
let brush = CLAY;
const undoStack = [];

const saved = load();
if (saved) {
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (!locked[r][c]) cells[r][c] = saved.cells[r][c];
  elapsed = saved.elapsed ?? 0;
  solved = !!saved.solved;
  hintsUsed = saved.hints ?? 0;
  touched = !!saved.touched;
  first = saved.first ?? (saved.solved ? { elapsed: saved.elapsed ?? 0, hints: saved.hints ?? 0 } : null);
}

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(storeKey));
    if (practice && v?.id !== daily.key) return null;
    return v && Array.isArray(v.cells) && v.cells.length === h ? v : null;
  } catch {
    return null;
  }
}
function save() {
  try {
    localStorage.setItem(storeKey, JSON.stringify({ id: daily.key, cells, elapsed, solved, hints: hintsUsed, touched, first }));
  } catch { /* storage full or blocked: play on without saving */ }
}

// ---------- board ----------
const board = document.getElementById('board');
board.parentElement.style.setProperty('--w', w);
board.parentElement.style.setProperty('--h', h);
// Faults: a dashed crack between two columns, with the slip shown above it.
for (const f of puzzle.faults ?? []) {
  const wrap = board.parentElement;
  wrap.classList.add('has-fault');
  const crack = document.createElement('div');
  crack.className = 'fault';
  crack.style.setProperty('--fc', f.col + 1);
  crack.setAttribute('role', 'img');
  crack.setAttribute(
    'aria-label',
    `Fault between columns ${f.col + 1} and ${f.col + 2}: the right side is ${Math.abs(f.shift)} row${Math.abs(f.shift) > 1 ? 's' : ''} ${f.shift > 0 ? 'lower' : 'higher'}`,
  );
  const label = document.createElement('span');
  label.className = 'fault-label';
  label.textContent = `${f.shift > 0 ? '↓' : '↑'}${Math.abs(f.shift)}`;
  crack.appendChild(label);
  wrap.appendChild(crack);
}
const cellEls = [];
const rowChips = []; // {el, clue}
const colChips = [];
const dot = (rock) => `<span class="dot rock-${rock}"></span>`;
const chip = (clue, label) => {
  const el = document.createElement('span');
  el.className = 'chip';
  el.innerHTML = `${dot(clue.rock)}${clue.count}`;
  el.setAttribute('aria-label', label);
  return el;
};

for (let r = 0; r < h; r++) {
  const rowEls = [];
  for (let c = 0; c < w; c++) {
    const b = document.createElement('button');
    b.className = 'cell';
    b.dataset.r = r;
    b.dataset.c = c;
    b.setAttribute('role', 'gridcell');
    if (locked[r][c]) b.classList.add('locked');
    if (clues.samples.some((s) => s.row === r && s.col === c)) b.classList.add('sample');
    board.appendChild(b);
    rowEls.push(b);
  }
  cellEls.push(rowEls);
  const side = document.createElement('div');
  side.className = 'clues-row';
  for (const k of clues.rows.filter((x) => x.row === r).sort((x, y) => x.rock - y.rock)) {
    const el = chip(k, `Row ${r + 1}: ${k.count} ${ROCK_NAMES[k.rock]}`);
    side.appendChild(el);
    rowChips.push({ el, clue: k });
  }
  board.appendChild(side);
}
for (let c = 0; c < w; c++) {
  const under = document.createElement('div');
  under.className = 'clues-col';
  for (const k of clues.cols.filter((x) => x.col === c)) {
    const el = chip(k, `Column ${c + 1}: ${ROCK_NAMES[k.rock]} ${k.count} thick`);
    under.appendChild(el);
    colChips.push({ el, clue: k });
  }
  board.appendChild(under);
}

const breaksEl = document.getElementById('breaks');
const rowWord = (n) => `${n} row${n === 1 ? '' : 's'}`;

function render() {
  const breaks = []; // plain-words reasons for everything shown in red
  const jumps = []; // rule-2 breaks, listed under one explanation
  const disordered = []; // columns whose rocks aren't in the layers' top-to-bottom order
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const el = cellEls[r][c];
      const v = cells[r][c];
      el.className = el.className.replace(/\s?rock-\S+/g, '');
      if (v !== EMPTY) el.classList.add(`rock-${v}`);
      el.setAttribute('aria-label', `Row ${r + 1}, column ${c + 1}: ${v === EMPTY ? 'empty' : ROCK_NAMES[v]}`);
    }
  }
  for (const { el, clue } of rowChips) {
    const n = cells[clue.row].filter((x) => x === clue.rock).length;
    const full = cells[clue.row].every((x) => x !== EMPTY);
    const over = n > clue.count || (full && n !== clue.count);
    el.classList.toggle('over', over);
    el.classList.toggle('met', full && n === clue.count);
    if (over) breaks.push(`Row ${clue.row + 1} should have ${clue.count} ${ROCK_NAMES[clue.rock]}, not ${n}.`);
  }
  const profile = []; // per column: [a, b] if fully painted in a legal order, else null
  for (let c = 0; c < w; c++) {
    const col = cells.map((row) => row[c]);
    let bad = false;
    let last = 0;
    for (const v of col) {
      if (v === EMPTY) continue;
      if (rank(v) < last) bad = true;
      last = rank(v);
    }
    const full = col.every((v) => v !== EMPTY);
    if (bad) disordered.push(c + 1);
    const missing = full && !bad ? layers.slice(1, -1).filter((x) => !col.includes(x)) : [];
    if (missing.length) {
      bad = true;
      breaks.push(`Column ${c + 1} needs at least one ${missing.map((x) => ROCK_NAMES[x]).join(' and one ')} between its sand and stone.`);
    }
    profile.push(full && !bad ? layers.slice(1).map((x) => col.indexOf(x)) : null);
    for (let r = 0; r < h; r++) cellEls[r][c].classList.toggle('col-bad', bad);
  }
  // Rule 2 (or a fault's exact slip) between neighbouring finished columns.
  for (let c = 0; c + 1 < w; c++) {
    const p = profile[c];
    const q = profile[c + 1];
    const slip = faultAt(puzzle.faults, c);
    const off = (j) => (slip == null ? Math.abs(p[j] - q[j]) > 1 : q[j] - p[j] !== slip);
    const layer = p && q ? p.findIndex((_, j) => off(j)) : -1;
    if (layer >= 0) {
      const [x, y] = [c + 1, c + 2];
      const name = ROCK_NAMES[layers[layer + 1]];
      const [from, to] = [p[layer] + 1, q[layer] + 1];
      breaks.push(
        slip == null
          ? (jumps.push(`• Columns ${x}–${y}: the ${name} starts at row ${from}, then row ${to}`), null)
          : `Across the fault, column ${y}'s ${name} must start exactly ${rowWord(Math.abs(slip))} ${slip > 0 ? 'lower' : 'higher'} than column ${x}'s: row ${from + slip}, not row ${to}.`,
      );
      for (let r = 0; r < h; r++) {
        cellEls[r][c].classList.add('col-bad');
        cellEls[r][c + 1].classList.add('col-bad');
      }
    }
  }
  for (const { el, clue } of colChips) {
    const col = cells.map((row) => row[clue.col]);
    const n = col.filter((x) => x === clue.rock).length;
    const full = col.every((x) => x !== EMPTY);
    const over = n > clue.count || (full && n !== clue.count);
    el.classList.toggle('over', over);
    el.classList.toggle('met', full && n === clue.count);
    if (over) breaks.push(`Column ${clue.col + 1} should have ${clue.count} ${ROCK_NAMES[clue.rock]}, not ${n}.`);
  }
  board.classList.toggle('solved', solved);
  if (disordered.length) {
    const list = disordered.length > 1 ? `columns ${disordered.slice(0, -1).join(', ')} and ${disordered.at(-1)}` : `column ${disordered[0]}`;
    breaks.unshift(`${isCoal ? 'Sand, clay, coal and stone' : 'Sand, clay and stone'} go top to bottom, in that order. That isn't so in ${list}.`);
  }
  if (jumps.length) {
    breaks.push(
      ["Layers don't jump: from one column to the next, a layer can start at most one row higher or lower.", ...jumps].join('\n'),
    );
  }
  const shown = breaks.filter(Boolean);
  breaksEl.hidden = solved || !shown.length;
  breaksEl.textContent = shown.join('\n');
}

// ---------- painting ----------
let painting = null; // value being painted during a stroke

function paintAt(el) {
  if (!el || !el.classList.contains('cell') || solved) return;
  const r = +el.dataset.r;
  const c = +el.dataset.c;
  if (locked[r][c] || cells[r][c] === painting) return;
  cells[r][c] = painting;
  touched = true;
  clearHint();
  render();
}

board.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.cell');
  if (!el || solved) return;
  const r = +el.dataset.r;
  const c = +el.dataset.c;
  if (locked[r][c]) return;
  undoStack.push(cells.map((row) => row.slice()));
  if (undoStack.length > 200) undoStack.shift();
  // Tapping a cell that already has the brush's rock clears it; the stroke then erases.
  painting = cells[r][c] === brush ? EMPTY : brush;
  lastPoint = [e.clientX, e.clientY];
  paintAt(el);
  e.preventDefault();
});
let lastPoint = null;
window.addEventListener('pointermove', (e) => {
  if (painting === null) return;
  // Walk the segment since the last event so a fast swipe doesn't skip cells.
  const [x0, y0] = lastPoint ?? [e.clientX, e.clientY];
  const dist = Math.hypot(e.clientX - x0, e.clientY - y0);
  const steps = Math.max(1, Math.ceil(dist / 6));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    paintAt(document.elementFromPoint(x0 + (e.clientX - x0) * t, y0 + (e.clientY - y0) * t));
  }
  lastPoint = [e.clientX, e.clientY];
});
const endStroke = () => {
  if (painting === null) return;
  painting = null;
  lastPoint = null;
  save();
  checkWin();
};
window.addEventListener('pointerup', endStroke);
window.addEventListener('pointercancel', endStroke);

// ---------- brushes, tools ----------
const brushEls = [...document.querySelectorAll('.brush')];
function setBrush(v) {
  brush = v;
  for (const b of brushEls) b.setAttribute('aria-checked', String(+b.dataset.brush === v));
}
for (const b of brushEls) b.addEventListener('click', () => setBrush(+b.dataset.brush));
window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('dialog')) return;
  if (e.key === '1') setBrush(SAND);
  else if (e.key === '2') setBrush(CLAY);
  else if (e.key === '3') setBrush(STONE);
  else if (e.key === '4' && isCoal) setBrush(COAL);
  else if (e.key === '0') setBrush(EMPTY);
  else if ((e.ctrlKey || e.metaKey) && e.key === 'z') undo();
});
setBrush(CLAY);

function undo() {
  if (solved || !undoStack.length) return;
  cells = undoStack.pop();
  clearHint();
  render();
  save();
}
document.getElementById('undo-btn').addEventListener('click', undo);
const resetBtn = document.getElementById('reset-btn');
const syncResetLabel = () => (resetBtn.querySelector('.lbl').textContent = solved ? 'Play again' : 'Start over');
resetBtn.addEventListener('click', () => {
  if (solved) {
    // Replay: a fresh grid, timer and hint count. The first result stays in the archive, stats and share line.
    if (!confirm('Play this puzzle again? Your first result is kept.')) return;
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (!locked[r][c]) cells[r][c] = EMPTY;
    undoStack.length = 0;
    solved = false;
    elapsed = 0;
    hintsUsed = 0;
    touched = false;
    timerEl.textContent = fmt(elapsed);
    clearHint();
    syncResetLabel();
    render();
    save();
    return;
  }
  if (!confirm('Clear the grid and start over?')) return;
  undoStack.push(cells.map((row) => row.slice()));
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (!locked[r][c]) cells[r][c] = EMPTY;
  clearHint();
  render();
  save();
});

// ---------- timer ----------
const timerEl = document.getElementById('timer');
const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
timerEl.textContent = fmt(elapsed);
setInterval(() => {
  if (solved || document.hidden) return;
  elapsed++;
  timerEl.textContent = fmt(elapsed);
  if (elapsed % 5 === 0) save();
}, 1000);

// ---------- win ----------
function checkWin() {
  if (solved) return;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (cells[r][c] !== answer[r][c]) return;
  solved = true;
  if (!first) first = { elapsed, hints: hintsUsed };
  syncResetLabel();
  save();
  recordStats();
  render();
  setTimeout(showWin, 450);
}

const level = isCoal ? 'Coal' : (daily.strength === 'plain' ? 'Gentle' : 'Deep') + (puzzle.faults ? ' · Fault' : '');
const title = practice ? 'practice' : `#${daily.number}`;
const practiceUrl = (kind) => {
  const dev = fakeToday ? `&today=${fakeToday}` : '';
  return `?practice=${kind}-${Math.floor(Math.random() * 1e6)}${dev}`;
};

function recordStats() {
  try {
    const s = JSON.parse(localStorage.getItem('strata:stats')) ?? { solved: 0, streak: 0, best: 0, last: null };
    if (fromArchive || s.last === key) return; // the streak only counts each day's own puzzle
    const prev = new Date(key + 'T12:00:00');
    prev.setDate(prev.getDate() - 1);
    s.streak = s.last === dateKey(prev) ? s.streak + 1 : 1;
    s.best = Math.max(s.best, s.streak);
    s.solved += 1;
    s.last = key;
    localStorage.setItem('strata:stats', JSON.stringify(s));
  } catch { /* no storage, no stats */ }
}

function showWin() {
  const again = first && (first.elapsed !== elapsed || first.hints !== hintsUsed);
  document.getElementById('win-text').textContent = again
    ? `Solved again in ${fmt(elapsed)}${hintNote()}. First time: ${fmt(first.elapsed)}${hintNote(first.hints)}.`
    : `Strata ${title} (${level}) in ${fmt(elapsed)}${hintNote()}.`;
  try {
    const s = JSON.parse(localStorage.getItem('strata:stats'));
    if (s) document.getElementById('win-stats').textContent = `Solved ${s.solved} · streak ${s.streak} · best ${s.best}`;
  } catch { /* ignore */ }
  document.getElementById('win').showModal();
}

document.getElementById('share-btn').addEventListener('click', async (e) => {
  // Spoiler-free: the shape of the land isn't shared, only the day and the time.
  // The share line is always the first solve.
  const { elapsed: t, hints: n } = first ?? { elapsed, hints: hintsUsed };
  const text = `Strata ${title} · ${level} · ${fmt(t)}${n ? ` · ${n} hint${n > 1 ? 's' : ''}` : ''} ⛰️`;
  try {
    await navigator.clipboard.writeText(text);
    e.target.textContent = 'Copied';
  } catch {
    e.target.textContent = text;
  }
});

// ---------- header, help ----------
const pretty = new Date(key + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const code = practice ? practiceCode(practice.kind, practice.seed) : `#${daily.number}`;
document.getElementById('meta').textContent = practice ? `Practice · ${level} · ${code}` : `#${daily.number} · ${pretty} · ${level}`;
if (practice) {
  // After solving a practice puzzle, offer the next one of the same kind.
  const next = document.getElementById('practice-next');
  next.href = practiceUrl(practice.kind);
  next.hidden = false;
  document.getElementById('win-stats').hidden = true;
  document.getElementById('share-btn').hidden = true; // a random practice puzzle isn't worth sharing
}
for (const a of document.querySelectorAll('[data-practice]')) {
  a.addEventListener('click', () => (a.href = practiceUrl(a.dataset.practice)));
  a.href = practiceUrl(a.dataset.practice);
}
document.getElementById('today-link').hidden = !fromArchive;

// ---------- archive ----------
const archive = document.getElementById('archive');
const fmtDay = (k) => new Date(k + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
function dayStatus(k) {
  try {
    const v = JSON.parse(localStorage.getItem(`strata:v${GENERATOR_VERSION}:${k}`));
    if (!v) return { text: '', cls: '' };
    const f = v.first ?? (v.solved ? { elapsed: v.elapsed ?? 0, hints: v.hints ?? 0 } : null);
    if (f) return { text: `✓ ${fmt(f.elapsed)}${f.hints ? ` · ${f.hints} hint${f.hints > 1 ? 's' : ''}` : ''}`, cls: 'done' };
    if (v.touched) return { text: 'in progress', cls: 'started' };
    return { text: '', cls: '' };
  } catch {
    return { text: '', cls: '' };
  }
}
function buildArchive() {
  const list = document.getElementById('archive-list');
  list.textContent = '';
  const d = new Date(today + 'T12:00:00');
  for (let k = today; k >= EPOCH; d.setDate(d.getDate() - 1), k = dateKey(d)) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    const dev = fakeToday ? `today=${fakeToday}` : '';
    a.href = k === today ? `./${dev ? `?${dev}` : ''}` : `?date=${k}${dev ? `&${dev}` : ''}`;
    if (k === key) a.setAttribute('aria-current', 'page');
    const kind = hasCoal(k) ? 'Coal' : (strengthFor(k) === 'plain' ? 'Gentle' : 'Deep') + (hasFault(k) ? ' · Fault' : '');
    const st = dayStatus(k);
    a.innerHTML = `<span class="a-num">#${puzzleNumber(k)}</span><span class="a-day">${k === today ? 'Today' : fmtDay(k)}</span><span class="a-kind">${kind}</span><span class="a-status ${st.cls}">${st.text}</span>`;
    li.appendChild(a);
    list.appendChild(li);
  }
}
// ---------- codes: open the same puzzle as a friend ----------
const codeInput = document.getElementById('code-input');
const codeMsg = document.getElementById('code-msg');
document.getElementById('code-here').textContent = code;
document.getElementById('code-copy').addEventListener('click', async (e) => {
  try {
    await navigator.clipboard.writeText(`Strata puzzle ${code}: ${location.origin}${location.pathname}?${practice ? `practice=${practice.kind}-${practice.seed}` : `date=${key}`}`);
    e.target.textContent = 'Copied';
  } catch {
    e.target.textContent = 'Copy failed';
  }
});
document.getElementById('code-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const found = parseCode(codeInput.value);
  const dev = fakeToday ? `&today=${fakeToday}` : '';
  if (!found) {
    codeMsg.textContent = 'That code doesn\'t look right. Codes look like D-482193 (practice) or #5 (a daily).';
  } else if (found.practice) {
    location.href = `?practice=${found.practice.kind}-${found.practice.seed}${dev}`;
  } else if (found.date < EPOCH) {
    codeMsg.textContent = 'Strata started with #1, so there\'s no earlier puzzle.';
  } else if (found.date > today && !isLocalHost) {
    codeMsg.textContent = 'That daily isn\'t out yet. Come back on its day!';
  } else {
    location.href = found.date === today ? `./${dev ? `?${dev.slice(1)}` : ''}` : `?date=${found.date}${dev}`;
  }
});

document.getElementById('archive-btn').addEventListener('click', () => {
  codeMsg.textContent = '';
  buildArchive();
  archive.showModal();
});
const help = document.getElementById('help');
document.getElementById('help-btn').addEventListener('click', () => help.showModal());
document.getElementById('rule-fault').hidden = !puzzle.faults;
document.getElementById('rule-coal').hidden = !isCoal;
document.getElementById('brush-coal').hidden = !isCoal;
document.querySelector('.help-art .g-coal').style.display = isCoal ? '' : 'none';
// Show the rules the first time, and again the first time a player meets a fault or coal.
const helpKey = puzzle.faults ? 'strata:seen-fault-help' : isCoal ? 'strata:seen-coal-help' : 'strata:seen-help';
if (!localStorage.getItem(helpKey)) {
  help.showModal();
  try {
    localStorage.setItem(helpKey, '1');
    localStorage.setItem('strata:seen-help', '1');
  } catch { /* ignore */ }
}

render();
syncResetLabel();

// ---------- hints ----------
const hintEl = document.getElementById('hint');
const hintNote = (n = hintsUsed) => (n ? ` with ${n} hint${n > 1 ? 's' : ''}` : ' without hints');
function clearHint() {
  hintEl.hidden = true;
  for (const el of board.querySelectorAll('.hinted')) el.classList.remove('hinted');
  for (const el of board.querySelectorAll('.hint-col')) el.classList.remove('hint-col');
}
document.getElementById('hint-btn').addEventListener('click', () => {
  if (solved) return;
  // Pressing Hint again before changing anything shows the same hint: that doesn't count twice.
  const repeat = !hintEl.hidden;
  clearHint();
  const hint = nextHint(puzzle, cells, answer);
  // Any real help counts: the next step, and "something in column N isn't right".
  if (hint.kind !== 'none' && !repeat) {
    hintsUsed++;
    save();
  }
  if (hint.kind === 'step') {
    for (const [r, c] of hint.cells) cellEls[r][c].classList.add('hinted');
  } else if (hint.kind === 'mistake') {
    for (let r = 0; r < h; r++) cellEls[r][hint.col].classList.add('hint-col');
  }
  hintEl.textContent = hint.text;
  hintEl.hidden = false;
});

// ---------- feedback ----------
// No server: the player shares a ready-made message (their note, the puzzle, the board) however they like.
const feedback = document.getElementById('feedback');
const feedbackText = document.getElementById('feedback-text');
const feedbackStatus = document.getElementById('feedback-status');
function feedbackMessage() {
  const where = practice ? `?practice=${practice.kind}-${practice.seed}` : `?date=${key}`;
  const state = solved ? 'solved' : touched ? 'in progress' : 'not started';
  const grid = cells.map((row) => row.map((v) => (v === EMPTY ? '.' : 'SCTK'[v])).join('')).join('\n');
  return [
    feedbackText.value.trim() || '(no note)',
    '',
    `— Strata ${title} · ${level} · ${fmt(elapsed)} · ${hintsUsed} hint${hintsUsed === 1 ? '' : 's'} · ${state}`,
    `${location.origin}${location.pathname}${where}`,
    `Board (S sand, C clay, ${isCoal ? 'K coal, ' : ''}T stone, . empty):`,
    grid,
  ].join('\n');
}
for (const b of document.querySelectorAll('[data-feedback]')) {
  b.addEventListener('click', () => {
    b.closest('dialog')?.close();
    feedbackStatus.textContent = '';
    feedback.showModal();
    feedbackText.focus();
  });
}
document.getElementById('feedback-send').addEventListener('click', async () => {
  const text = feedbackMessage();
  // Phones: the share sheet (WhatsApp, Signal, mail...). Desktop: copy to the clipboard.
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text });
      feedbackStatus.textContent = 'Thanks!';
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    feedbackStatus.textContent = 'Copied. Paste it into a message to whoever shared Strata with you. Thanks!';
  } catch {
    feedbackStatus.textContent = 'Copying failed. Select the text below and copy it yourself.';
    feedbackText.value = text;
    feedbackText.select();
  }
});

// Tell the boot script in index.html that the app started (see the comment there).
window.strataStarted = true;
