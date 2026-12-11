// What the player sees: the ASCII map on a canvas, the panels beside it,
// and the overlays for title, encounter and the run's outcome.
// One job: turn the run's state into a readable screen, every frame the same.
import { currentRegion, regionLabel, sightRadius } from './game.js';
import { GEAR, MAP_H, MAP_W, REGION_NAMES, regionAt, regionOrigin } from './world.js';

const CELL_W = 15;
const CELL_H = 20;
const FONT = '16px "DejaVu Sans Mono", Menlo, Consolas, monospace';

const TILE_STYLE = {
  '#': { fg: '#8a7a5a', bg: '#171310' },
  '.': { fg: '#39424f', bg: '#0d1117' },
  '+': { fg: '#e3b341', bg: '#171310' },
  '=': { fg: '#79c0ff', bg: '#0d1117' },
  '%': { fg: '#ff7b72', bg: '#1a1210' },
  T: { fg: '#3fb950', bg: '#0d1117' },
  O: { fg: '#8b949e', bg: '#0d1117' },
  '~': { fg: '#58a6ff', bg: '#0d1117' },
};

let canvas = null;
let ctx = null;
let els = null;

export function initRender() {
  canvas = document.getElementById('map');
  ctx = canvas.getContext('2d');
  els = {
    seed: document.getElementById('seed'),
    turn: document.getElementById('turn'),
    hp: document.getElementById('hp'),
    phase: document.getElementById('phase'),
    region: document.getElementById('region'),
    questName: document.getElementById('quest-name'),
    questGoal: document.getElementById('quest-goal'),
    questState: document.getElementById('quest-state'),
    clue: document.getElementById('clue'),
    gear: document.getElementById('gear'),
    log: document.getElementById('log'),
    title: document.getElementById('title-screen'),
    encounter: document.getElementById('encounter'),
    outcome: document.getElementById('outcome'),
    seedInput: document.getElementById('seed-input'),
    titleQuest: document.getElementById('title-quest'),
    beginBtn: document.getElementById('begin-btn'),
  };
  return els;
}

function drawCell(x, y, glyph, fg, bg) {
  ctx.fillStyle = bg;
  ctx.fillRect(x * CELL_W, y * CELL_H, CELL_W, CELL_H);
  if (glyph && glyph !== ' ') {
    ctx.fillStyle = fg;
    ctx.font = FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, x * CELL_W + CELL_W / 2, y * CELL_H + CELL_H / 2 + 1);
  }
}

function drawMap(game) {
  const world = game.world;
  const radius = sightRadius(game);
  const px = game.player.x;
  const py = game.player.y;
  const dark = radius < 99;
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      const style = TILE_STYLE[world.grid[y][x]] || TILE_STYLE['.'];
      const dist = Math.max(Math.abs(x - px), Math.abs(y - py));
      if (dark && dist > radius) {
        drawCell(x, y, ' ', '#000', '#05070a');
        continue;
      }
      drawCell(x, y, world.grid[y][x], style.fg, style.bg);
    }
  }
  // Region numbers, dim, at each region's top-left corner: the map reads at a glance.
  for (let r = 1; r <= 9; r += 1) {
    const o = regionOrigin(r);
    const x = o.x + 1;
    const y = o.y + 1;
    if (world.grid[y][x] !== '.') continue;
    if (dark && Math.max(Math.abs(x - px), Math.abs(y - py)) > radius) continue;
    ctx.fillStyle = '#5a6b7d';
    ctx.font = FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(r), x * CELL_W + CELL_W / 2, y * CELL_H + CELL_H / 2 + 1);
  }
  // The old signpost and the Hollow Bell, where they stand.
  const drawMark = (x, y, glyph, color) => {
    if (dark && Math.max(Math.abs(x - px), Math.abs(y - py)) > radius) return;
    drawCell(x, y, glyph, color, '#0d1117');
  };
  drawMark(world.signpost.x, world.signpost.y, '?', '#e3b341');
  drawMark(world.bell.x, world.bell.y, 'B', '#e3b341');
  // Items on the ground.
  for (const item of world.items.values()) {
    if (dark && Math.max(Math.abs(item.x - px), Math.abs(item.y - py)) > radius) continue;
    drawCell(item.x, item.y, item.glyph, item.color, '#0d1117');
  }
  // Monsters.
  for (const m of world.monsters) {
    if (dark && Math.max(Math.abs(m.x - px), Math.abs(m.y - py)) > radius) continue;
    drawCell(m.x, m.y, m.glyph, m.color, '#0d1117');
  }
  // The adventurer.
  drawCell(px, py, '@', '#ffd60a', '#3a2f00');
  if (dark) {
    ctx.fillStyle = '#e3b341';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('DARK — YOU NEED A TORCH', 8, 8);
  }
}

