// The mountain itself: a seeded pass of nine connected regions.
// One job: build the map, the quest, the gear and the monsters from a seed,
// and change the pass when the adventurer turns back through it.
//
// Layout: a 54 x 30 grid, nine rooms in a 3 x 3 grid (each 18 x 10).
// Region numbers run 1..9, left to right, top to bottom:
//   1 Trailhead   2 Pinewood    3 Goat Crags
//   4 Old Mill    5 Icefall     6 Crow's Nest
//   7 Dark Hollow 8 Old Chapel  9 Summit Shrine
import { chance, int, makeRng, pick } from './rng.js';

export const MAP_W = 54;
export const MAP_H = 30;
export const REGION_W = 18;
export const REGION_H = 10;

export const REGION_NAMES = [
  'Trailhead', 'Pinewood', 'Goat Crags',
  'Old Mill', 'Icefall', "Crow's Nest",
  'Dark Hollow', 'Old Chapel', 'Summit Shrine',
];

export const QUESTS = {
  relic: {
    id: 'relic',
    name: 'Recover the Sunstone Relic',
    short: 'RELIC',
    goal: 'Carry the Sunstone Relic out of the Summit Shrine (Region 9) and walk back down to the Trailhead (Region 1).',
    clue: 'The Sunstone Relic waits in the Summit Shrine (Region 9). The shrine gate needs the Iron Key, lost in the Icefall (Region 5). Bring a Warm Cloak — the Icefall bites the unprepared.',
    targetRegion: 9,
  },
  curse: {
    id: 'curse',
    name: 'Break the Curse of the Hollow Bell',
    short: 'CURSE',
    goal: 'Ring the Hollow Bell in the Old Chapel (Region 8) with the Silver Chime, then walk back down to the Trailhead (Region 1).',
    clue: 'The Hollow Bell hangs in the Old Chapel (Region 8). It rings only for the Silver Chime, where the crows nest (Region 6). The bridge past the Dark Hollow is broken — carry a Rope.',
    targetRegion: 8,
  },
  beast: {
    id: 'beast',
    name: 'Drive Out the Pale Beast',
    short: 'BEAST',
    goal: 'Drive the Pale Beast from the Summit Shrine (Region 9) with the Hunting Spear, then walk back down to the Trailhead (Region 1).',
    clue: 'The Pale Beast dens in the Summit Shrine (Region 9). Only a Hunting Spear will drive it out — one rests in the Crow\u2019s Nest (Region 6). The shrine gate needs the Iron Key from the Icefall (Region 5).',
    targetRegion: 9,
  },
};

export const MONSTER_TYPES = {
  wolf: { glyph: 'w', name: 'Wolf', hp: 6, dmg: 2, aggro: 6, color: '#e5534b' },
  crow: { glyph: 'c', name: 'Crow', hp: 3, dmg: 1, aggro: 4, color: '#8b949e' },
  marten: { glyph: 'm', name: 'Pine Marten', hp: 4, dmg: 1, aggro: 5, color: '#d29922' },
  goat: { glyph: 'g', name: 'Mountain Goat', hp: 5, dmg: 1, aggro: 3, color: '#e3b341' },
  bat: { glyph: 'b', name: 'Cave Bat', hp: 2, dmg: 1, aggro: 4, color: '#bc8cff' },
  sprite: { glyph: 's', name: 'Rock Sprite', hp: 5, dmg: 2, aggro: 5, color: '#79c0ff' },
  beast: { glyph: 'W', name: 'Pale Beast', hp: 12, dmg: 3, aggro: 0, color: '#f0f6fc' },
};

export const GEAR = {
  torch: { name: 'Torch', glyph: '*', color: '#e3b341', note: 'lights the Dark Hollow' },
  cloak: { name: 'Warm Cloak', glyph: '*', color: '#79c0ff', note: 'keeps out the Icefall cold' },
  rope: { name: 'Rope', glyph: '*', color: '#d29922', note: 'crosses the broken bridge' },
  key: { name: 'Iron Key', glyph: '*', color: '#c9d1d9', note: 'opens the shrine gate' },
  chime: { name: 'Silver Chime', glyph: '*', color: '#bc8cff', note: 'rings the Hollow Bell' },
  spear: { name: 'Hunting Spear', glyph: '*', color: '#ff7b72', note: 'drives out the Pale Beast' },
  herb: { name: 'Herbs', glyph: '*', color: '#3fb950', note: 'press E to heal 4 HP' },
  stone: { name: 'Stones', glyph: '*', color: '#8b949e', note: 'throw to lure a foe away' },
  relic: { name: 'Sunstone Relic', glyph: '$', color: '#ffd60a', note: 'the quest itself' },
};

/** Region number (1..9) of a tile, or 0 outside the map. */
export function regionAt(x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return 0;
  return Math.floor(y / REGION_H) * 3 + Math.floor(x / REGION_W) + 1;
}

/** Top-left tile of a region (1..9). */
export function regionOrigin(region) {
  const r = region - 1;
  return { x: (r % 3) * REGION_W, y: Math.floor(r / 3) * REGION_H };
}

