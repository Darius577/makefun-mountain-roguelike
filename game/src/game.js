// The rules of the run: one adventurer, one turn at a time.
// One job: hold the run's state and answer every action the player takes —
// move, wait, use a herb, ring the bell, and the four choices of an encounter.
// Monsters move after the player; gear gates danger; finishing the quest
// changes the pass; death ends the run with its outcome.
import {
  REGION_NAMES, applyReturnChanges, genWorld, isOpenTile,
  itemAt, monsterAt, regionAt, tileAt,
} from './world.js';

export const MAX_HP = 12;

/** A fresh run for a seed. Phase: 'title' | 'play' | 'return' | 'over'. */
export function newGame(seedText) {
  const world = genWorld(seedText);
  return {
    world,
    seed: seedText,
    player: { x: world.playerStart.x, y: world.playerStart.y, hp: MAX_HP, maxHp: MAX_HP },
    gear: { torch: false, cloak: false, rope: false, key: false, chime: false, spear: false, relic: false, herbs: 0, stones: 0 },
    questDone: false,
    clueFound: false,
    phase: 'title',
    outcome: null,
    turn: 0,
    kills: 0,
    itemsFound: 0,
    regionsVisited: new Set([1]),
    log: [],
    encounter: null,
    autoPath: null,
    lastDamage: null,
  };
}

export function pushLog(game, text) {
  game.log.push(text);
  if (game.log.length > 5) game.log.splice(0, game.log.length - 5);
}

export function currentRegion(game) {
  return regionAt(game.player.x, game.player.y);
}

export function regionLabel(game, region) {
  const storm = game.world.changed && game.world.stormRegions.includes(region);
  return `${region} — ${REGION_NAMES[region - 1]}${storm ? ' · storm-lashed' : ''}`;
}

/** Begin the run from the title screen. */
export function startRun(game) {
  game.phase = 'play';
  pushLog(game, `Seed ${game.seed} — quest: ${game.world.quest.name}. Find the signpost in the Pinewood (Region 2).`);
}

function weaponDamage(game) {
  return game.gear.spear ? 4 : 2;
}

function weaponName(game) {
  return game.gear.spear ? 'Hunting Spear' : 'Trail Knife';
}

/** Hurt the player; death ends the run with its outcome. */
function hurtPlayer(game, amount, cause) {
  game.player.hp -= amount;
  game.lastDamage = cause;
  if (game.player.hp <= 0) {
    game.player.hp = 0;
    endRun(game, false, cause);
  }
}

/** End the run and record its outcome. */
function endRun(game, win, cause) {
  game.phase = 'over';
  game.encounter = null;
  game.autoPath = null;
  game.outcome = {
    win,
    cause,
    seed: game.seed,
    quest: game.world.quest.name,
    turns: game.turn,
    kills: game.kills,
    itemsFound: game.itemsFound,
    regionsVisited: game.regionsVisited.size,
  };
}

/** Pick up whatever lies on the player's tile. */
function pickup(game) {
  const item = itemAt(game.world, game.player.x, game.player.y);
  if (!item) return;
  game.world.items.delete(`${item.x},${item.y}`);
  game.itemsFound += 1;
  if (item.kind === 'herb') {
    game.gear.herbs += 1;
    pushLog(game, 'Picked up Herbs. Press E to heal 4 HP.');
  } else if (item.kind === 'stone') {
    game.gear.stones += 2;
    pushLog(game, 'Picked up Stones (+2). Throw one to lure a foe away.');
  } else if (item.kind === 'relic') {
    game.gear.relic = true;
    game.questDone = true;
    pushLog(game, 'You lift the Sunstone Relic! It is warm as a small sun.');
    beginReturn(game);
  } else {
    game.gear[item.kind] = true;
    pushLog(game, `Picked up the ${item.name} — ${item.note}.`);
  }
}

