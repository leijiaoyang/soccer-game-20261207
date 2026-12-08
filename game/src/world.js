// The match itself: players, ball physics, AI, goals, the clock. No drawing
// here and no DOM: main.js drives it, render.js paints it.
import {
  AI,
  BALL,
  FORMATION,
  GOAL,
  MATCH_SECONDS,
  PITCH,
  PLAYER,
  STEP,
  TEAMS,
} from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICK = 4;
export const EVENT_BOUNCE = 8;
export const EVENT_WHISTLE = 16;
export const EVENT_PASS = 32;

const CENTER = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
const GOAL_Y = CENTER.y;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createWorld(rng) {
  // The crowd: fixed dots in the stands around the pitch, each with a colour
  // and a wave phase so the stands ripple when a goal goes in.
  const crowd = [];
  const colours = ['#e8d27a', '#7ab8e8', '#e88a7a', '#9fe08a', '#f4f6f2'];
  for (let x = 40; x < 1240; x += 17) {
    for (const y of [34, 56, 690, 668]) {
      if (rng() < 0.62) crowd.push({ x: x + rng() * 8, y: y + rng() * 6, c: colours[Math.floor(rng() * colours.length)], p: rng() * 6.28 });
    }
  }
  for (let y = 130; y < 620; y += 17) {
    for (const x of [34, 56, 1224, 1246]) {
      if (rng() < 0.62) crowd.push({ x: x + rng() * 8, y: y + rng() * 6, c: colours[Math.floor(rng() * colours.length)], p: rng() * 6.28 });
    }
  }

  const state = {
    crowd,
    players: [],
    ball: { x: CENTER.x, y: CENTER.y, vx: 0, vy: 0 },
    score: { home: 0, away: 0 },
    clock: 0,
    phase: 'play', // play | goal | fulltime
    goalTimer: 0,
    goalTeam: null,
    goals: [], // {team, minute}
    stats: { home: { shots: 0, passes: 0 }, away: { shots: 0, passes: 0 } },
    controlled: 3, // index into home players (outfield): the midfielder
    shotCharge: 0,
    prevShootHeld: false,
    moveTarget: null,
    excitement: 0,
    time: 0,
    kickoffTeam: 'home',
    over: false,
    winner: null,
    carrier: null, // the player dribbling the ball, if any
    freeTimer: 0, // seconds during which no one can pick the ball up (after a kick)
    pressTime: 0, // how long an opponent has stood on the carrier
    threat: { home: 0, away: 0 }, // how long the ball has flown at each goal
    lastKicker: null, // who last kicked it: only they cannot trap it right away
    stillTime: 0, // how long the carrier has stood still with the ball
  };

  function makePlayers(teamKey) {
    const team = TEAMS[teamKey];
    return FORMATION.map((spot, i) => ({
      team: teamKey,
      role: spot.role,
      num: i + 1,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      fx: team.attacksRight ? 1 : -1,
      fy: 0,
      stamina: PLAYER.staminaMax,
      sprinting: false,
      homeX: 0,
      homeY: 0,
      controlled: false,
      react: 0,
    }));
  }

  function placeKickoff(kickoffTeam) {
    for (const teamKey of ['home', 'away']) {
      const team = TEAMS[teamKey];
      const dir = team.attacksRight ? 1 : -1;
      state.players
        .filter((p) => p.team === teamKey)
        .forEach((p, i) => {
          const spot = FORMATION[i];
          // Formation x is measured from the team's own goal; mirror for away.
          const fx = team.attacksRight ? spot.x : 1 - spot.x;
          p.x = PITCH.x + fx * PITCH.w;
          p.y = PITCH.y + spot.y * PITCH.h;
          p.vx = 0;
          p.vy = 0;
          p.homeX = p.x;
          p.homeY = p.y;
          p.fx = dir;
          p.fy = 0;
        });
    }
    // The kickoff team's forward starts on the ball.
    const fw = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    fw.x = CENTER.x - (TEAMS[kickoffTeam].attacksRight ? 18 : -18);
    fw.y = CENTER.y;
    state.ball.x = CENTER.x;
    state.ball.y = CENTER.y;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.carrier = fw;
    state.freeTimer = 0;
    state.lastKicker = null;
    state.pressTime = 0;
    state.controlled = kickoffTeam === 'home' ? 3 : 3;
    state.moveTarget = null;
    state.shotCharge = 0;
  }

  function reset() {
    state.players = [...makePlayers('home'), ...makePlayers('away')];
    state.score = { home: 0, away: 0 };
    state.clock = 0;
    state.phase = 'play';
    state.goalTimer = 0;
    state.goalTeam = null;
    state.goals = [];
    state.stats = { home: { shots: 0, passes: 0 }, away: { shots: 0, passes: 0 } };
    state.excitement = 0;
    state.time = 0;
    state.threat = { home: 0, away: 0 };
    state.stillTime = 0;
    state.kickoffTeam = 'home';
    state.over = false;
    state.winner = null;
    placeKickoff('home');
  }

  reset();

  function homePlayers() {
    return state.players.filter((p) => p.team === 'home');
  }

  function goalCenter(teamKey) {
    // The goal the team attacks.
    const attacksRight = TEAMS[teamKey].attacksRight;
    return { x: attacksRight ? PITCH.x + PITCH.w : PITCH.x, y: GOAL_Y };
  }

  function ownGoalCenter(teamKey) {
    const attacksRight = TEAMS[teamKey].attacksRight;
    return { x: attacksRight ? PITCH.x : PITCH.x + PITCH.w, y: GOAL_Y };
  }

  function nearestPlayer(teamKey, x, y, outfieldOnly) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== teamKey) continue;
      if (outfieldOnly && p.role === 'GK') continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return { player: best, dist: bestD };
  }

  function ballOwner() {
    // Possession is explicit state, not a speed guess: the carrier keeps the
    // ball until they kick it, it is poked loose, or it gets away from them.
    return state.carrier;
  }

  function shoot(player, power, aimY) {
    const goal = goalCenter(player.team);
    const dx = goal.x - state.ball.x;
    const dy = aimY - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = BALL.shootPower * (0.45 + 0.55 * power);
    state.ball.vx = (dx / len) * speed;
    state.ball.vy = (dy / len) * speed;
    state.stats[player.team].shots += 1;
    state.carrier = null;
    state.freeTimer = 0.25;
    state.lastKicker = player;
  }

  function passTo(player, target, power) {
    const lead = 0.28;
    const tx = target.x + target.vx * lead;
    const ty = target.y + target.vy * lead;
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = Math.min(power ?? BALL.passPower, BALL.maxSpeed);
    state.ball.vx = (dx / len) * speed;
    state.ball.vy = (dy / len) * speed;
    state.stats[player.team].passes += 1;
    state.carrier = null;
    state.freeTimer = 0.25;
    state.lastKicker = player;
  }

  function bestPassTarget(player) {
    // The team-mate best placed in the direction the player faces: small
    // angle to the facing, then nearer is better.
    const mates = state.players.filter((p) => p.team === player.team && p !== player);
    let best = null;
    let bestScore = Infinity;
    for (const m of mates) {
      const dx = m.x - player.x;
      const dy = m.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      const dot = (dx / d) * player.fx + (dy / d) * player.fy;
      const angle = Math.acos(clamp(dot, -1, 1));
      const score = angle * 220 + d * 0.35;
      if (score < bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  function movePlayer(p, tx, ty, dt, sprint) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      p.vx *= 0.8;
      p.vy *= 0.8;
      return;
    }
    let speed = PLAYER.walkSpeed;
    p.sprinting = false;
    if (sprint && p.stamina > 1) {
      speed = PLAYER.sprintSpeed;
      p.sprinting = true;
      p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    } else {
      p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
    }
    if (p.stamina < 20) speed *= PLAYER.lowStaminaSpeed;
    const want = Math.min(speed, (d / dt) * 0.9);
    const ax = (dx / d) * want - p.vx;
    const ay = (dy / d) * want - p.vy;
    const aLen = Math.hypot(ax, ay);
    const maxA = PLAYER.accel * dt;
    const scale = aLen > maxA ? maxA / aLen : 1;
    p.vx += ax * scale;
    p.vy += ay * scale;
    p.fx = dx / d;
    p.fy = dy / d;
  }

  function aiThink(p, dt, owner) {
    const ball = state.ball;
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const ownGoal = ownGoalCenter(p.team);
    const targetGoal = goalCenter(p.team);
    const toBall = dist(p.x, p.y, ball.x, ball.y);
    const myTeamHasIt = owner && owner.team === p.team;
    const oppHasIt = owner && owner.team !== p.team;

    if (p.role === 'GK') {
      // Hold the line, track the ball; dive only when the ball is actually
      // threatening this goal — fast, close, and moving toward the line.
      // Otherwise a keeper would chase every loose ball around the pitch.
      const guardX = ownGoal.x + (TEAMS[p.team].attacksRight ? 26 : -26);
      const guardY = clamp(ball.y, GOAL_Y - GOAL.mouth / 2 + 12, GOAL_Y + GOAL.mouth / 2 - 12);
      const towardGoal = (TEAMS[p.team].attacksRight ? -ball.vx : ball.vx) > 60;
      const nearGoal = Math.abs(ball.x - ownGoal.x) < 170;
      // A keeper needs a beat to react to a shot: the dive only starts
      // once the ball has flown at the goal for 0.2 s, so a close-range
      // shot into the corner beats them and a long one gives them a chance.
      if (toBall < 90 && ballSpeed > 120 && towardGoal && nearGoal && state.threat[p.team] > 0.2) {
        // Dive at the ball's path.
        const t = clamp((p.x - ball.x) / (ball.vx || 1), 0, 0.6);
        movePlayer(p, ball.x + ball.vx * t, ball.y + ball.vy * t, dt, true);
      } else {
        movePlayer(p, guardX, guardY, dt, false);
      }
      return;
    }

    if (owner === p) {
      if (p.role === 'GK') {
        // A keeper who smothers the ball distributes at once: punt it to
        // the team-mate furthest up-field.
        const dir = TEAMS[p.team].attacksRight ? 1 : -1;
        const mates = state.players.filter((q) => q.team === p.team && q !== p);
        let target = null;
        let best = -Infinity;
        for (const m of mates) {
          const v = m.x * dir;
          if (v > best) {
            best = v;
            target = m;
          }
        }
        if (target) passTo(p, target, 620);
        return;
      }
      // I have the ball: drive at goal, shoot in range, pass if pressed.
      const goalDist = dist(p.x, p.y, targetGoal.x, targetGoal.y);
      const nearestOpp = nearestPlayer(p.team === 'home' ? 'away' : 'home', p.x, p.y, false);
      if (goalDist < AI.shootRange && rng() < AI.shootChance * dt * 4) {
        shoot(p, 0.55 + rng() * 0.45, targetGoal.y + (rng() - 0.5) * GOAL.mouth * 0.7);
        return;
      }
      if (nearestOpp.dist < AI.passPressure && rng() < AI.passChance * dt * 4) {
        const target = bestPassTarget(p);
        if (target) passTo(p, target);
        return;
      }
      // Dribble: head for goal but veer away from the nearest opponent.
      const ox = nearestOpp.player.x - p.x;
      const oy = nearestOpp.player.y - p.y;
      const od = Math.hypot(ox, oy) || 1;
      let tx = targetGoal.x;
      let ty = targetGoal.y + (p.y - targetGoal.y) * 0.25;
      if (nearestOpp.dist < 90) {
        tx -= (ox / od) * 90;
        ty -= (oy / od) * 90;
      }
      movePlayer(p, tx, ty, dt, goalDist < 320);
      return;
    }

    if (myTeamHasIt) {
      // Support run: push up-field into space, ahead of the ball.
      const dir = TEAMS[p.team].attacksRight ? 1 : -1;
      const tx = clamp(p.homeX + dir * (ball.x - CENTER.x) * 0.45, PITCH.x + 30, PITCH.x + PITCH.w - 30);
      const ty = clamp(p.homeY + (ball.y - CENTER.y) * 0.35, PITCH.y + 30, PITCH.y + PITCH.h - 30);
      movePlayer(p, tx, ty, dt, false);
      return;
    }

    if (oppHasIt || ballSpeed > BALL.dribbleSpeed) {
      // Press: the nearest outfield player hunts the ball, the rest fall back
      // toward their spots, shifted to the ball's side. The presser contains
      // at 30px — outside the trap and tackle ranges — rather than running
      // into the carrier, so nobody gets pinned and no pass is intercepted
      // by a defender standing on the passer. Only when the carrier has
      // stood still for over a second does the presser close in to tackle.
      const nearest = nearestPlayer(p.team, ball.x, ball.y, true);
      if (nearest.player === p && toBall < AI.chaseRadius) {
        const contain = state.stillTime > 1.2 ? 18 : 30;
        if (toBall > contain) {
          movePlayer(p, ball.x, ball.y, dt, toBall > 120);
        } else if (toBall < contain - 4) {
          // The ball came at the presser: back off and keep the gap, so the
          // ball never bounces off a defender standing in its path.
          const nx = (p.x - ball.x) / (toBall || 1);
          const ny = (p.y - ball.y) / (toBall || 1);
          movePlayer(p, p.x + nx * 40, p.y + ny * 40, dt, false);
        } else {
          p.vx *= 0.86;
          p.vy *= 0.86;
          p.fx = (ball.x - p.x) / (toBall || 1);
          p.fy = (ball.y - p.y) / (toBall || 1);
        }
        return;
      }
      const tx = clamp(p.homeX + (ball.x - CENTER.x) * 0.3, PITCH.x + 30, PITCH.x + PITCH.w - 30);
      const ty = clamp(p.homeY + (ball.y - CENTER.y) * 0.3, PITCH.y + 30, PITCH.y + PITCH.h - 30);
      movePlayer(p, tx, ty, dt, false);
      return;
    }

    // Loose ball: the nearest player of each team goes for it.
    const nearest = nearestPlayer(p.team, ball.x, ball.y, true);
    if (nearest.player === p) {
      movePlayer(p, ball.x, ball.y, dt, true);
    } else {
      movePlayer(p, p.homeX, p.homeY, dt, false);
    }
  }

  function step(dt, input, audio) {
    let events = 0;
    state.time += dt;
    state.excitement = Math.max(0, state.excitement - dt * 0.25);

    if (state.phase === 'fulltime') return events;
    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      // The ball trickles on, the players stop to celebrate.
      state.ball.x += state.ball.vx * dt;
      state.ball.y += state.ball.vy * dt;
      state.ball.vx *= 1 - BALL.friction * dt;
      state.ball.vy *= 1 - BALL.friction * dt;
      if (state.goalTimer <= 0) {
        state.phase = 'play';
        state.goalTeam = null;
        placeKickoff(state.kickoffTeam);
        events |= EVENT_WHISTLE;
      }
      return events;
    }

    // The clock: one real second is one match minute.
    state.clock += dt;
    if (state.clock >= MATCH_SECONDS) {
      state.clock = MATCH_SECONDS;
      state.phase = 'fulltime';
      state.over = true;
      state.winner =
        state.score.home === state.score.away
          ? 'draw'
          : state.score.home > state.score.away
            ? 'home'
            : 'away';
      return events | EVENT_FULLTIME | EVENT_WHISTLE;
    }

    const owner = ballOwner();
    const controlled = homePlayers()[state.controlled];

    // How long the ball has flown at each goal: the keepers react to this,
    // not to the instant a shot is struck.
    const ballSpeedNow = Math.hypot(state.ball.vx, state.ball.vy);
    if (ballSpeedNow > 300 && state.ball.vx > 0 && state.ball.x > PITCH.x + PITCH.w - 320) state.threat.away += dt;
    else state.threat.away = 0;
    if (ballSpeedNow > 300 && state.ball.vx < 0 && state.ball.x < PITCH.x + 320) state.threat.home += dt;
    else state.threat.home = 0;

    // How long the carrier has stood still: a presser only closes in for a
    // tackle after the carrier stops moving.
    if (owner && Math.hypot(owner.vx, owner.vy) < 30) state.stillTime += dt;
    else state.stillTime = 0;

    // --- Controlled player (keyboard / mouse) ---
    const dir = input.direction();
    if (dir.x !== 0 || dir.y !== 0) {
      state.moveTarget = null;
      movePlayer(
        controlled,
        controlled.x + dir.x * 60,
        controlled.y + dir.y * 60,
        dt,
        input.sprinting(),
      );
    } else if (state.moveTarget) {
      const d = dist(controlled.x, controlled.y, state.moveTarget.x, state.moveTarget.y);
      if (d < 12) state.moveTarget = null;
      else movePlayer(controlled, state.moveTarget.x, state.moveTarget.y, dt, false);
    } else {
      controlled.vx *= 0.86;
      controlled.vy *= 0.86;
      controlled.stamina = Math.min(PLAYER.staminaMax, controlled.stamina + PLAYER.staminaRegen * dt);
      controlled.sprinting = false;
    }
    if (dir.x !== 0 || dir.y !== 0) {
      controlled.fx = dir.x;
      controlled.fy = dir.y;
    }

    // Shot: hold Space to charge, release to strike at the goal.
    const shootHeld = input.shootHeld();
    if (shootHeld && owner === controlled) {
      state.shotCharge = Math.min(1, state.shotCharge + dt / 0.8);
    } else if (state.prevShootHeld && state.shotCharge > 0.12 && owner === controlled) {
      const goal = goalCenter('home');
      const aimY = goal.y + (controlled.y - goal.y) * 0.3 + controlled.fy * 60;
      shoot(controlled, state.shotCharge, aimY);
      state.shotCharge = 0;
      events |= EVENT_KICK;
    } else {
      state.shotCharge = 0;
    }
    state.prevShootHeld = shootHeld;

    // Pass with X: to the best team-mate in the facing direction.
    if (input.takePassKey() && owner === controlled) {
      const target = bestPassTarget(controlled);
      if (target) {
        passTo(controlled, target);
        state.controlled = homePlayers().indexOf(target);
        events |= EVENT_PASS;
      }
    }

    // Mouse: click near the ball to pass toward the spot (or shoot with a
    // right-click); click far away to run there.
    const click = input.takeClick();
    if (click) {
      const dBall = dist(controlled.x, controlled.y, state.ball.x, state.ball.y);
      if (owner === controlled && click.button === 2) {
        const dx = click.x - state.ball.x;
        const dy = click.y - state.ball.y;
        const len = Math.hypot(dx, dy) || 1;
        const speed = BALL.shootPower * 0.8;
        state.ball.vx = (dx / len) * speed;
        state.ball.vy = (dy / len) * speed;
        state.stats.home.shots += 1;
        state.carrier = null;
        state.freeTimer = 0.25;
        state.lastKicker = controlled;
        events |= EVENT_KICK;
      } else if (owner === controlled && click.button === 0) {
        const dx = click.x - state.ball.x;
        const dy = click.y - state.ball.y;
        const len = Math.hypot(dx, dy) || 1;
        const speed = clamp(len * 1.6, 240, BALL.passPower);
        state.ball.vx = (dx / len) * speed;
        state.ball.vy = (dy / len) * speed;
        state.stats.home.passes += 1;
        state.carrier = null;
        state.freeTimer = 0.25;
        state.lastKicker = controlled;
        events |= EVENT_PASS;
      } else if (click.button === 0) {
        state.moveTarget = { x: clamp(click.x, PITCH.x + 20, PITCH.x + PITCH.w - 20), y: clamp(click.y, PITCH.y + 20, PITCH.y + PITCH.h - 20) };
      }
      void dBall;
    }

    // --- AI for everyone else ---
    for (const p of state.players) {
      if (p === controlled) continue;
      p.react -= dt;
      if (p.react > 0) continue;
      aiThink(p, dt, owner);
      if (owner && owner.team !== p.team) p.react = 0; // keep pressing
    }

    // --- Integrate players, keep them on the pitch ---
    for (const p of state.players) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.x = clamp(p.x, PITCH.x - GOAL.depth - 4, PITCH.x + PITCH.w + GOAL.depth + 4);
      p.y = clamp(p.y, PITCH.y + 4, PITCH.y + PITCH.h - 4);
      // Players do not stand inside the goal mouth area behind the line.
      if (p.x < PITCH.x && Math.abs(p.y - GOAL_Y) > GOAL.mouth / 2) p.x = PITCH.x;
      if (p.x > PITCH.x + PITCH.w && Math.abs(p.y - GOAL_Y) > GOAL.mouth / 2) p.x = PITCH.x + PITCH.w;
    }
    // Separate overlapping players. The ball carrier has the right of way:
    // an opponent overlapping them is pushed the whole way out, so a presser
    // can never pin the carrier in place.
    for (let i = 0; i < state.players.length; i++) {
      for (let j = i + 1; j < state.players.length; j++) {
        const a = state.players[i];
        const b = state.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = min - d;
          const nx = dx / d;
          const ny = dy / d;
          if (a === state.carrier) {
            b.x += nx * push;
            b.y += ny * push;
          } else if (b === state.carrier) {
            a.x -= nx * push;
            a.y -= ny * push;
          } else {
            a.x -= nx * push * 0.5;
            a.y -= ny * push * 0.5;
            b.x += nx * push * 0.5;
            b.y += ny * push * 0.5;
          }
        }
      }
    }

    // --- Ball physics ---
    const ball = state.ball;
    const speedBefore = Math.hypot(ball.vx, ball.vy);
    const damp = Math.exp(-BALL.friction * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (state.freeTimer > 0) state.freeTimer -= dt;

    // The carrier keeps the ball at their feet while they dribble.
    if (state.carrier && dist(ball.x, ball.y, state.carrier.x, state.carrier.y) > 34) {
      state.carrier = null;
    }
    // A slow ball at someone's feet is theirs: they trap it instead of
    // booting it away, so a loose ball can always be picked up. The player
    // who just kicked it cannot take it straight back.
    if (!state.carrier && Math.hypot(ball.vx, ball.vy) < 120) {
      let best = null;
      let bestD = Infinity;
      for (const p of state.players) {
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best && bestD < PLAYER.radius + BALL.radius + 6 && (state.freeTimer <= 0 || best !== state.lastKicker)) state.carrier = best;
    }
    if (state.carrier) {
      const c = state.carrier;
      const fx = c.fx || 1;
      const fy = c.fy || 0;
      ball.x = c.x + fx * (PLAYER.radius + BALL.radius - 2);
      ball.y = c.y + fy * (PLAYER.radius + BALL.radius - 2);
      ball.vx = c.vx * 0.95;
      ball.vy = c.vy * 0.95;
      // A carried ball can still cross the line: that is a goal.
      const inMouth = Math.abs(ball.y - GOAL_Y) < GOAL.mouth / 2;
      if (ball.x < PITCH.x && inMouth) return doGoal('away', events);
      if (ball.x > PITCH.x + PITCH.w && inMouth) return doGoal('home', events);
      ball.x = clamp(ball.x, PITCH.x + BALL.radius, PITCH.x + PITCH.w - BALL.radius);
      ball.y = clamp(ball.y, PITCH.y + BALL.radius, PITCH.y + PITCH.h - BALL.radius);
    } else {
      // A running player knocks a loose ball along — unless it is a ball
      // they can trap: anything short of a rocket, not just kicked, is
      // caught at their feet instead of being booted away, so a pass can
      // actually be received and a loose ball can actually be picked up.
      // The player who just kicked it is skipped while the ball leaves
      // their foot, or the ball would bounce straight off the passer.
      for (const p of state.players) {
        if (p === state.lastKicker && state.freeTimer > 0) continue;
        const d = dist(p.x, p.y, ball.x, ball.y);
        const min = PLAYER.radius + BALL.radius;
        if (d < min && d > 0.01) {
          if ((state.freeTimer <= 0 || p !== state.lastKicker) && speedBefore < 500) {
            state.carrier = p;
            ball.x = p.x + (p.fx || 1) * (PLAYER.radius + BALL.radius - 2);
            ball.y = p.y + (p.fy || 0) * (PLAYER.radius + BALL.radius - 2);
            ball.vx = p.vx * 0.95;
            ball.vy = p.vy * 0.95;
            break;
          }
          const nx = (ball.x - p.x) / d;
          const ny = (ball.y - p.y) / d;
          ball.x = p.x + nx * min;
          ball.y = p.y + ny * min;
          const push = Math.max(60, Math.hypot(p.vx, p.vy) * 0.9);
          const along = ball.vx * nx + ball.vy * ny;
          if (along < push) {
            ball.vx += nx * (push - along);
            ball.vy += ny * (push - along);
          }
          if (speedBefore < 40) events |= EVENT_BOUNCE;
        }
      }

      // Walls: the ball bounces off the touchlines and the goal-line wall,
      // except through a goal mouth, where it is a goal.
      const top = PITCH.y + BALL.radius;
      const bottom = PITCH.y + PITCH.h - BALL.radius;
      if (ball.y < top) {
        ball.y = top;
        ball.vy = Math.abs(ball.vy) * 0.75;
        if (speedBefore > 120) events |= EVENT_BOUNCE;
      } else if (ball.y > bottom) {
        ball.y = bottom;
        ball.vy = -Math.abs(ball.vy) * 0.75;
        if (speedBefore > 120) events |= EVENT_BOUNCE;
      }
      const inMouth = Math.abs(ball.y - GOAL_Y) < GOAL.mouth / 2 - BALL.radius * 0.4;
      if (ball.x < PITCH.x - BALL.radius) {
        if (inMouth) return doGoal('away', events);
        ball.x = PITCH.x - BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.75;
        if (speedBefore > 120) events |= EVENT_BOUNCE;
      } else if (ball.x > PITCH.x + PITCH.w + BALL.radius) {
        if (inMouth) return doGoal('home', events);
        ball.x = PITCH.x + PITCH.w + BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.75;
        if (speedBefore > 120) events |= EVENT_BOUNCE;
      }
      // Cap the speed.
      const sp = Math.hypot(ball.vx, ball.vy);
      if (sp > BALL.maxSpeed) {
        ball.vx = (ball.vx / sp) * BALL.maxSpeed;
        ball.vy = (ball.vy / sp) * BALL.maxSpeed;
      }
    }

    // A defender standing on the carrier pokes the ball loose after a beat.
    // Only real contact counts: the presser's contain distance keeps them
    // 30px off a moving carrier, so this fires on a tackle, not a shadow.
    // A keeper on a ball flying at their goal smothers it at once.
    if (state.carrier) {
      const opp = state.carrier.team === 'home' ? 'away' : 'home';
      const near = nearestPlayer(opp, ball.x, ball.y, false);
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      const gkSmother =
        near.player &&
        near.player.role === 'GK' &&
        near.dist < 24 &&
        ballSpeed > 120 &&
        (TEAMS[near.player.team].attacksRight ? -ball.vx : ball.vx) > 60;
      if (gkSmother) {
        state.carrier = near.player;
        state.pressTime = 0;
        events |= EVENT_BOUNCE;
      } else if (near.dist < 22) {
        state.pressTime += dt;
        if (state.pressTime > 1.0) {
          const a = rng() * Math.PI * 2;
          state.carrier = null;
          state.freeTimer = 0.4;
          ball.vx = Math.cos(a) * 260;
          ball.vy = Math.sin(a) * 260;
          state.pressTime = 0;
          events |= EVENT_BOUNCE;
        }
      } else {
        state.pressTime = 0;
      }
    }

    // Control follows the ball: when a Rover has it, you are that Rover; when
    // the other team has it, or it is loose, you are the Rover nearest it.
    const cur = ballOwner();
    if (cur && cur.team === 'home' && cur.role !== 'GK') {
      state.controlled = homePlayers().indexOf(cur);
    } else if (!cur || cur.team === 'away') {
      const near = nearestPlayer('home', ball.x, ball.y, true);
      const curControlled = homePlayers()[state.controlled];
      if (near.player && near.player !== curControlled && near.dist < dist(curControlled.x, curControlled.y, ball.x, ball.y) - 30) {
        state.controlled = homePlayers().indexOf(near.player);
      }
    }

    return events;
  }

  function doGoal(team, events) {
    state.score[team] += 1;
    state.goals.push({ team, minute: Math.max(1, Math.ceil(state.clock)) });
    state.phase = 'goal';
    state.goalTimer = 2.8;
    state.goalTeam = team;
    state.kickoffTeam = team === 'home' ? 'away' : 'home';
    state.excitement = 1;
    state.carrier = null;
    state.freeTimer = 0.3;
    state.pressTime = 0;
    return events | EVENT_GOAL;
  }

  return {
    state,
    reset,
    step,
    placeKickoff,
    goalCenter,
    ownGoalCenter,
    ballOwner,
    homePlayers,
    get STEP() {
      return STEP;
    },
  };
}
