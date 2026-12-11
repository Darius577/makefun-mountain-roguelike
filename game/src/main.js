// Boot: read the seed and the shot from the URL, build the run,
// wire input to rendering, and walk the mouse's path one turn at a time.
// ?seed=MTN-7741 plays that seed. ?shot=cover|encounter|return|end stages
// a real scene of the game for a screenshot, from the same seed every time.
import { chooseEncounter, findPath, movePlayer, newGame, ringBell, startRun, useHerb } from './game.js';
import { bindInput } from './input.js';
import { initRender, render } from './render.js';
import { stageShot } from './shots.js';

const DEFAULT_SEED = 'MTN-7741';

function randomSeed() {
  return `MTN-${1000 + Math.floor(Math.random() * 9000)}`;
}

function main() {
  const params = new URLSearchParams(window.location.search);
  const seed = params.get('seed') || DEFAULT_SEED;
  const shot = params.get('shot') || null;
  let game = newGame(seed);
  const els = initRender();

  const hooks = {
    afterAction: () => render(game),
    begin: () => {
      const typed = els.seedInput.value.trim();
      if (typed && typed !== game.seed) game = newGame(typed);
      startRun(game);
      render(game);
    },
    restart: (fresh) => {
      game = newGame(fresh ? randomSeed() : game.seed);
      startRun(game);
      render(game);
    },
    choose: (choiceId) => {
      if (chooseEncounter(game, choiceId)) render(game);
    },
    walkTo: (tx, ty) => {
      const path = findPath(game, tx, ty);
      if (!path) {
        game.log.push('No way there — the mountain blocks the path.');
        render(game);
        return;
      }
      game.autoPath = path;
    },
  };

  // The bridge render's buttons call back into: herb use and encounter choices.
  window.__mountain = {
    useHerb: () => { if (useHerb(game)) render(game); },
    choose: (choiceId) => hooks.choose(choiceId),
  };

  bindInput(game, hooks);
  els.beginBtn.addEventListener('click', hooks.begin);

  if (shot) {
    // A screenshot scene: the real game, driven to a fixed moment.
    startRun(game);
    stageShot(shot, game);
    render(game);
    return;
  }

  // The mouse's auto-walk: one step per beat, stopping for trouble.
  window.setInterval(() => {
    if (!game.autoPath || game.autoPath.length === 0) return;
    if (game.phase !== 'play' && game.phase !== 'return') { game.autoPath = null; return; }
    if (game.encounter) { game.autoPath = null; return; }
    const [nx, ny] = game.autoPath[0];
    const dx = Math.sign(nx - game.player.x);
    const dy = Math.sign(ny - game.player.y);
    game.autoPath.shift();
    if (!movePlayer(game, dx, dy)) game.autoPath = null;
    render(game);
  }, 200);

  render(game);
}

main();