/** The quest is done: the pass changes and the way home begins. */
function beginReturn(game) {
  game.phase = 'return';
  applyReturnChanges(game.world);
  pushLog(game, 'THE PASS HAS CHANGED — rockfall buries the old road, a goat trail opens. Head home!');
}

/** The signpost tells the truth: reveal the clue when the player reaches Region 2. */
function maybeRevealClue(game) {
  if (game.clueFound || currentRegion(game) !== 2) return;
  game.clueFound = true;
  pushLog(game, 'You read the old signpost. Its carving is the truth — see the CLUE panel.');
}

/** The hazards of the pass, paid at the end of the player's turn. */
function hazardTick(game) {
  const region = currentRegion(game);
  if (region === 5 && !game.gear.cloak) {
    hurtPlayer(game, 1, 'frozen in the Icefall without a Warm Cloak');
    if (game.phase !== 'over') pushLog(game, 'The Icefall cold bites you (-1 HP). A Warm Cloak would stop it.');
  }
}

function visitRegion(game) {
  const r = currentRegion(game);
  if (!game.regionsVisited.has(r)) {
    game.regionsVisited.add(r);
    pushLog(game, `Region ${r} — ${REGION_NAMES[r - 1]}.`);
  }
}

/** The Dark Hollow without a torch: the player can barely see. */
export function sightRadius(game) {
  return currentRegion(game) === 7 && !game.gear.torch ? 2 : 99;
}

/** Can the player step onto (x, y)? A message says why not. */
function stepBlocked(game, x, y) {
  const world = game.world;
  const t = tileAt(world, x, y);
  if (t === '#') return 'Rock wall.';
  if (t === 'T') return 'A pine blocks the way.';
  if (t === 'O') return 'A boulder blocks the way.';
  if (t === '~') return 'A cold stream — too deep to wade.';
  if (t === '%') return 'Rockfall from the return storm — the way is buried.';
  if (t === '=') {
    return game.gear.rope
      ? null
      : 'The rope bridge is broken — you need a Rope to cross.';
  }
  if (t === '+' && x === world.gate.x && y === world.gate.y && !world.gate.open) {
    return game.gear.key
      ? null
      : 'The shrine gate is locked. The Iron Key opens it.';
  }
  if (!isOpenTile(world, x, y)) return 'No way through.';
  return null;
}

/** Try to move the player one tile. Returns true when a turn was spent. */
export function movePlayer(game, dx, dy) {
  if (game.phase !== 'play' && game.phase !== 'return') return false;
  if (game.encounter) return false;
  const nx = game.player.x + dx;
  const ny = game.player.y + dy;
  const monster = monsterAt(game.world, nx, ny);
  if (monster) {
    openEncounter(game, monster, 'player');
    return false;
  }
  const blocked = stepBlocked(game, nx, ny);
  if (blocked) {
    pushLog(game, blocked);
    return false;
  }
  // The shrine gate swings open for the Iron Key.
  if (tileAt(game.world, nx, ny) === '+' && nx === game.world.gate.x && ny === game.world.gate.y && !game.world.gate.open) {
    game.world.gate.open = true;
    game.world.grid[ny][nx] = '.';
    pushLog(game, 'The Iron Key turns. The shrine gate swings open.');
  }
  game.player.x = nx;
  game.player.y = ny;
  afterPlayerStep(game);
  return true;
}

/** Everything that follows a successful player step. */
function afterPlayerStep(game) {
  visitRegion(game);
  maybeRevealClue(game);
  pickup(game);
  if (game.phase === 'over') return;
  // Walking home with the quest done ends the run in victory.
  if (game.phase === 'return' && currentRegion(game) === 1) {
    endRun(game, true, 'came down the mountain with the quest done');
    return;
  }
  endTurn(game);
}

/** Wait one turn in place. */
export function waitTurn(game) {
  if ((game.phase !== 'play' && game.phase !== 'return') || game.encounter) return false;
  game.autoPath = null;
  pushLog(game, 'You catch your breath and listen to the mountain.');
  endTurn(game);
  return true;
}

