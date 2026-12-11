// The screenshot scenes behind ?shot=cover|encounter|return|end.
// Each one drives the real game to a fixed moment of one fixed seed
// (MTN-7741: the curse quest), using the game's own rules where a player
// could get there, so every frame is what the game really looks like.
// The first by name is the cover: the map, the seed, the region, the quest,
// the true clue and the gear, all readable at a glance.
import { movePlayer, stageOutcome, stageQuestComplete } from './game.js';
import { MONSTER_TYPES, itemAt, monsterAt, regionOrigin } from './world.js';

/** The nearest free floor tile in a region to (cx, cy): no wall, foe or item. */
function freeTileNear(world, region, cx, cy) {
  const o = regionOrigin(region);
  const candidates = [];
  for (let y = o.y + 1; y < o.y + 10; y += 1) {
    for (let x = o.x + 1; x < o.x + 18; x += 1) {
      if (world.grid[y][x] !== '.') continue;
      candidates.push([x, y]);
    }
  }
  candidates.sort((a, b) => (Math.abs(a[0] - cx) + Math.abs(a[1] - cy)) - (Math.abs(b[0] - cx) + Math.abs(b[1] - cy)));
  for (const [x, y] of candidates) {
    if (monsterAt(world, x, y) || itemAt(world, x, y)) continue;
    if (x === world.signpost.x && y === world.signpost.y) continue;
    if (x === world.bell.x && y === world.bell.y) continue;
    return [x, y];
  }
  return [cx, cy];
}

function placePlayer(game, region, cx, cy) {
  const [x, y] = freeTileNear(game.world, region, cx, cy);
  game.player.x = x;
  game.player.y = y;
  game.regionsVisited.add(region);
  return [x, y];
}

function takeItem(game, kind) {
  for (const [k, item] of game.world.items) {
    if (item.kind === kind) game.world.items.delete(k);
  }
}

function setLog(game, lines) {
  game.log = [...lines];
}

/** Set `game` (already started) to the named scene. */
export function stageShot(name, game) {
  const world = game.world;
  if (name === 'encounter') {
    // An ordinary encounter, mid-climb, with a real choice open.
    const [px, py] = placePlayer(game, 3, 42, 5);
    game.turn = 24;
    game.regionsVisited = new Set([1, 2, 3]);
    game.gear.torch = true;
    game.gear.stones = 2;
    game.gear.herbs = 1;
    game.clueFound = true;
    takeItem(game, 'torch');
    // A wolf steps in beside the adventurer; walking into it opens the choice.
    const t = MONSTER_TYPES.wolf;
    let wx = px + 1;
    let wy = py;
    if (world.grid[wy][wx] !== '.' || monsterAt(world, wx, wy) || itemAt(world, wx, wy)) { wx = px; wy = py + 1; }
    const wolf = { id: 700, type: 'wolf', glyph: t.glyph, name: t.name, hp: t.hp, maxHp: t.hp, dmg: t.dmg, aggro: t.aggro, color: t.color, x: wx, y: wy };
    world.monsters.push(wolf);
    setLog(game, [
      'Region 3 — Goat Crags.',
      'An ordinary foe, a real choice — what do you do?',
    ]);
    movePlayer(game, wx - px, wy - py);
    return;
  }
  if (name === 'return') {
    // The quest is done and the pass has changed behind the adventurer.
    game.turn = 63;
    game.kills = 4;
    game.itemsFound = 7;
    game.regionsVisited = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    game.gear.torch = true;
    game.gear.cloak = true;
    game.gear.rope = true;
    game.gear.key = true;
    game.gear.chime = true;
    game.gear.herbs = 1;
    game.gear.stones = 1;
    game.clueFound = true;
    for (const kind of ['torch', 'cloak', 'rope', 'key', 'chime']) takeItem(game, kind);
    stageQuestComplete(game);
    placePlayer(game, 6, 44, 16);
    return;
  }
  if (name === 'end') {
    // Death ends the run, and the run reports its outcome.
    game.turn = 87;
    game.kills = 5;
    game.itemsFound = 6;
    game.regionsVisited = new Set([1, 2, 3, 4, 5, 6, 7]);
    game.gear.torch = true;
    game.gear.cloak = true;
    game.gear.rope = true;
    game.gear.herbs = 0;
    game.gear.stones = 1;
    game.clueFound = true;
    for (const kind of ['torch', 'cloak', 'rope']) takeItem(game, kind);
    placePlayer(game, 6, 44, 16);
    game.player.hp = 0;
    stageOutcome(game, false, 'slain by a Wolf in Region 6');
    return;
  }
  // The cover: early climb, the true clue just read, the map wide open.
  const [px, py] = placePlayer(game, 2, 24, 5);
  game.turn = 6;
  game.regionsVisited = new Set([1, 2]);
  game.gear.torch = true;
  game.gear.stones = 3;
  game.gear.herbs = 1;
  game.clueFound = true;
  takeItem(game, 'torch');
  takeItem(game, 'stone');
  const t = MONSTER_TYPES.crow;
  const [cx, cy] = freeTileNear(world, 2, px + 3, py + 2);
  world.monsters.push({ id: 701, type: 'crow', glyph: t.glyph, name: t.name, hp: t.hp, maxHp: t.hp, dmg: t.dmg, aggro: t.aggro, color: t.color, x: cx, y: cy });
  setLog(game, [
    'You read the old signpost. Its carving is the truth — see the CLUE panel.',
    'Picked up the Torch — lights the Dark Hollow.',
  ]);
}