function key(x, y) {
  return `${x},${y}`;
}

/** Build the whole world from a seed string. */
export function genWorld(seedText) {
  const rng = makeRng(seedText);
  const quest = pick(rng, [QUESTS.relic, QUESTS.curse, QUESTS.beast]);

  // ---- bare grid: floor everywhere, walls on the outer edge ----
  const grid = [];
  for (let y = 0; y < MAP_H; y += 1) {
    const row = [];
    for (let x = 0; x < MAP_W; x += 1) {
      row.push(x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1 ? '#' : '.');
    }
    grid.push(row);
  }

  // ---- region boundary walls with one door gap each ----
  // doors: { a, b, vertical, at, tiles: [[x,y],...] } — a/b are the regions joined.
  const doors = [];
  // Vertical boundaries x=18 (1|2, 4|5, 7|8) and x=36 (2|3, 5|6, 8|9).
  for (const bx of [REGION_W, REGION_W * 2]) {
    for (let row = 0; row < 3; row += 1) {
      const y0 = row * REGION_H;
      const gy = int(rng, y0 + 2, y0 + REGION_H - 3);
      for (let y = y0 + 1; y < y0 + REGION_H; y += 1) {
        if (y === gy || y === gy + 1) continue;
        grid[y][bx] = '#';
      }
      const a = row * 3 + (bx === REGION_W ? 1 : 2);
      const b = a + 1;
      doors.push({ a, b, vertical: true, at: gy, tiles: [[bx, gy], [bx, gy + 1]] });
    }
  }
  // Horizontal boundaries y=10 (1-3 | 4-6) and y=20 (4-6 | 7-9).
  for (const by of [REGION_H, REGION_H * 2]) {
    for (let col = 0; col < 3; col += 1) {
      const x0 = col * REGION_W;
      const gx = int(rng, x0 + 3, x0 + REGION_W - 4);
      for (let x = x0 + 1; x < x0 + REGION_W; x += 1) {
        if (x === gx || x === gx + 1) continue;
        grid[by][x] = '#';
      }
      const a = (by === REGION_H ? 0 : 1) * 3 + col + 1;
      const b = a + 3;
      doors.push({ a, b, vertical: false, at: gx, tiles: [[gx, by], [gx + 1, by]] });
    }
  }

  // ---- the broken bridge: the door between regions 7 and 8 is a rope bridge ----
  const bridgeDoor = doors.find((d) => (d.a === 7 && d.b === 8));
  for (const [x, y] of bridgeDoor.tiles) grid[y][x] = '=';
  bridgeDoor.bridge = true;

  // ---- the shrine alcove in region 9: walled, one locked gate ----
  // Alcove interior x 48..52, y 21..24; west wall x=47, south wall y=25, gate at (47,23).
  for (let y = 21; y <= 24; y += 1) grid[y][47] = '#';
  for (let x = 48; x <= 52; x += 1) grid[25][x] = '#';
  grid[23][47] = '+'; // the shrine gate, locked until the Iron Key opens it
  const gate = { x: 47, y: 23, open: false };

  // ---- scattered features: trees, rocks, a stream (all impassable) ----
  const reserved = new Set();
  const reserve = (x, y) => reserved.add(key(x, y));
  const isFreeFloor = (x, y) => grid[y][x] === '.' && !reserved.has(key(x, y));
  const scatter = (region, glyph, count) => {
    const o = regionOrigin(region);
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 200) {
      guard += 1;
      const x = o.x + int(rng, 2, REGION_W - 3);
      const y = o.y + int(rng, 2, REGION_H - 3);
      if (!isFreeFloor(x, y)) continue;
      grid[y][x] = glyph;
      reserve(x, y);
      placed += 1;
    }
  };
  for (const r of [2, 4, 6]) scatter(r, 'T', int(rng, 4, 6));
  for (const r of [3, 5, 9]) scatter(r, 'O', int(rng, 3, 5));
  scatter(3, '~', 3); // a cold stream across the Goat Crags

  // ---- items: gear placed by region, so the clue's directions are true ----
  const items = new Map(); // "x,y" -> item
  const placeItem = (kind, x, y) => {
    items.set(key(x, y), { kind, x, y, ...GEAR[kind] });
    reserve(x, y);
  };
  placeItem('torch', 28, 6);
  placeItem('rope', 44, 4);
  placeItem('cloak', 8, 14);
  placeItem('key', 27, 14);
  placeItem('chime', 44, 14);
  placeItem('spear', 40, 17);
  placeItem('herb', 10, 5);
  placeItem('herb', 8, 17);
  placeItem('herb', 40, 24);
  placeItem('stone', 22, 7);
  placeItem('stone', 46, 8);
  // The relic waits inside the shrine alcove — but only when it is the quest.
  if (quest.id === 'relic') placeItem('relic', 50, 22);
  const signpost = { x: 26, y: 5 }; // the old signpost: reading it reveals the true clue
  reserve(signpost.x, signpost.y);

  // ---- monsters: ordinary foes, seeded per region ----
  const monsters = [];
  const spawnPlan = [
    [1, ['marten']],
    [2, ['crow', 'marten']],
    [3, ['goat', 'crow']],
    [4, ['marten', 'goat']],
    [5, ['sprite', 'sprite']],
    [6, ['crow', 'marten']],
    [7, ['bat', 'bat', 'sprite']],
    [8, ['bat', 'sprite']],
    [9, ['sprite']],
  ];
  const playerStart = { x: 5, y: 5 };
  reserve(playerStart.x, playerStart.y);
  for (const [region, types] of spawnPlan) {
    const o = regionOrigin(region);
    for (const type of types) {
      let x = 0;
      let y = 0;
      let guard = 0;
      do {
        x = o.x + int(rng, 1, REGION_W - 2);
        y = o.y + int(rng, 1, REGION_H - 2);
        guard += 1;
      } while (!isFreeFloor(x, y) && guard < 200);
      if (!isFreeFloor(x, y)) continue;
      const t = MONSTER_TYPES[type];
      monsters.push({ id: monsters.length, type, glyph: t.glyph, name: t.name, hp: t.hp, maxHp: t.hp, dmg: t.dmg, aggro: t.aggro, color: t.color, x, y });
      reserve(x, y);
    }
  }
  let beast = null;
  if (quest.id === 'beast') {
    const t = MONSTER_TYPES.beast;
    beast = { id: 900, type: 'beast', glyph: t.glyph, name: t.name, hp: t.hp, maxHp: t.hp, dmg: t.dmg, aggro: 0, color: t.color, x: 49, y: 23 };
    monsters.push(beast);
    reserve(49, 23);
  }
  const bell = { x: 27, y: 24 }; // the Hollow Bell in the Old Chapel
  reserve(bell.x, bell.y);

  return {
    seed: seedText,
    quest,
    grid,
    doors,
    bridgeDoor,
    gate,
    items,
    monsters,
    signpost,
    bell,
    beast,
    playerStart,
    rng,
    changed: false,
    stormRegions: [],
    trailDoor: null,
  };
}

