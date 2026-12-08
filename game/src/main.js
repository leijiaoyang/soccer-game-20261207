// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and full time.
//
// ?seed=N fixes the crowd and the AI's coin flips. ?shot=start|play|goal|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot. ?quick=1 shortens the
// match to 10 seconds, for automated playtests.
import { BEST_KEY, FONT, MATCH_SECONDS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOUNCE, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_PASS, EVENT_WHISTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const quick = params.get('quick') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, FONT);
const audio = createAudio();
if (quick) world.state.clock = MATCH_SECONDS - 10;

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) || '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function resultLine() {
  const s = world.state;
  return `Riverside Rovers ${s.score.home} — ${s.score.away} Harbor City`;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    input.clearPresses();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.whistle(1);
    announce('Kickoff. Riverside Rovers against Harbor City.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const line = resultLine();
    if (!best || world.state.winner === 'home') {
      best = line;
      saveBest(best);
    }
    announce(`Full time. ${line}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_KICK) audio.kick(0.7);
    if (events & EVENT_PASS) audio.kick(0.25);
    if (events & EVENT_BOUNCE) audio.bounce();
    if (events & EVENT_GOAL) {
      audio.cheer();
      announce(`Goal! ${resultLine()}.`);
    }
    if (events & EVENT_WHISTLE) audio.whistle(1);
    if (events & EVENT_FULLTIME) {
      audio.whistle(3);
      endGame();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      audio.click();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    // A click on the title screen kicks off too.
    if (screen === SCREEN_TITLE && input.takeClick()) {
      audio.unlock();
      startGame();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const events = world.step(STEP, input, audio);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    input.endFrame();
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The playtest handle: state for assertions, plus debug hooks to stage a
  // shot on goal and to end the match early. Used by the automated playtest
  // only; nothing in the game itself calls these.
  window.soccer = {
    get world() {
      return world;
    },
    get screen() {
      return screen;
    },
    get state() {
      return world.state;
    },
    get best() {
      return best;
    },
    stageShotOnGoal() {
      // Put the ball at the controlled Rover's feet, low and 120px from the
      // Harbor goal, facing straight at it — the shot then picks the low
      // corner while the keeper guards the ball's line — and catch the
      // keeper the wrong way, high and wide, as if it just dived at a feint.
      const s = world.state;
      const controlled = s.players.filter((p) => p.team === 'home')[s.controlled];
      s.ball.x = 1060;
      s.ball.y = 420;
      s.ball.vx = 0;
      s.ball.vy = 0;
      controlled.x = 1040;
      controlled.y = 420;
      controlled.vx = 0;
      controlled.vy = 0;
      controlled.fx = 1;
      controlled.fy = 0;
      s.carrier = controlled;
      s.freeTimer = 0;
      const gk = s.players.find((p) => p.team === 'away' && p.role === 'GK');
      gk.x = 1140;
      gk.y = 420;
      gk.vx = 0;
      gk.vy = 0;
    },
    endMatchSoon() {
      world.state.clock = MATCH_SECONDS - 1.5;
    },
  };

  announce('Riverside Cup. Press Enter or Space, or click, to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
