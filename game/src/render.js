// Everything the eye sees: the stands and crowd, the striped pitch with its
// markings, the two goals with nets, the kits, the ball, the scoreboard and
// clock, and the title, pause, goal and full-time screens.
import { FIELD, GOAL, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas, font) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function drawCrowd(state) {
    const wave = state.excitement;
    for (const fan of state.crowd) {
      const jump = wave > 0.05 ? Math.sin(state.time * 9 + fan.p) * 5 * wave : 0;
      ctx.fillStyle = fan.c;
      ctx.fillRect(fan.x - 2, fan.y - 2 + jump, 4, 4);
    }
  }

  function drawPitch() {
    // Striped grass.
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH.y, PITCH.w / 10 + 1, PITCH.h);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 2.5;
    // Boundary.
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle.
    const cx = PITCH.x + PITCH.w / 2;
    const cy = PITCH.y + PITCH.h / 2;
    ctx.beginPath();
    ctx.moveTo(cx, PITCH.y);
    ctx.lineTo(cx, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and spots, both ends.
    for (const left of [true, false]) {
      const x0 = left ? PITCH.x : PITCH.x + PITCH.w;
      const s = left ? 1 : -1;
      ctx.strokeRect(left ? PITCH.x : PITCH.x + PITCH.w - 168, PITCH.y + 118, 168, PITCH.h - 236);
      ctx.strokeRect(left ? PITCH.x : PITCH.x + PITCH.w - 72, PITCH.y + 198, 72, PITCH.h - 396);
      ctx.beginPath();
      ctx.arc(x0 + s * 116, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0, cy, 68, left ? -Math.PI / 2.6 : Math.PI - Math.PI / 2.6, left ? Math.PI / 2.6 : Math.PI + Math.PI / 2.6);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [x, y, a0, a1] of [
      [PITCH.x, PITCH.y, 0, Math.PI / 2],
      [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2, Math.PI],
      [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI, Math.PI * 1.5],
      [PITCH.x, PITCH.y + PITCH.h, Math.PI * 1.5, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(x, y, 16, a0, a1);
      ctx.stroke();
    }
  }

  function drawGoals() {
    for (const left of [true, false]) {
      const x = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
      const y = PITCH.y + PITCH.h / 2 - GOAL.mouth / 2;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(x, y, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = PALETTE.goalNet;
      ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        ctx.beginPath();
        ctx.moveTo(x + (i * GOAL.depth) / 5, y);
        ctx.lineTo(x + (i * GOAL.depth) / 5, y + GOAL.mouth);
        ctx.stroke();
      }
      for (let i = 0; i <= 10; i++) {
        ctx.beginPath();
        ctx.moveTo(x, y + (i * GOAL.mouth) / 10);
        ctx.lineTo(x + GOAL.depth, y + (i * GOAL.mouth) / 10);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.fillStyle = PALETTE.goalPost;
      ctx.fillRect(left ? PITCH.x - 3 : PITCH.x + PITCH.w - 2, y - 3, 5, 6);
      ctx.fillRect(left ? PITCH.x - 3 : PITCH.x + PITCH.w - 2, y + GOAL.mouth - 3, 5, 6);
      ctx.fillRect(left ? PITCH.x - 3 : PITCH.x + PITCH.w - 2, y - 3, 5, GOAL.mouth + 6);
    }
  }

  function drawPlayer(p, isControlled, time) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 4, PLAYER.radius, PLAYER.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled marker.
    if (isControlled) {
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER.radius - 16);
      ctx.lineTo(p.x - 7, p.y - PLAYER.radius - 26);
      ctx.lineTo(p.x + 7, p.y - PLAYER.radius - 26);
      ctx.closePath();
      ctx.fill();
      // Stamina ring.
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = p.stamina > 25 ? '#7be382' : '#ff7a5c';
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 6, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
      ctx.stroke();
    }
    // Sprint puff.
    if (p.sprinting) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(p.x - p.fx * 16, p.y - p.fy * 16, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Body: shirt circle with trim ring, shorts arc, head.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.fx * (PLAYER.radius - 2), p.y + p.fy * (PLAYER.radius - 2));
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 11px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // Goalkeeper gloves: yellow ring.
    if (p.role === 'GK') {
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBall(ball, time) {
    const speed = Math.hypot(ball.vx, ball.vy);
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 5, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2);
    ctx.stroke();
    // Spinning pentagon + seams, faster when the ball flies.
    const rot = time * (2 + speed / 60);
    ctx.fillStyle = PALETTE.ballPatch;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(rot) * 2.5, ball.y + Math.sin(rot) * 2.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.moveTo(ball.x - 6, ball.y - 3);
    ctx.lineTo(ball.x + 5, ball.y + 4);
    ctx.stroke();
  }

  function drawScoreboard(state) {
    const w = 460;
    const h = 52;
    const x = (FIELD.width - w) / 2;
    const y = 8;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 24px ${font}`;
    const minute = Math.min(90, Math.floor(state.clock) + 1);
    ctx.fillText(`${TEAMS.home.short}  ${state.score.home} — ${state.score.away}  ${TEAMS.away.short}`, FIELD.width / 2, y + 17);
    ctx.font = `bold 15px ${font}`;
    ctx.fillStyle = state.phase === 'fulltime' ? PALETTE.accent : '#cfe8d4';
    ctx.fillText(state.phase === 'fulltime' ? 'FULL TIME' : `${minute}'`, FIELD.width / 2, y + 40);
    // Team colour chips.
    ctx.fillStyle = TEAMS.home.shirt;
    ctx.fillRect(x + 14, y + 14, 14, 14);
    ctx.fillStyle = TEAMS.away.shirt;
    ctx.fillRect(x + w - 28, y + 14, 14, 14);
  }

  function drawShotMeter(state) {
    if (state.shotCharge <= 0) return;
    const w = 150;
    const h = 12;
    const x = (FIELD.width - w) / 2;
    const y = FIELD.height - 34;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - 6, y - 18, w + 12, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 11px ${font}`;
    ctx.textAlign = 'center';
    ctx.fillText('SHOT POWER', FIELD.width / 2, y - 8);
    ctx.fillStyle = '#333';
    ctx.fillRect(x, y + 2, w, h);
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#7be382');
    grad.addColorStop(0.6, '#ffd94d');
    grad.addColorStop(1, '#ff5c5c');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y + 2, w * state.shotCharge, h);
  }

  function drawHints() {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `12px ${font}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('WASD / arrows move · Shift sprint · Space shoot (hold to charge) · X pass · Click pass / run · P pause · M mute', 16, FIELD.height - 12);
  }

  function drawGoalBanner(state) {
    const team = TEAMS[state.goalTeam];
    ctx.fillStyle = PALETTE.banner;
    ctx.fillRect(0, FIELD.height / 2 - 74, FIELD.width, 148);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 64px ${font}`;
    ctx.fillText('GOAL!', FIELD.width / 2, FIELD.height / 2 + 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 26px ${font}`;
    ctx.fillText(`${team.name} — ${state.score.home} : ${state.score.away}`, FIELD.width / 2, FIELD.height / 2 + 52);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6,12,8,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 74px ${font}`;
    ctx.fillText('RIVERSIDE CUP', FIELD.width / 2, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 26px ${font}`;
    ctx.fillText('Riverside Rovers  vs  Harbor City  ·  5-a-side  ·  90 minutes', FIELD.width / 2, 240);
    ctx.font = `20px ${font}`;
    ctx.fillStyle = '#d7e2d4';
    ctx.fillText('You are the red Rovers. Control the marked player — the game switches', FIELD.width / 2, 300);
    ctx.fillText('you to the Rover nearest the ball. Pass, sprint, shoot, and win the Cup.', FIELD.width / 2, 328);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 19px ${font}`;
    ctx.fillText('WASD / arrows — move     Shift — sprint     Space — shoot (hold to charge)', FIELD.width / 2, 392);
    ctx.fillText('X — pass to a team-mate     Click — pass toward the spot / run there', FIELD.width / 2, 420);
    ctx.fillText('Right-click — shoot at the cursor     P — pause     M — mute', FIELD.width / 2, 448);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 24px ${font}`;
    ctx.fillText('Press Enter or Space, or click, to kick off', FIELD.width / 2, 520);
    if (best) {
      ctx.fillStyle = '#d7e2d4';
      ctx.font = `18px ${font}`;
      ctx.fillText(`Best result so far: ${best}`, FIELD.width / 2, 566);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,12,8,0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 52px ${font}`;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 6);
    ctx.font = `20px ${font}`;
    ctx.fillText('Press P or Enter to resume · R to restart the match', FIELD.width / 2, FIELD.height / 2 + 36);
  }

  function drawFullTime(state, best) {
    ctx.fillStyle = 'rgba(6,12,8,0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    const title =
      state.winner === 'home'
        ? 'RIVERSIDE WIN THE CUP!'
        : state.winner === 'away'
          ? 'HARBOR CITY WIN IT'
          : 'A DRAW AT FULL TIME';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 56px ${font}`;
    ctx.fillText(title, FIELD.width / 2, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 44px ${font}`;
    ctx.fillText(`${TEAMS.home.name}  ${state.score.home} — ${state.score.away}  ${TEAMS.away.name}`, FIELD.width / 2, 258);
    ctx.font = `20px ${font}`;
    ctx.fillStyle = '#d7e2d4';
    const goalLines = state.goals.map(
      (g) => `${g.minute}'  ${TEAMS[g.team].short}`,
    );
    ctx.fillText(goalLines.length ? `Goals: ${goalLines.join('   ·   ')}` : 'No goals — a goalless draw.', FIELD.width / 2, 312);
    ctx.fillText(
      `Shots ${TEAMS.home.short} ${state.stats.home.shots} — ${state.stats.away.shots} ${TEAMS.away.short}    Passes ${TEAMS.home.short} ${state.stats.home.passes} — ${state.stats.away.passes} ${TEAMS.away.short}`,
      FIELD.width / 2,
      346,
    );
    if (best) {
      ctx.fillText(`Best result so far: ${best}`, FIELD.width / 2, 380);
    }
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 24px ${font}`;
    ctx.fillText('Press R or Enter to play again', FIELD.width / 2, 452);
  }

  function draw(state, screen, best) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stands.
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, FIELD.width, 84);
    ctx.fillRect(0, FIELD.height - 84, FIELD.width, 84);
    ctx.fillRect(0, 84, 84, FIELD.height - 168);
    ctx.fillRect(FIELD.width - 84, 84, 84, FIELD.height - 168);
    ctx.strokeStyle = PALETTE.standLine;
    ctx.lineWidth = 2;
    ctx.strokeRect(84, 84, FIELD.width - 168, FIELD.height - 168);
    drawCrowd(state);
    drawPitch();
    drawGoals();
    // Players: away first so the controlled Rover draws on top.
    const controlled = state.players.filter((p) => p.team === 'home')[state.controlled];
    for (const p of state.players) {
      if (p.team === 'away') drawPlayer(p, false, state.time);
    }
    for (const p of state.players) {
      if (p.team === 'home') drawPlayer(p, p === controlled && screen === SCREEN_PLAY, state.time);
    }
    drawBall(state.ball, state.time);
    drawScoreboard(state);
    if (screen === SCREEN_PLAY) {
      drawShotMeter(state);
      drawHints();
    }
    if (state.phase === 'goal' && screen === SCREEN_PLAY) drawGoalBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawFullTime(state, best);
  }

  return { draw, fit };
}