/** Use one herb to heal 4 HP. */
export function useHerb(game) {
  if ((game.phase !== 'play' && game.phase !== 'return') || game.encounter) return false;
  if (game.gear.herbs <= 0) {
    pushLog(game, 'No herbs to use.');
    return false;
  }
  if (game.player.hp >= game.player.maxHp) {
    pushLog(game, 'Already at full health.');
    return false;
  }
  game.gear.herbs -= 1;
  game.player.hp = Math.min(game.player.maxHp, game.player.hp + 4);
  pushLog(game, 'You chew bitter herbs and feel steadier (+4 HP).');
  endTurn(game);
  return true;
}

/** Ring the Hollow Bell (adjacent to it, carrying the Silver Chime). */
export function ringBell(game) {
  if ((game.phase !== 'play' && game.phase !== 'return') || game.encounter) return false;
  const bell = game.world.bell;
  const near = Math.abs(game.player.x - bell.x) + Math.abs(game.player.y - bell.y) <= 1;
  if (!near) {
    pushLog(game, 'No bell in reach.');
    return false;
  }
  if (game.world.quest.id !== 'curse') {
    pushLog(game, 'The Hollow Bell hangs silent. It is not your quest.');
    return false;
  }
  if (game.questDone) {
    pushLog(game, 'The bell already rang its last. Head home.');
    return false;
  }
  if (!game.gear.chime) {
    pushLog(game, 'The bell is silent. It rings only for the Silver Chime (Region 6).');
    return false;
  }
  game.questDone = true;
  pushLog(game, 'You strike the Silver Chime — the Hollow Bell answers, and the curse breaks like ice.');
  beginReturn(game);
  return true;
}

/** End of the player's turn: hazards, then every monster takes its step. */
function endTurn(game) {
  game.turn += 1;
  hazardTick(game);
  if (game.phase === 'over') return;
  moveMonsters(game);
}

/** Each monster steps: toward the player when close, else it wanders. */
function moveMonsters(game) {
  const world = game.world;
  for (const m of [...world.monsters]) {
    if (game.phase === 'over' || game.encounter) return;
    if (m.type === 'beast') continue; // the Pale Beast holds its den
    const dist = Math.abs(m.x - game.player.x) + Math.abs(m.y - game.player.y);
    let nx = m.x;
    let ny = m.y;
    if (dist <= m.aggro && dist > 1) {
      // Step toward the player, the axis with the longer gap first.
      const dx = Math.sign(game.player.x - m.x);
      const dy = Math.sign(game.player.y - m.y);
      const trySteps = Math.abs(game.player.x - m.x) >= Math.abs(game.player.y - m.y)
        ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
      for (const [sx, sy] of trySteps) {
        if (canMonsterStep(game, m, m.x + sx, m.y + sy)) { nx = m.x + sx; ny = m.y + sy; break; }
      }
    } else if (dist > m.aggro) {
      // Wander: half the time it takes one random step.
      if (world.rng() < 0.5) {
        const [sx, sy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(world.rng() * 4)];
        if (canMonsterStep(game, m, m.x + sx, m.y + sy)) { nx = m.x + sx; ny = m.y + sy; }
      }
    }
    m.x = nx;
    m.y = ny;
    if (Math.abs(m.x - game.player.x) + Math.abs(m.y - game.player.y) === 1) {
      openEncounter(game, m, 'monster');
      return;
    }
  }
}

function canMonsterStep(game, self, x, y) {
  if (!isOpenTile(game.world, x, y)) return false;
  if (tileAt(game.world, x, y) === '=' && !game.gear.rope) return false;
  if (x === game.world.gate.x && y === game.world.gate.y && !game.world.gate.open) return false;
  if (x === game.player.x && y === game.player.y) return false;
  if (monsterAt(game.world, x, y)) return false;
  return true;
}

/** An ordinary encounter opens: a foe bars the way, and the player chooses. */
function openEncounter(game, monster, source) {
  game.encounter = { monster, source, options: encounterOptions(game, monster) };
  pushLog(game, `A ${monster.name} bars the way!`);
}

