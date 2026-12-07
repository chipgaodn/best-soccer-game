// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Night street court: floodlit pitch with
// mowing stripes, puddles that catch the light, rain, two stands of crowd that bounce when a
// goal goes in, and a scoreboard bar across the top.
import { BALL, FIELD, FONT, GOAL, PALETTE, PITCH, PLAYER } from './config.js';
import { TEAM_AWAY, TEAM_HOME } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 120, line: 36, bottom: 78 };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function clockText(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'middle';
    context.fillText(value, x, y);
  }

  function drawCrowd(state, top) {
    const y0 = top ? 18 : FIELD.height - 78;
    const rows = 3;
    const cols = 46;
    const bounce = state.crowd;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const wave = Math.sin(c * 0.55 + r * 1.3 + state.clock * 2) * bounce;
        const x = 40 + c * 27 + (r % 2) * 12;
        const y = y0 + r * 18 - Math.abs(wave) * 9;
        const hue = (c * 37 + r * 91) % 360;
        context.fillStyle = `hsl(${hue} 55% ${bounce > 0.6 ? 68 : 48}%)`;
        context.beginPath();
        context.arc(x, y, 6, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawPitch(state) {
    // Mowing stripes.
    for (let i = 0; i < 10; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.pitch : PALETTE.pitchDark;
      context.fillRect(PITCH.x + (i * PITCH.width) / 10, PITCH.y, PITCH.width / 10, PITCH.height);
    }
    // Puddles catch the floodlights.
    for (const puddle of state.puddles) {
      const gleam = 0.35 + 0.2 * Math.sin(puddle.shimmer);
      context.fillStyle = `rgba(127, 179, 213, ${gleam})`;
      context.beginPath();
      context.ellipse(puddle.x, puddle.y, puddle.rx, puddle.ry, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255, 243, 196, 0.25)';
      context.beginPath();
      context.ellipse(puddle.x - puddle.rx * 0.3, puddle.y - 2, puddle.rx * 0.4, puddle.ry * 0.4, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Lines: boundary, halfway, centre circle, boxes, spots.
    context.strokeStyle = PALETTE.pitchLine;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    context.beginPath();
    context.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    context.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    context.stroke();
    context.beginPath();
    context.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 70, 0, Math.PI * 2);
    context.stroke();
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      context.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 100, 150, PITCH.height - 200);
      context.strokeRect(Math.min(x0, x0 + dir * 60), PITCH.y + 170, 60, PITCH.height - 340);
      context.beginPath();
      context.arc(x0 + dir * 105, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      context.fillStyle = PALETTE.pitchLine;
      context.fill();
    }
    // Goals: posts, net and a mouth that glows when a goal flashes.
    const cy = PITCH.y + PITCH.height / 2;
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? -1 : 1;
      context.fillStyle = state.goalFlash > 0.3 ? '#fff3c4' : PALETTE.net;
      context.globalAlpha = 0.35 + state.goalFlash * 0.4;
      context.fillRect(Math.min(x0, x0 + dir * GOAL.depth), cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      context.globalAlpha = 1;
      context.strokeStyle = PALETTE.net;
      context.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        context.beginPath();
        context.moveTo(x0 + dir * ((GOAL.depth * i) / 4), cy - GOAL.mouth / 2);
        context.lineTo(x0 + dir * ((GOAL.depth * i) / 4), cy + GOAL.mouth / 2);
        context.stroke();
      }
      context.fillStyle = PALETTE.goalPost;
      context.fillRect(x0 - 3, cy - GOAL.mouth / 2 - 3, 6, 6);
      context.fillRect(x0 - 3, cy + GOAL.mouth / 2 - 3, 6, 6);
      context.fillRect(x0 - 2, cy - GOAL.mouth / 2, 4, GOAL.mouth);
    }
  }

  function drawPlayer(p, state) {
    const home = p.team === TEAM_HOME;
    const kit = home ? PALETTE.home : PALETTE.away;
    const kitDark = home ? PALETTE.homeDark : PALETTE.awayDark;
    // Stamina ring: full bright, tired grey.
    context.strokeStyle = p.stamina < 0.25 ? '#e5534b' : 'rgba(255,255,255,0.55)';
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(p.x, p.y, PLAYER.radius + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.stamina);
    context.stroke();
    // Shadow, body, shirt stripe, head.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.ellipse(p.x + 3, p.y + PLAYER.radius - 2, PLAYER.radius * 0.9, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = kit;
    context.beginPath();
    context.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = kitDark;
    context.fillRect(p.x - PLAYER.radius, p.y - 3, PLAYER.radius * 2, 6);
    context.fillStyle = '#f5e6c8';
    context.beginPath();
    context.arc(p.x + p.faceX * 3, p.y + p.faceY * 3 - 2, 5.5, 0, Math.PI * 2);
    context.fill();
    if (p.controlled) {
      context.strokeStyle = '#ffffff';
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(p.x, p.y, PLAYER.radius + 9, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.moveTo(p.x, p.y - PLAYER.radius - 20);
      context.lineTo(p.x - 6, p.y - PLAYER.radius - 10);
      context.lineTo(p.x + 6, p.y - PLAYER.radius - 10);
      context.closePath();
      context.fill();
    }
    if (p.role === 'GK') {
      text('GK', p.x, p.y + PLAYER.radius + 12, 11, PALETTE.text, 'center', '700');
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const scale = 1 + ball.z / 160;
    const shadowR = BALL.radius * (1 - Math.min(0.5, ball.z / 200));
    context.fillStyle = 'rgba(0,0,0,0.4)';
    context.beginPath();
    context.ellipse(ball.x, ball.y + 2, shadowR, shadowR * 0.45, 0, 0, Math.PI * 2);
    context.fill();
    const bx = ball.x;
    const by = ball.y - ball.z * 0.55;
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(bx, by, BALL.radius * scale, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ballShade;
    context.beginPath();
    context.arc(bx - 2, by - 2, 3.2 * scale, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(bx + 3.5, by + 3, 2 * scale, 0, Math.PI * 2);
    context.fill();
    // A rising shot gets a faint trail so it reads at speed.
    if (ball.z > 12) {
      context.strokeStyle = 'rgba(245,242,232,0.5)';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(bx - ball.vx * 0.05, by - ball.vz * 0.02 + ball.z * 0.1);
      context.lineTo(bx, by);
      context.stroke();
    }
  }

  function drawScoreboard(state) {
    const cx = FIELD.width / 2;
    const w = 460;
    const h = 44;
    const y = 8;
    context.fillStyle = 'rgba(10,14,26,0.85)';
    context.fillRect(cx - w / 2, y, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(cx - w / 2, y, w, h);
    context.fillStyle = PALETTE.home;
    context.fillRect(cx - w / 2 + 8, y + 12, 16, 16);
    text(state.homeName, cx - w / 2 + 32, y + h / 2 + 1, 17, PALETTE.text, 'left', '700');
    text(`${state.scoreHome} — ${state.scoreAway}`, cx, y + h / 2 + 1, 24, PALETTE.text, 'center', '800');
    context.fillStyle = PALETTE.away;
    context.fillRect(cx + w / 2 - 24, y + 12, 16, 16);
    text(state.awayName, cx + w / 2 - 32, y + h / 2 + 1, 17, PALETTE.text, 'right', '700');
    text(clockText(state.clock), cx, y + h + 18, 16, state.clock < 30 ? '#ff8a7a' : PALETTE.muted, 'center', '700');
    // Shots tally, small, under the clock.
    text(`Shots ${state.shotsHome} : ${state.shotsAway}`, cx, y + h + 38, 12, PALETTE.muted, 'center');
  }

  function drawRain(state) {
    context.strokeStyle = 'rgba(159,196,232,0.4)';
    context.lineWidth = 1.5;
    context.beginPath();
    for (const drop of state.rain) {
      context.moveTo(drop.x, drop.y);
      context.lineTo(drop.x - 3, drop.y + drop.len);
    }
    context.stroke();
  }

  function drawFloodlights() {
    for (const x of [140, 640, 1140]) {
      const grad = context.createRadialGradient(x, 40, 6, x, 40, 260);
      grad.addColorStop(0, 'rgba(255,243,196,0.28)');
      grad.addColorStop(1, 'rgba(255,243,196,0)');
      context.fillStyle = grad;
      context.fillRect(x - 260, 0, 520, 300);
      context.fillStyle = PALETTE.floodlight;
      context.beginPath();
      context.arc(x, 26, 9, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + PANEL.line * lines.length + PANEL.bottom - PANEL.top + 40;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = PANEL.top;
    context.fillStyle = 'rgba(10,16,30,0.88)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, FIELD.width / 2, y + 44, 34, PALETTE.text, 'center', '800');
    lines.forEach((line, i) => {
      text(line.text, FIELD.width / 2, y + 96 + i * PANEL.line, line.size || 18, line.color || PALETTE.text, 'center', line.weight);
    });
    if (prompt) text(prompt, FIELD.width / 2, y + height - 30, 17, PALETTE.muted, 'center', '600');
  }

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // Night sky, stands, then the pitch.
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.standRoof;
    context.fillRect(0, 0, FIELD.width, 100);
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, FIELD.height - 100, FIELD.width, 100);
    drawCrowd(state, true);
    drawCrowd(state, false);
    drawPitch(state);
    drawFloodlights();
    for (const p of state.players) drawPlayer(p, state);
    drawBall(state);
    drawRain(state);
    drawScoreboard(state);

    // Controls strip, always visible during play so the game teaches itself.
    if (screen === SCREEN_PLAY) {
      text('WASD / arrows — move · Shift — sprint · Space — pass · X or click — shoot at the aim · Tab — switch player · P — pause', FIELD.width / 2, FIELD.height - 8, 14, PALETTE.muted, 'center');
      if (state.phase === 'goal') {
        const scorer = state.lastScorer === TEAM_HOME ? state.homeName : state.awayName;
        text('GOAL!', FIELD.width / 2, 210, 64, '#ffd34d', 'center', '900');
        text(`${scorer} score — ${state.scoreHome} : ${state.scoreAway}`, FIELD.width / 2, 262, 22, PALETTE.text, 'center', '700');
      }
      if (state.phase === 'kickoff') text('Kick-off…', FIELD.width / 2, 210, 30, PALETTE.text, 'center', '700');
    }

    if (screen === SCREEN_TITLE) {
      drawPanel('PUDDLE DERBY', [
        { text: 'Night street soccer in the rain — Lantern Rovers vs Harbour Rats.', size: 19 },
        { text: 'First to the final whistle wins. Sprint drains stamina —', size: 17, color: PALETTE.muted },
        { text: 'spend it shaping a move, not chasing the ball.', size: 17, color: PALETTE.muted },
        { text: 'Move: WASD / arrows · Sprint: Shift · Pass: Space', size: 17 },
        { text: 'Shoot: X or click where to aim · Switch: Tab · Pause: P', size: 17 },
        { text: '3-minute match · rain, puddles and a crowd that erupts on every goal.', size: 16, color: PALETTE.muted },
      ], 'Press Enter or click to kick off', PALETTE.home);
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', [
        { text: `${state.homeName} ${state.scoreHome} — ${state.scoreAway} ${state.awayName}`, size: 20 },
        { text: `${clockText(state.clock)} left on the clock.`, size: 18, color: PALETTE.muted },
      ], 'Press P to resume · Enter to restart the match');
    }
    if (screen === SCREEN_OVER) {
      const homeWon = state.scoreHome > state.scoreAway;
      const drawn = state.scoreHome === state.scoreAway;
      const title = drawn ? 'FULL TIME — DRAW' : homeWon ? 'FULL TIME — ROVERS WIN!' : 'FULL TIME — RATS WIN';
      drawPanel(title, [
        { text: `${state.homeName} ${state.scoreHome} — ${state.scoreAway} ${state.awayName}`, size: 24, weight: '800' },
        { text: `Shots ${state.shotsHome} : ${state.shotsAway} · Best winning margin ${best}`, size: 17, color: PALETTE.muted },
        { text: 'The crowd is still singing in the rain.', size: 17, color: PALETTE.muted },
      ], 'Press Enter to play again', homeWon ? PALETTE.home : PALETTE.away);
    }
  }

  return { draw, view };
}
