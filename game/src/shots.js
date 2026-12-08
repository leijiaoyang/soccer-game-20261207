// Screenshot scenes (?shot=start|play|goal|end, with &seed=N). Each scene stages
// a real moment of the game through its own state — the same world the player
// plays in — then paints it twice and sets window.__shotReady.
import { GOAL, PITCH, TEAMS } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;

function place(world, teamKey, spots) {
  const players = world.state.players.filter((p) => p.team === teamKey);
  spots.forEach(([x, y], i) => {
    const p = players[i];
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.fx = TEAMS[teamKey].attacksRight ? 1 : -1;
    p.fy = 0;
  });
}

export function stageShot(name, world) {
  const s = world.state;
  if (name === 'start') {
    world.reset();
    return { screen: SCREEN_TITLE, best: 'Riverside Rovers 2 — 1 Harbor City' };
  }
  if (name === 'play') {
    world.reset();
    s.score = { home: 1, away: 0 };
    s.clock = 33;
    s.goals = [{ team: 'home', minute: 12 }];
    s.stats.home.shots = 6;
    s.stats.away.shots = 4;
    s.stats.home.passes = 18;
    s.stats.away.passes = 15;
    place(world, 'home', [
      [PITCH.x + 130, CY],
      [PITCH.x + 330, CY - 150],
      [PITCH.x + 330, CY + 150],
      [CX + 60, CY - 40],
      [CX + 220, CY + 30],
    ]);
    place(world, 'away', [
      [PITCH.x + PITCH.w - 130, CY],
      [PITCH.x + PITCH.w - 360, CY - 140],
      [PITCH.x + PITCH.w - 360, CY + 150],
      [CX - 40, CY + 90],
      [CX + 120, CY - 110],
    ]);
    // The controlled midfielder dribbles at the Harbor box, a defender closing.
    const ball = s.ball;
    ball.x = CX + 220;
    ball.y = CY + 30;
    ball.vx = 60;
    ball.vy = 10;
    s.controlled = 4;
    const fw = s.players.filter((p) => p.team === 'home')[4];
    fw.fx = 1;
    fw.fy = -0.2;
    return { screen: SCREEN_PLAY, best: '' };
  }
  if (name === 'goal') {
    world.reset();
    s.score = { home: 2, away: 1 };
    s.clock = 66;
    s.goals = [
      { team: 'home', minute: 12 },
      { team: 'away', minute: 41 },
      { team: 'home', minute: 67 },
    ];
    s.stats.home.shots = 11;
    s.stats.away.shots = 7;
    s.stats.home.passes = 31;
    s.stats.away.passes = 27;
    s.phase = 'goal';
    s.goalTeam = 'home';
    s.goalTimer = 2.2;
    s.excitement = 1;
    s.ball.x = PITCH.x + PITCH.w + 12;
    s.ball.y = CY - 18;
    s.ball.vx = 30;
    s.ball.vy = 0;
    place(world, 'home', [
      [PITCH.x + 140, CY],
      [PITCH.x + 420, CY - 170],
      [PITCH.x + 420, CY + 170],
      [CX + 120, CY - 60],
      [PITCH.x + PITCH.w - 190, CY - 40],
    ]);
    place(world, 'away', [
      [PITCH.x + PITCH.w - 120, CY + 20],
      [PITCH.x + PITCH.w - 320, CY - 120],
      [PITCH.x + PITCH.w - 330, CY + 130],
      [CX - 60, CY + 80],
      [CX + 40, CY - 130],
    ]);
    return { screen: SCREEN_PLAY, best: '' };
  }
  if (name === 'end') {
    world.reset();
    s.score = { home: 3, away: 2 };
    s.clock = 90;
    s.goals = [
      { team: 'home', minute: 12 },
      { team: 'away', minute: 41 },
      { team: 'home', minute: 67 },
      { team: 'away', minute: 78 },
      { team: 'home', minute: 86 },
    ];
    s.stats.home.shots = 14;
    s.stats.away.shots = 9;
    s.stats.home.passes = 42;
    s.stats.away.passes = 35;
    s.phase = 'fulltime';
    s.over = true;
    s.winner = 'home';
    place(world, 'home', [
      [PITCH.x + 130, CY],
      [PITCH.x + 330, CY - 150],
      [PITCH.x + 330, CY + 150],
      [CX, CY - 40],
      [CX + 160, CY + 30],
    ]);
    place(world, 'away', [
      [PITCH.x + PITCH.w - 130, CY],
      [PITCH.x + PITCH.w - 360, CY - 140],
      [PITCH.x + PITCH.w - 360, CY + 150],
      [CX - 40, CY + 90],
      [CX + 120, CY - 110],
    ]);
    s.ball.x = CX;
    s.ball.y = CY;
    return { screen: SCREEN_OVER, best: 'Riverside Rovers 3 — 2 Harbor City' };
  }
  world.reset();
  return { screen: SCREEN_TITLE, best: '' };
}
