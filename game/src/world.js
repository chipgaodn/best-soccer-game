// The match itself: players, ball, stamina, AI, goals and the clock. No drawing here —
// render.js reads this state and paints it. Every number that tunes play lives in config.js.
import { AI, BALL, FIELD, GOAL, MATCH_SECONDS, PITCH, PLAYER, TEAM_SIZE } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_KICK = 1;
export const EVENT_PASS = 2;
export const EVENT_GOAL_HOME = 4;
export const EVENT_GOAL_AWAY = 8;
export const EVENT_OVER = 16;
export const EVENT_POST = 32;

export const TEAM_HOME = 0;
export const TEAM_AWAY = 1;

const HOME_NAME = 'Lantern Rovers';
const AWAY_NAME = 'Harbour Rats';

/** Formation anchors, as fractions of the pitch, from each side's own goal outward. */
const FORMATION = [
  { x: 0.04, y: 0.5, role: 'GK' },
  { x: 0.22, y: 0.25, role: 'DF' },
  { x: 0.22, y: 0.75, role: 'DF' },
  { x: 0.5, y: 0.5, role: 'MF' },
  { x: 0.72, y: 0.5, role: 'FW' },
];

const RAIN_DROPS = 90;

function anchorFor(team, slot) {
  const f = FORMATION[slot];
  const x = team === TEAM_HOME ? PITCH.x + f.x * PITCH.width : PITCH.x + (1 - f.x) * PITCH.width;
  return { x, y: PITCH.y + f.y * PITCH.height, role: f.role };
}

function makePlayer(team, slot, rng) {
  const anchor = anchorFor(team, slot);
  return {
    team, slot, role: anchor.role,
    x: anchor.x, y: anchor.y, vx: 0, vy: 0,
    faceX: team === TEAM_HOME ? 1 : -1, faceY: 0,
    homeX: anchor.x, homeY: anchor.y,
    stamina: 0.85 + rng.next() * 0.15,
    kickCd: 0, tackleCd: 0, think: rng.next() * AI.thinkEvery,
    targetX: anchor.x, targetY: anchor.y, wantShoot: false, wantPass: false,
    controlled: false,
  };
}