/** The tile character at (x, y); '#' outside the map. */
export function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '#';
  return world.grid[y][x];
}

/** True when a tile can be stepped on (before gear checks). */
export function isOpenTile(world, x, y) {
  const t = tileAt(world, x, y);
  return t === '.' || t === '+' || t === '=';
}

/** The monster standing on a tile, if any. */
export function monsterAt(world, x, y) {
  return world.monsters.find((m) => m.x === x && m.y === y) || null;
}

/** The item lying on a tile, if any. */
export function itemAt(world, x, y) {
  return world.items.get(`${x},${y}`) || null;
}

/**
 * Change the pass for the return journey. Two doors the adventurer no longer
 * needs are buried under rockfall, a goat trail opens between the Old Mill
 * and the Dark Hollow, and the mountain wakes: new foes appear in the storm.
 * Only doors off every route home are ever blocked, so the way back is
 * always open — just different.
 */
export function applyReturnChanges(world) {
  if (world.changed) return;
  world.changed = true;
  const rng = world.rng;
  // Blockable doors: 2|3, 3|6, 5|6 — none of them lies on a way home from 8/9.
  const blockable = world.doors.filter((d) => (
    (d.a === 2 && d.b === 3) || (d.a === 3 && d.b === 6) || (d.a === 5 && d.b === 6)
  ));
  const blocked = [];
  while (blocked.length < 2 && blockable.length > 0) {
    const i = Math.floor(rng() * blockable.length);
    const [d] = blockable.splice(i, 1);
    for (const [x, y] of d.tiles) world.grid[y][x] = '%';
    d.blocked = true;
    blocked.push(d);
  }
  // A goat trail opens in the y=20 wall between regions 4 and 7.
  const trailX = int(rng, 3, 14);
  world.grid[20][trailX] = '+';
  world.grid[20][trailX + 1] = '+';
  world.trailDoor = { a: 4, b: 7, vertical: false, at: trailX, tiles: [[trailX, 20], [trailX + 1, 20]], trail: true };
  world.doors.push(world.trailDoor);
  // The storm wakes new foes in regions 3, 5 and 7.
  const stormTypes = ['crow', 'bat', 'sprite'];
  const stormRegions = [3, 5, 7];
  stormRegions.forEach((region, i) => {
    const o = regionOrigin(region);
    let x = 0;
    let y = 0;
    let guard = 0;
    do {
      x = o.x + int(rng, 1, REGION_W - 2);
      y = o.y + int(rng, 1, REGION_H - 2);
      guard += 1;
    } while (!(world.grid[y][x] === '.' && !monsterAt(world, x, y) && !itemAt(world, x, y)) && guard < 200);
    const t = MONSTER_TYPES[stormTypes[i]];
    world.monsters.push({ id: 800 + i, type: stormTypes[i], glyph: t.glyph, name: `Storm ${t.name}`, hp: t.hp, maxHp: t.hp, dmg: t.dmg, aggro: 6, color: t.color, x, y, storm: true });
  });
  world.stormRegions = stormRegions;
}