function encounterOptions(game, monster) {
  const dark = currentRegion(game) === 7 && !game.gear.torch;
  const options = [
    {
      id: 'attack',
      key: '1',
      label: `Attack with the ${weaponName(game)}`,
      detail: `${weaponDamage(game)} damage. ${monster.name} bites back (${monster.dmg + (dark ? 1 : 0)}) if it lives.`,
    },
    {
      id: 'sneak',
      key: '2',
      label: 'Sneak past it',
      detail: dark ? 'Hard in the dark (40%). Fail and it bites you.' : 'Quiet feet (60%). Fail and it bites you.',
    },
    {
      id: 'stone',
      key: '3',
      label: 'Throw a stone',
      detail: game.gear.stones > 0 ? `Lures it ${3} tiles away. Stones left: ${game.gear.stones}.` : 'No stones — find some first.',
      disabled: game.gear.stones <= 0,
    },
    {
      id: 'flee',
      key: '4',
      label: 'Step back',
      detail: 'Give ground. Safe, but it may follow.',
    },
  ];
  if (monster.type === 'beast') {
    options[0] = {
      id: 'attack',
      key: '1',
      label: game.gear.spear ? 'Drive it out with the Hunting Spear' : 'Attack with the Trail Knife',
      detail: game.gear.spear ? 'The spear is what the beast fears. This ends the quest.' : 'Useless — only a spear drives it out, and it will maul you (3).',
    };
  }
  return options;
}

/** Resolve one encounter choice. Returns true when the choice was taken. */
export function chooseEncounter(game, choiceId) {
  const enc = game.encounter;
  if (!enc) return false;
  const monster = enc.monster;
  const option = enc.options.find((o) => o.id === choiceId);
  if (!option || option.disabled) return false;
  game.encounter = null;

  if (choiceId === 'attack') {
    if (monster.type === 'beast' && !game.gear.spear) {
      pushLog(game, 'Your knife glances off the Pale Beast — only a spear will drive it out!');
      hurtPlayer(game, 3, 'mauled by the Pale Beast without a spear');
      if (game.phase === 'over') return true;
      pushLog(game, 'The beast stands its ground, watching you.');
    } else if (monster.type === 'beast') {
      game.world.monsters = game.world.monsters.filter((m) => m !== monster);
      game.kills += 1;
      game.questDone = true;
      pushLog(game, 'The spear finds its mark — the Pale Beast flees down the far slope, howling!');
      beginReturn(game);
      return true; // the return begins; no monster phase follows
    } else {
      const dmg = weaponDamage(game);
      monster.hp -= dmg;
      pushLog(game, `You strike the ${monster.name} for ${dmg}.`);
      if (monster.hp <= 0) {
        slayMonster(game, monster);
      } else {
        const dark = currentRegion(game) === 7 && !game.gear.torch;
        const back = monster.dmg + (dark ? 1 : 0);
        pushLog(game, `The ${monster.name} bites back for ${back}.`);
        hurtPlayer(game, back, `slain by a ${monster.name} in Region ${currentRegion(game)}`);
        if (game.phase === 'over') return true;
      }
    }
  } else if (choiceId === 'sneak') {
    const dark = currentRegion(game) === 7 && !game.gear.torch;
    const p = dark ? 0.4 : 0.6;
    if (game.world.rng() < p) {
      // Slip past: swap places with the foe.
      const px = game.player.x;
      const py = game.player.y;
      game.player.x = monster.x;
      game.player.y = monster.y;
      monster.x = px;
      monster.y = py;
      pushLog(game, `You slip past the ${monster.name} without a sound.`);
      visitRegion(game);
      maybeRevealClue(game);
      pickup(game);
      if (game.phase === 'over') return true;
      if (game.phase === 'return' && currentRegion(game) === 1) {
        endRun(game, true, 'came down the mountain with the quest done');
        return true;
      }
    } else {
      pushLog(game, `The ${monster.name} hears you!`);
      hurtPlayer(game, monster.dmg, `slain by a ${monster.name} in Region ${currentRegion(game)}`);
      if (game.phase === 'over') return true;
    }
  } else if (choiceId === 'stone') {
    game.gear.stones -= 1;
    // Lure it three tiles away from the player.
    for (let step = 0; step < 3; step += 1) {
      const dx = Math.sign(monster.x - game.player.x);
      const dy = Math.sign(monster.y - game.player.y);
      const away = Math.abs(monster.x - game.player.x) >= Math.abs(monster.y - game.player.y)
        ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
      let moved = false;
      for (const [sx, sy] of away) {
        if (canMonsterStep(game, monster, monster.x + sx, monster.y + sy)) {
          monster.x += sx;
          monster.y += sy;
          moved = true;
          break;
        }
      }
      if (!moved) break;
    }
    pushLog(game, `The stone clatters away — the ${monster.name} chases the sound.`);
  } else if (choiceId === 'flee') {
    const dx = Math.sign(game.player.x - monster.x);
    const dy = Math.sign(game.player.y - monster.y);
    const back = [[dx, 0], [0, dy], [-dx, 0], [0, -dy]];
    let stepped = false;
    for (const [sx, sy] of back) {
      const nx = game.player.x + sx;
      const ny = game.player.y + sy;
      if (nx === game.world.gate.x && ny === game.world.gate.y && !game.world.gate.open) continue;
      if (!monsterAt(game.world, nx, ny) && !stepBlocked(game, nx, ny)) {
        game.player.x = nx;
        game.player.y = ny;
        stepped = true;
        break;
      }
    }
    pushLog(game, stepped ? 'You give ground, step by step.' : 'No room to step back!');
    if (stepped) visitRegion(game);
  }

  // A choice made on the player's own turn spends it: the mountain answers.
  if (enc.source === 'player' && game.phase !== 'over') endTurn(game);
  return true;
}