export function createWorld(rng) {
  const state = {
    players: [],
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null },
    scoreHome: 0,
    scoreAway: 0,
    clock: MATCH_SECONDS,
    phase: 'kickoff',
    phaseTimer: 1.2,
    crowd: 0.35,
    goalFlash: 0,
    lastScorer: null,
    rain: [],
    puddles: [],
    controlled: 4,
    homeName: HOME_NAME,
    awayName: AWAY_NAME,
    shotsHome: 0,
    shotsAway: 0,
  };

  function seedWeather() {
    state.rain = [];
    for (let i = 0; i < RAIN_DROPS; i += 1) {
      state.rain.push({
        x: rng.range(0, FIELD.width), y: rng.range(0, FIELD.height),
        speed: rng.range(420, 700), len: rng.range(10, 22),
      });
    }
    state.puddles = [];
    for (let i = 0; i < 7; i += 1) {
      state.puddles.push({
        x: rng.range(PITCH.x + 60, PITCH.x + PITCH.width - 60),
        y: rng.range(PITCH.y + 50, PITCH.y + PITCH.height - 50),
        rx: rng.range(34, 70), ry: rng.range(10, 18),
        shimmer: rng.next() * Math.PI * 2,
      });
    }
  }

  function resetPositions(kickoffTeam) {
    state.players = [];
    for (let team = 0; team < 2; team += 1) {
      for (let slot = 0; slot < TEAM_SIZE; slot += 1) state.players.push(makePlayer(team, slot, rng));
    }
    const cy = PITCH.y + PITCH.height / 2;
    state.ball = { x: PITCH.x + PITCH.width / 2, y: cy, z: 0, vx: 0, vy: 0, vz: 0, owner: null };
    // The kickoff team's forward starts on the ball.
    const fw = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    fw.x = state.ball.x - (kickoffTeam === TEAM_HOME ? 16 : -16);
    fw.y = cy;
    state.ball.owner = fw;
    state.controlled = state.players.findIndex((p) => p.team === TEAM_HOME && p.role === 'FW');
    state.players.forEach((p) => { p.controlled = false; });
    state.players[state.controlled].controlled = true;
  }

  function reset() {
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.clock = MATCH_SECONDS;
    state.phase = 'kickoff';
    state.phaseTimer = 1.2;
    state.crowd = 0.35;
    state.goalFlash = 0;
    state.lastScorer = null;
    state.shotsHome = 0;
    state.shotsAway = 0;
    seedWeather();
    resetPositions(TEAM_HOME);
  }

  reset();

  function goalCentreX(team) {
    return team === TEAM_HOME ? PITCH.x + PITCH.width : PITCH.x;
  }

  function attackDir(team) {
    return team === TEAM_HOME ? 1 : -1;
  }

  function nearestTo(team, x, y, exclude) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== team || p === exclude) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function passTarget(from, aimX, aimY) {
    // The teammate best placed in the direction of the aim: forward progress wins.
    let best = null;
    let bestScore = -Infinity;
    for (const p of state.players) {
      if (p.team !== from.team || p === from) continue;
      const dx = p.x - from.x;
      const dy = p.y - from.y;
      const dist = Math.hypot(dx, dy) || 1;
      const ax = aimX - from.x;
      const ay = aimY - from.y;
      const alen = Math.hypot(ax, ay) || 1;
      const alignment = (dx * ax + dy * ay) / (dist * alen);
      const forward = dx * attackDir(from.team);
      const score = alignment * 2 + forward / 300 - dist / 900;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  }

  function launchBall(from, tx, ty, speed, rise, countShot) {
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    // Guard the normalisation: a bad aim must never poison the ball with NaN.
    const dist = Math.hypot(dx, dy);
    const len = Number.isFinite(dist) && dist > 0.001 ? dist : 1;
    state.ball.vx = (dx / len) * speed;
    state.ball.vy = (dy / len) * speed;
    state.ball.vz = rise;
    state.ball.owner = null;
    from.kickCd = PLAYER.kickCooldown;
    if (countShot) {
      if (from.team === TEAM_HOME) state.shotsHome += 1;
      else state.shotsAway += 1;
    }
  }

  function doPass(player, aimX, aimY) {
    if (state.ball.owner !== player || player.kickCd > 0) return EVENT_NONE;
    const target = passTarget(player, aimX, aimY);
    if (!target) return EVENT_NONE;
    const leadX = target.x + target.vx * 0.25;
    const leadY = target.y + target.vy * 0.25;
    launchBall(player, leadX, leadY, BALL.passSpeed, 60, false);
    return EVENT_PASS;
  }

  function doShoot(player, aimX, aimY) {
    if (state.ball.owner !== player || player.kickCd > 0) return EVENT_NONE;
    // A shot goes at the goal this team attacks: goalCentreX(team) is that end. An aim far
    // enough away steers the shot; otherwise it goes at the goal mouth, slightly off centre.
    const goalX = goalCentreX(player.team);
    const goalY = PITCH.y + PITCH.height / 2;
    const aimed = aimX !== undefined && aimY !== undefined && Math.abs(aimX - player.x) > 40;
    const tx = aimed ? aimX : goalX;
    const baseTy = aimed ? aimY : goalY + (player.y > goalY ? -GOAL.mouth / 4 : GOAL.mouth / 4);
    const dist = Math.hypot(tx - player.x, baseTy - player.y);
    // A long shot sprays: the further out, the wider it can miss the corner.
    const spray = (rng.next() - 0.5) * Math.max(0, dist - 150) * 0.6;
    const ty = baseTy + spray;
    launchBall(player, tx, ty, BALL.shootSpeed, 240 + Math.min(160, dist * 0.25), true);
    return EVENT_KICK;
  }

  function switchControlled() {
    const ball = state.ball;
    const current = state.players[state.controlled];
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== TEAM_HOME || p === current || p.role === 'GK') continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      current.controlled = false;
      state.controlled = state.players.indexOf(best);
      best.controlled = true;
    }
  }

  function autoSwitch() {
    // When the other side wins the ball, control jumps to the nearest Rover.
    const owner = state.ball.owner;
    if (owner && owner.team === TEAM_HOME) {
      const current = state.players[state.controlled];
      if (current !== owner && Math.hypot(current.x - state.ball.x, current.y - state.ball.y) > 260) {
        current.controlled = false;
        state.controlled = state.players.indexOf(owner);
        owner.controlled = true;
      }
    } else if (!owner) {
      const near = nearestTo(TEAM_HOME, state.ball.x, state.ball.y, null);
      if (near && near.role !== 'GK') {
        const current = state.players[state.controlled];
        if (current !== near) {
          current.controlled = false;
          state.controlled = state.players.indexOf(near);
          near.controlled = true;
        }
      }
    }
  }

  function aiThink(p, dt) {
    p.think -= dt;
    if (p.think > 0) return;
    p.think = AI.thinkEvery * (0.8 + rng.next() * 0.4);
    p.wantShoot = false;
    p.wantPass = false;
    const ball = state.ball;
    const owner = ball.owner;
    // goalCentreX(team) is the goal that team attacks; the one it defends is the other end.
    const myGoalX = goalCentreX(1 - p.team);
    const theirGoalX = goalCentreX(p.team);
    const cy = PITCH.y + PITCH.height / 2;

    if (p.role === 'GK') {
      // Hold the line, shuffle with the ball, rush out only when it is close and loose.
      const guardX = myGoalX + attackDir(p.team) * 18;
      p.targetX = guardX;
      p.targetY = cy + (ball.y - cy) * 1.0;
      if (owner === p) {
        // I caught it: distribute upfield instead of standing on it.
        p.targetX = theirGoalX;
        p.targetY = cy;
        p.wantPass = true;
        return;
      }
      if (!owner && Math.hypot(ball.x - p.x, ball.y - p.y) < 120 && Math.hypot(ball.vx, ball.vy) < 300) {
        // Only a slow ball right in the box: step out to smother it, never far from the line.
        p.targetX = Math.max(myGoalX - 50, Math.min(myGoalX + 50, ball.x));
        p.targetY = ball.y;
      }
      // A fast ball heading at my goal: dive for where the ball is now, not where the
      // numbers say it will be — a keeper guesses, and a good angled shot beats the guess.
      if (!owner && ball.vx !== 0) {
        const headingMine = (myGoalX < ball.x && ball.vx < 0) || (myGoalX > ball.x && ball.vx > 0);
        const closing = Math.hypot(ball.x - myGoalX, ball.y - cy) < 420;
        if (headingMine && closing && Math.hypot(ball.vx, ball.vy) > 350) {
          p.targetX = myGoalX + attackDir(p.team) * 14;
          p.targetY = ball.y;
        }
      }
      return;
    }

    if (owner === p) {
      // I have it: drive at their goal, shoot in range, pass when pressed.
      const distGoal = Math.hypot(theirGoalX - p.x, cy - p.y);
      p.targetX = theirGoalX;
      p.targetY = cy + (p.y - cy) * 0.3;
      const presser = nearestTo(1 - p.team, p.x, p.y, null);
      const pressed = presser && Math.hypot(presser.x - p.x, presser.y - p.y) < 55;
      if (distGoal < AI.shootRange && rng.next() < 0.45) p.wantShoot = true;
      else if (pressed && rng.next() < 0.7) p.wantPass = true;
      return;
    }

    if (owner && owner.team === p.team) {
      // A teammate has it: offer a lane — push up, stay wide of the carrier.
      const shift = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.35;
      p.targetX = Math.max(PITCH.x + 30, Math.min(PITCH.x + PITCH.width - 30, p.homeX + shift + attackDir(p.team) * 120));
      p.targetY = p.homeY + (ball.y - p.homeY) * 0.2;
      return;
    }

    if (owner && owner.team !== p.team) {
      // They have it: the two nearest press, the rest drop goalside.
      const rank = [...state.players].filter((q) => q.team === p.team && q.role !== 'GK')
        .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
      if (rank[0] === p || rank[1] === p) {
        p.targetX = ball.x;
        p.targetY = ball.y;
      } else {
        p.targetX = p.homeX + (ball.x - p.homeX) * 0.25;
        p.targetY = p.homeY;
      }
      return;
    }

    // Loose ball: the two nearest chase, the rest hold shape.
    const chasers = [...state.players].filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
    if (chasers[0] === p || chasers[1] === p) {
      p.targetX = ball.x;
      p.targetY = ball.y;
    } else {
      p.targetX = p.homeX;
      p.targetY = p.homeY;
    }
  }

  function movePlayer(p, tx, ty, sprint, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    const tired = p.stamina < PLAYER.tiredAt ? 0.55 : 1;
    const top = (sprint && p.stamina > 0.05 ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * tired;
    if (dist > 4) {
      const want = Math.min(top, (dist / dt) * 0.5);
      p.vx += ((dx / dist) * want - p.vx) * Math.min(1, PLAYER.accel * dt / top);
      p.vy += ((dy / dist) * want - p.vy) * Math.min(1, PLAYER.accel * dt / top);
      p.faceX = dx / dist;
      p.faceY = dy / dist;
    } else {
      p.vx *= Math.max(0, 1 - 8 * dt);
      p.vy *= Math.max(0, 1 - 8 * dt);
    }
    if (sprint && dist > 4) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    else p.stamina = Math.min(1, p.stamina + PLAYER.staminaRegen * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(PITCH.x - 10, Math.min(PITCH.x + PITCH.width + 10, p.x));
    p.y = Math.max(PITCH.y - 14, Math.min(PITCH.y + PITCH.height + 14, p.y));
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.owner) {
      const o = ball.owner;
      ball.x = o.x + o.faceX * (PLAYER.radius + BALL.radius + 2);
      ball.y = o.y + o.faceY * (PLAYER.radius + BALL.radius + 2);
      ball.z = 0;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      return EVENT_NONE;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravity * dt;
    if (ball.z < 0) {
      ball.z = 0;
      ball.vz = ball.vz < -120 ? -ball.vz * 0.35 : 0;
    }
    const drag = Math.max(0, 1 - BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    const cy = PITCH.y + PITCH.height / 2;
    const speed = Math.hypot(ball.vx, ball.vy);
    // Sidelines are walls on a street court: the ball bounces back in.
    if (ball.y < PITCH.y + BALL.radius) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.6;
    }
    if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.6;
    }
    // Posts: a rising shot can clatter off the woodwork.
    const inMouth = Math.abs(ball.y - cy) < GOAL.mouth / 2;
    const nearPost = Math.abs(Math.abs(ball.y - cy) - GOAL.mouth / 2) < BALL.radius + 4;
    if (nearPost && ball.z < 55) {
      if (ball.x < PITCH.x + BALL.radius + 2 && ball.vx < 0) {
        ball.vx = Math.abs(ball.vx) * 0.7;
        ball.x = PITCH.x + BALL.radius + 2;
        return EVENT_POST;
      }
      if (ball.x > PITCH.x + PITCH.width - BALL.radius - 2 && ball.vx > 0) {
        ball.vx = -Math.abs(ball.vx) * 0.7;
        ball.x = PITCH.x + PITCH.width - BALL.radius - 2;
        return EVENT_POST;
      }
    }
    // A player collects a loose ball that is slow and low enough. A goalkeeper also catches
    // a fast shot on his goal: he is the last line, and a save restarts the attack. This runs
    // before the goal check, so a keeper who gets a glove on it denies the goal.
    if (speed < 520 && ball.z < 26) {
      for (const p of state.players) {
        if (p.kickCd > 0.15) continue;
        if (Math.hypot(p.x - ball.x, p.y - ball.y) < PLAYER.radius + BALL.radius + 4) {
          ball.owner = p;
          ball.vx = 0;
          ball.vy = 0;
          ball.vz = 0;
          ball.z = 0;
          break;
        }
      }
    } else if (ball.z < 40) {
      for (const p of state.players) {
        if (p.role !== 'GK' || p.kickCd > 0.15) continue;
        const ownGoalX = goalCentreX(1 - p.team);
        const headingHome = (ownGoalX < ball.x && ball.vx < 0) || (ownGoalX > ball.x && ball.vx > 0);
        if (headingHome && Math.hypot(p.x - ball.x, p.y - ball.y) < PLAYER.radius + BALL.radius + 8) {
          ball.owner = p;
          ball.vx = 0;
          ball.vy = 0;
          ball.vz = 0;
          ball.z = 0;
          break;
        }
      }
    }
    if (ball.owner) return EVENT_NONE;
    // Goals: across the line inside the mouth, under the bar.
    if (ball.x < PITCH.x - 4 && inMouth && ball.z < 55) return scoreGoal(TEAM_AWAY);
    if (ball.x > PITCH.x + PITCH.width + 4 && inMouth && ball.z < 55) return scoreGoal(TEAM_HOME);
    // Behind the goal: the back wall stops it.
    if (ball.x < PITCH.x - GOAL.depth) {
      ball.x = PITCH.x - GOAL.depth;
      ball.vx = Math.abs(ball.vx) * 0.5;
    }
    if (ball.x > PITCH.x + PITCH.width + GOAL.depth) {
      ball.x = PITCH.x + PITCH.width + GOAL.depth;
      ball.vx = -Math.abs(ball.vx) * 0.5;
    }
    return EVENT_NONE;
  }

  function scoreGoal(team) {
    if (team === TEAM_HOME) state.scoreHome += 1;
    else state.scoreAway += 1;
    state.lastScorer = team;
    state.phase = 'goal';
    state.phaseTimer = 2.2;
    state.crowd = 1;
    state.goalFlash = 1;
    state.ball.vx = 0;
    state.ball.vy = 0;
    return team === TEAM_HOME ? EVENT_GOAL_HOME : EVENT_GOAL_AWAY;
  }

  function tackle(p) {
    const ball = state.ball;
    const owner = ball.owner;
    if (!owner || owner.team === p.team || p.tackleCd > 0) return;
    if (Math.hypot(p.x - owner.x, p.y - owner.y) < PLAYER.tackleRange) {
      p.tackleCd = PLAYER.tackleCooldown;
      // A clean tackle knocks it loose ahead of the tackler; a tired tackler fouls it away.
      const dir = attackDir(p.team);
      ball.owner = null;
      ball.vx = dir * 180 + (ball.x - p.x) * 2;
      ball.vy = (ball.y - p.y) * 2 + (rng.next() - 0.5) * 120;
      ball.vz = 40;
      owner.kickCd = Math.max(owner.kickCd, 0.5);
    }
  }

  function step(dt, input) {
    let events = EVENT_NONE;
    // Rain keeps falling whatever the phase.
    for (const drop of state.rain) {
      drop.y += drop.speed * dt;
      drop.x += 60 * dt;
      if (drop.y > FIELD.height) {
        drop.y = -20;
        drop.x = rng.range(0, FIELD.width);
      }
    }
    for (const puddle of state.puddles) puddle.shimmer += dt * 1.5;
    state.crowd = Math.max(0.25, state.crowd - dt * 0.12);
    state.goalFlash = Math.max(0, state.goalFlash - dt * 0.5);

    if (state.phase === 'over') return events;
    if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'kickoff';
        state.phaseTimer = 0.8;
        resetPositions(state.lastScorer === TEAM_HOME ? TEAM_AWAY : TEAM_HOME);
      }
      return events;
    }
    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) state.phase = 'play';
      return events;
    }

    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'over';
      return EVENT_OVER;
    }

    const controlled = state.players[state.controlled];
    if (input) {
      if (input.actions) {
        if (input.actions.has('switch')) switchControlled();
        if (input.actions.has('pass')) events |= doPass(controlled, input.aimX ?? state.ball.x + 200, input.aimY ?? state.ball.y);
        if (input.actions.has('shoot')) {
          const click = input.click;
          events |= doShoot(controlled, click ? click.x : undefined, click ? click.y : undefined);
        }
      }
      const mv = input.move || { x: 0, y: 0, sprint: false };
      movePlayer(controlled, controlled.x + mv.x * 60, controlled.y + mv.y * 60, mv.sprint, dt);
    }

    for (const p of state.players) {
      if (p.controlled) continue;
      aiThink(p, dt);
      const myGoalX = goalCentreX(1 - p.team);
      const ballThreat = !state.ball.owner
        && Math.hypot(state.ball.vx, state.ball.vy) > 350
        && ((myGoalX < state.ball.x && state.ball.vx < 0) || (myGoalX > state.ball.x && state.ball.vx > 0))
        && Math.hypot(state.ball.x - myGoalX, state.ball.y - (PITCH.y + PITCH.height / 2)) < 350;
      const sprint = (Math.hypot(p.targetX - p.x, p.targetY - p.y) > 120 && p.stamina > 0.3) || (p.role === 'GK' && ballThreat);
      movePlayer(p, p.targetX, p.targetY, sprint, dt);
      if (p.wantShoot) events |= doShoot(p, undefined, undefined);
      else if (p.wantPass) events |= doPass(p, goalCentreX(p.team), PITCH.y + PITCH.height / 2);
      p.wantShoot = false;
      p.wantPass = false;
      tackle(p);
    }
    for (const p of state.players) {
      p.kickCd = Math.max(0, p.kickCd - dt);
      p.tackleCd = Math.max(0, p.tackleCd - dt);
    }
    // Separate overlapping players a little so the pack never merges into one dot.
    for (let i = 0; i < state.players.length; i += 1) {
      for (let j = i + 1; j < state.players.length; j += 1) {
        const a = state.players[i];
        const b = state.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < PLAYER.radius * 2) {
          const push = (PLAYER.radius * 2 - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
    events |= stepBall(dt);
    autoSwitch();
    return events;
  }

  return {
    state,
    reset,
    step,
    EVENT_NONE,
    scoreGoal,
    doShoot,
    doPass,
    switchControlled,
  };
}
