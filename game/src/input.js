// Hands on the game: keyboard turns and mouse clicks.
// One job: translate keys and clicks into the game's own actions.
// Arrows / WASD / HJKL move, '.' waits, H uses a herb, R rings the bell,
// 1-4 answer an encounter, Enter begins or restarts, and a click walks.
import { chooseEncounter, movePlayer, ringBell, useHerb, waitTurn } from './game.js';

const MOVE_KEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
};

export function bindInput(game, hooks) {
  const canvas = document.getElementById('map');

  document.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) {
      if (event.key === 'Enter') hooks.begin();
      return;
    }
    const key = event.key;
    if (game.phase === 'title') {
      if (key === 'Enter') hooks.begin();
      return;
    }
    if (game.phase === 'over') {
      if (key === 'Enter') hooks.restart(true);
      else if (key === 's' || key === 'S') hooks.restart(false);
      return;
    }
    if (game.encounter) {
      const option = game.encounter.options.find((o) => o.key === key);
      if (option && !option.disabled) hooks.choose(option.id);
      else if (key === 'Escape') hooks.choose('flee');
      return;
    }
    game.autoPath = null;
    if (MOVE_KEYS[key]) {
      event.preventDefault();
      const [dx, dy] = MOVE_KEYS[key];
      if (movePlayer(game, dx, dy)) hooks.afterAction();
    } else if (key === '.' || key === ' ') {
      event.preventDefault();
      if (waitTurn(game)) hooks.afterAction();
    } else if (key === 'e' || key === 'E') {
      if (useHerb(game)) hooks.afterAction();
    } else if (key === 'r' || key === 'R') {
      if (ringBell(game)) hooks.afterAction();
    }
  });

  canvas.addEventListener('click', (event) => {
    if (game.phase !== 'play' && game.phase !== 'return') return;
    if (game.encounter) return;
    const rect = canvas.getBoundingClientRect();
    const tx = Math.floor((event.clientX - rect.left) / (rect.width / 54));
    const ty = Math.floor((event.clientY - rect.top) / (rect.height / 30));
    if (tx < 0 || ty < 0 || tx >= 54 || ty >= 30) return;
    // Clicking the bell when beside it rings it.
    const bell = game.world.bell;
    if (tx === bell.x && ty === bell.y && Math.abs(game.player.x - bell.x) + Math.abs(game.player.y - bell.y) <= 1) {
      if (ringBell(game)) hooks.afterAction();
      return;
    }
    const dx = tx - game.player.x;
    const dy = ty - game.player.y;
    if (Math.abs(dx) + Math.abs(dy) === 1) {
      if (movePlayer(game, dx, dy)) hooks.afterAction();
      return;
    }
    if (dx === 0 && dy === 0) return;
    hooks.walkTo(tx, ty);
  });
}