/** A foe is slain: remove it, count it, maybe drop something. */
function slayMonster(game, monster) {
  game.world.monsters = game.world.monsters.filter((m) => m !== monster);
  game.kills += 1;
  pushLog(game, `The ${monster.name} falls.`);
  if (game.world.rng() < 0.3) {
    const drop = game.world.rng() < 0.5 ? 'herb' : 'stone';
    game.world.items.set(`${monster.x},${monster.y}`, { kind: drop, x: monster.x, y: monster.y, name: drop === 'herb' ? 'Herbs' : 'Stones', glyph: '*', color: '#3fb950', note: '' });
    pushLog(game, `It drops something — ${drop === 'herb' ? 'Herbs' : 'Stones'} lie where it fell.`);
  }
}

/** Staging helpers for the screenshot scenes (shots.js only): they drive the
 *  real rules — completing the quest, ending the run — to a fixed moment. */
export function stageQuestComplete(game) {
  if (game.world.quest.id === 'relic') game.gear.relic = true;
  game.questDone = true;
  beginReturn(game);
}

export function stageOutcome(game, win, cause) {
  endRun(game, win, cause);
}

/** Breadth-first path from the player to a tile (mouse auto-walk). */
export function findPath(game, tx, ty) {
  const world = game.world;
  const start = `${game.player.x},${game.player.y}`;
  const prev = new Map([[start, null]]);
  const queue = [[game.player.x, game.player.y]];
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) {
      const path = [];
      let at = `${tx},${ty}`;
      while (at !== start) {
        const [px, py] = at.split(',').map(Number);
        path.unshift([px, py]);
        at = prev.get(at);
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const k = `${nx},${ny}`;
      if (prev.has(k)) continue;
      if (monsterAt(world, nx, ny)) continue;
      if (stepBlocked(game, nx, ny)) continue;
      prev.set(k, `${x},${y}`);
      queue.push([nx, ny]);
    }
  }
  return null;
}
