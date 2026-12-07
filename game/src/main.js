// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and full time.
//
// ?seed=N fixes the rain and the crowd. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_GOAL_AWAY, EVENT_GOAL_HOME, EVENT_KICK, EVENT_OVER, EVENT_PASS, EVENT_POST } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best margin then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__derby = { world, get screen() { return scene.screen; } };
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
  const input = createInput(canvas, renderer.view);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.whistle(false);
    announce('Kick-off. Lantern Rovers against Harbour Rats, three minutes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const margin = world.state.scoreHome - world.state.scoreAway;
    if (margin > best) {
      best = margin;
      saveBest(best);
    }
    announce(`Full time. Rovers ${world.state.scoreHome}, Rats ${world.state.scoreAway}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const actions = input.actions();
    const click = input.takeClick();

    if (screen === SCREEN_TITLE) {
      if (actions.has(ACTION_CONFIRM) || click) startGame();
    } else if (screen === SCREEN_OVER) {
      if (actions.has(ACTION_CONFIRM)) startGame();
    } else if (screen === SCREEN_PAUSED) {
      if (actions.has(ACTION_PAUSE)) screen = SCREEN_PLAY;
      else if (actions.has(ACTION_CONFIRM)) startGame();
    } else {
      if (actions.has(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          accumulator -= STEP;
          const move = input.move();
          const events = world.step(STEP, {
            move,
            actions,
            aimX: input.aim().x,
            aimY: input.aim().y,
            click,
          });
          if (events & EVENT_KICK) audio.kick(1);
          if (events & EVENT_PASS) audio.pass();
          if (events & EVENT_POST) audio.post();
          if (events & EVENT_GOAL_HOME) {
            audio.cheer();
            announce(`Goal! Rovers score. ${world.state.scoreHome} — ${world.state.scoreAway}.`);
          }
          if (events & EVENT_GOAL_AWAY) {
            audio.cheer();
            announce(`Goal for the Rats. ${world.state.scoreHome} — ${world.state.scoreAway}.`);
          }
          if (events & EVENT_OVER) {
            audio.whistle(true);
            endGame();
          }
          // Actions fire once per press, not once per fixed step.
          actions.clear();
        }
      }
    }
    renderer.draw(world.state, screen, best);
  }

  announce('Puddle Derby. Press Enter to kick off.');
  // A small read-only handle for play-testing (screenshots and the local driver read the
  // live state through it; the game never writes through it).
  window.__derby = { world, get screen() { return screen; } };
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