function gearRows(game) {
  const g = game.gear;
  const rows = [];
  for (const key of ['torch', 'cloak', 'rope', 'key', 'chime', 'spear']) {
    rows.push(`<div class="gear-row ${g[key] ? 'have' : 'lack'}"><span class="tick">${g[key] ? '[x]' : '[ ]'}</span> ${GEAR[key].name} <span class="note">— ${GEAR[key].note}</span></div>`);
  }
  if (g.relic) rows.push(`<div class="gear-row have"><span class="tick">[x]</span> Sunstone Relic <span class="note">— the quest itself</span></div>`);
  rows.push(`<div class="gear-row ${g.herbs > 0 ? 'have' : 'lack'}"><span class="tick">[${g.herbs}]</span> Herbs <span class="note">— press E to heal 4 HP</span> <button id="herb-btn" ${g.herbs <= 0 ? 'disabled' : ''}>Use [E]</button></div>`);
  rows.push(`<div class="gear-row ${g.stones > 0 ? 'have' : 'lack'}"><span class="tick">[${g.stones}]</span> Stones <span class="note">— throw to lure a foe away</span></div>`);
  return rows.join('');
}

function renderPanels(game) {
  const world = game.world;
  els.seed.textContent = game.seed;
  els.turn.textContent = String(game.turn);
  els.hp.textContent = `${game.player.hp} / ${game.player.maxHp}`;
  els.hp.className = game.player.hp <= 3 ? 'low' : '';
  els.phase.textContent = game.phase === 'play' ? 'OUTWARD' : game.phase === 'return' ? 'RETURN — THE PASS HAS CHANGED' : game.phase === 'over' ? (game.outcome.win ? 'VICTORY' : 'THE MOUNTAIN KEEPS YOU') : 'TITLE';
  const region = currentRegion(game);
  els.region.textContent = regionLabel(game, region);
  els.questName.textContent = world.quest.name;
  els.questGoal.textContent = world.quest.goal;
  els.questState.textContent = game.questDone ? 'DONE — get back to the Trailhead (Region 1)' : 'In progress';
  els.questState.className = game.questDone ? 'done' : '';
  els.clue.textContent = game.clueFound ? world.quest.clue : 'Not yet found — find the old signpost (?) in the Pinewood (Region 2).';
  els.clue.className = game.clueFound ? 'found' : 'missing';
  els.gear.innerHTML = gearRows(game);
  const herbBtn = document.getElementById('herb-btn');
  if (herbBtn) herbBtn.addEventListener('click', () => window.__mountain.useHerb());
  els.log.innerHTML = game.log.map((line) => `<div>${line}</div>`).join('');
}

function renderEncounter(game) {
  const box = els.encounter;
  if (!game.encounter) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  const m = game.encounter.monster;
  const buttons = game.encounter.options.map((o) => (
    `<button class="choice ${o.disabled ? 'disabled' : ''}" data-choice="${o.id}" ${o.disabled ? 'disabled' : ''}>
      <span class="choice-key">[${o.key}]</span> <span class="choice-label">${o.label}</span>
      <span class="choice-detail">${o.detail}</span>
    </button>`
  )).join('');
  box.innerHTML = `
    <div class="encounter-title">A ${m.name.toUpperCase()} BARS THE WAY!</div>
    <div class="encounter-stats">${m.glyph} ${m.name} — HP ${m.hp}/${m.maxHp} · bite ${m.dmg} · Region ${regionAt(m.x, m.y)} — ${REGION_NAMES[regionAt(m.x, m.y) - 1]}</div>
    <div class="encounter-prompt">An ordinary foe, a real choice — what do you do?</div>
    ${buttons}`;
  box.classList.remove('hidden');
  box.querySelectorAll('button[data-choice]').forEach((btn) => {
    btn.addEventListener('click', () => window.__mountain.choose(btn.dataset.choice));
  });
}

function renderOutcome(game) {
  const box = els.outcome;
  if (game.phase !== 'over' || !game.outcome) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  const o = game.outcome;
  box.innerHTML = `
    <div class="outcome-title ${o.win ? 'win' : 'lose'}">${o.win ? 'YOU CAME DOWN THE MOUNTAIN' : 'THE MOUNTAIN KEEPS YOU'}</div>
    <div class="outcome-cause">${o.win ? 'Quest complete — the mountain lets you go.' : o.cause ? `You died: ${o.cause}.` : 'The run is over.'}</div>
    <div class="outcome-stats">
      <div><span>Seed</span><b>${o.seed}</b></div>
      <div><span>Quest</span><b>${o.quest}</b></div>
      <div><span>Turns</span><b>${o.turns}</b></div>
      <div><span>Foes slain</span><b>${o.kills}</b></div>
      <div><span>Items found</span><b>${o.itemsFound}</b></div>
      <div><span>Regions visited</span><b>${o.regionsVisited} / 9</b></div>
    </div>
    <div class="outcome-hint">Press Enter for a new seed · Press S to try this seed again</div>
    <div class="outcome-credits">An original ASCII roguelike · art &amp; code: original · made for make.fun</div>`;
  box.classList.remove('hidden');
}

function renderTitle(game) {
  const box = els.title;
  if (game.phase !== 'title') {
    box.classList.add('hidden');
    return;
  }
  els.titleQuest.textContent = `Seed ${game.seed} — Quest: ${game.world.quest.name}`;
  els.seedInput.value = game.seed;
  box.classList.remove('hidden');
}

/** Draw everything for the current state. */
export function render(game) {
  drawMap(game);
  renderPanels(game);
  renderEncounter(game);
  renderOutcome(game);
  renderTitle(game);
}
