// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (chase the
// ball, shoot when in range, pass when a teammate is better placed), so the frame is what a
// short game really looks like and the same seed always gives the same frame. The play scene
// is finished with a scripted shot through the real shooting and goal rules when the
// autopilot has not scored yet, so the cover set always shows a goal going in.
import { PITCH, STEP } from './config.js';
import { EVENT_GOAL_AWAY, EVENT_GOAL_HOME, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 70;
const SAMPLE = STEP;

/** Steer the controlled Rover: chase the ball, or shoot at the Rats' goal when close. */
function autopilotInput(world) {
  const state = world.state;
  const me = state.players[state.controlled];
  const ball = state.ball;
  const goalX = PITCH.x + PITCH.width;
  const goalY = PITCH.y + PITCH.height / 2;
  const actions = new Set();
  let tx;
  let ty;
  let click = null;
  if (ball.owner === me) {
    const distGoal = Math.hypot(goalX - me.x, goalY - me.y);
    if (distGoal < 240) {
      actions.add('shoot');
      click = { x: goalX, y: goalY + (me.y > goalY ? -45 : 45) };
      tx = goalX;
      ty = goalY;
    } else {
      tx = goalX;
      ty = goalY + (me.y - goalY) * 0.2;
    }
  } else if (ball.owner && ball.owner.team !== me.team) {
    tx = ball.owner.x;
    ty = ball.owner.y;
  } else {
    tx = ball.x;
    ty = ball.y;
  }
  const dx = tx - me.x;
  const dy = ty - me.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    move: { x: dx / len, y: dy / len, sprint: len > 120 },
    actions,
    aimX: goalX,
    aimY: goalY,
    click,
  };
}

function stepWorld(world, input, seconds) {
  let events = 0;
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    events |= world.step(SAMPLE, input);
    if (events & EVENT_OVER) break;
  }
  return events;
}

/** Put the Rovers' forward on the ball in front of goal and let the real rules score it. */
function scriptedGoal(world) {
  const state = world.state;
  const goalX = PITCH.x + PITCH.width;
  const goalY = PITCH.y + PITCH.height / 2;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    state.phase = 'play';
    if (state.clock < 30) state.clock = 120;
    const fw = state.players.find((p) => p.team === 0 && p.role === 'FW');
    const corner = attempt % 2 === 0 ? goalY - 60 : goalY + 60;
    // Each retry gets closer and shoots across the keeper: from a wide angle at the far
    // corner, so the ball's line beats the dive.
    const dist = [160, 130, 100, 80, 60][attempt];
    const wide = attempt % 2 === 0 ? 110 : -110;
    fw.x = goalX - dist;
    fw.y = goalY + wide;
    fw.vx = 0;
    fw.vy = 0;
    fw.kickCd = 0;
    fw.faceX = 1;
    fw.faceY = 0;
    state.ball.owner = fw;
    state.ball.x = fw.x + 18;
    state.ball.y = fw.y;
    state.ball.z = 0;
    world.doShoot(fw, goalX, corner);
    let events = 0;
    for (let i = 0; i < 240; i += 1) {
      events |= world.step(SAMPLE, { move: { x: 0, y: 0, sprint: false }, actions: new Set(), click: null });
      if (events & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY)) break;
    }
    if (events & EVENT_GOAL_HOME) return events;
    // A save or a miss: the keeper has the ball or it is loose — try again from the other corner.
  }
  return 0;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best margin to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    stepWorld(world, { move: { x: 0, y: 0, sprint: false }, actions: new Set(), click: null }, START_SECONDS);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Play until the Rovers score: a Rats goal is just play continuing after the kick-off.
    let events = 0;
    const steps = Math.round(PLAY_SECONDS / SAMPLE);
    for (let i = 0; i < steps; i += 1) {
      events |= world.step(SAMPLE, autopilotInput(world));
      if (events & EVENT_GOAL_HOME) break;
      if (events & EVENT_OVER) break;
      if (events & EVENT_GOAL_AWAY) events &= ~EVENT_GOAL_AWAY;
    }
    if (!(events & EVENT_GOAL_HOME)) {
      events |= scriptedGoal(world);
    }
    // Let the celebration frame settle: a second of the goal flash with the crowd up.
    stepWorld(world, { move: { x: 0, y: 0, sprint: false }, actions: new Set(), click: null }, 0.9);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: the Rovers take the lead through the real shooting rules, then the clock runs
  // out and the full-time panel shows the win.
  let guard = 0;
  while (world.state.scoreHome <= world.state.scoreAway && guard < 3) {
    scriptedGoal(world);
    guard += 1;
  }
  world.state.phase = 'play';
  world.state.clock = 1.2;
  let events = 0;
  for (let i = 0; i < 600; i += 1) {
    events |= world.step(SAMPLE, { move: { x: 0, y: 0, sprint: false }, actions: new Set(), click: null });
    if (events & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: Math.max(0, world.state.scoreHome - world.state.scoreAway) };
}
