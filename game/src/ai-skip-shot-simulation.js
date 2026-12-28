// The AI skip: reads the house, calls a shot the way a real skip does —
// guard, draw, freeze, hit-and-roll, peel — then proves it by simulating
// every candidate on the same physics the live game uses. Difficulty is
// delivery error, never a dumber plan, so hard mode genuinely out-curls you.
import { HACK, HOUSE, distToButton } from './rink-config.js';
import { simulateShot } from './stone-physics-curl.js';
import { applySheetBoundaries, inFreeGuardZone, inHouse, positionValue, scoreEnd } from './house-scoring-hammer-rules.js';

export const AI_LEVELS = [
  { name: 'CLUB', angleError: 0.011, weightError: 0.16 },
  { name: 'PROVINCIAL', angleError: 0.006, weightError: 0.09 },
  { name: 'WORLD', angleError: 0.0028, weightError: 0.045 },
];

/** Aim angle from the hack that sends a stone at a target point, allowing
 *  for the curl a spinning stone will take on the way. */
function aimAt(target, spin, weight) {
  const dx = target.x - HACK.x, dy = target.y - HACK.y;
  const curlAllowance = spin * 0.04 * Math.min(1.4, 4.3 / weight);
  return Math.atan2(dy, dx) - curlAllowance;
}

function candidateShots(stones, team, stonesLeft, hammerTeam) {
  const mine = stones.filter((s) => !s.out && s.team === team);
  const theirs = stones.filter((s) => !s.out && s.team !== team);
  const result = scoreEnd(stones);
  const iCount = result.team === team;
  const list = [];
  const add = (call, target, weight, spin) => list.push({ call, aim: aimAt(target, spin, weight), weight, spin });

  // Draws: to the button, and to either side of it behind cover.
  for (const spin of [1, -1]) {
    add('Draw to the button', { x: HOUSE.x, y: 0 }, 4.28, spin);
    add('Draw top four-foot', { x: HOUSE.x - 0.55, y: spin * 0.5 }, 4.12, spin);
    add('Draw back of the house', { x: HOUSE.x + 0.85, y: -spin * 0.45 }, 4.5, spin);
  }
  // Guards: centre guard when counting, corner guard to build a wing.
  if (iCount || stonesLeft > 4) {
    add('Centre guard', { x: 10.35, y: 0 }, 3.9, 1);
    add('Centre guard', { x: 10.35, y: 0 }, 3.9, -1);
    add('Corner guard', { x: 10.5, y: 1.05 }, 3.95, -1);
    add('Corner guard', { x: 10.5, y: -1.05 }, 3.95, 1);
  }
  // Freeze onto their shot stone; hit and roll off every opponent stone
  // that matters; peel a guard that is covering their counter.
  const theirInHouse = theirs.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  for (const t of theirInHouse.slice(0, 4)) {
    add('Freeze to their shot stone', { x: t.x - 0.46, y: t.y }, 4.05, t.y >= 0 ? -1 : 1);
    for (const roll of [-0.32, 0, 0.32]) {
      add(roll === 0 ? 'Hit and stay' : 'Hit and roll',
        { x: t.x, y: t.y + roll }, roll === 0 ? 5.15 : 5.45, roll >= 0 ? 1 : -1);
    }
  }
  for (const g of theirs.filter(inFreeGuardZone).slice(0, 3)) {
    add('Peel the guard', { x: g.x, y: g.y }, 6.15, g.y >= 0 ? -1 : 1);
    add('Tick the guard aside', { x: g.x, y: g.y + (g.y >= 0 ? -0.3 : 0.3) }, 5.3, 1);
  }
  // Come-around behind our own guard when we hold the wing.
  for (const g of mine.filter(inFreeGuardZone).slice(0, 2)) {
    add('Come around the guard', { x: HOUSE.x - 0.3, y: g.y * 0.75 }, 4.22, g.y >= 0 ? 1 : -1);
  }
  // Last stone with hammer and nothing counting: the open draw for two.
  if (stonesLeft === 1 && hammerTeam === team && result.team !== team) {
    add('Hammer draw for the point', { x: HOUSE.x - 0.2, y: 0.35 }, 4.24, -1);
    add('Hammer draw for the point', { x: HOUSE.x - 0.2, y: -0.35 }, 4.24, 1);
  }
  return list;
}

/** Choose and slightly mis-deliver the AI's shot for this turn. */
export function chooseAiShot(stones, team, stonesLeft, hammerTeam, level, rng = Math.random) {
  const candidates = candidateShots(stones, team, stonesLeft, hammerTeam);
  let best = null;
  for (const c of candidates) {
    const sim = simulateShot(stones, team, c.aim, c.weight, c.spin);
    applySheetBoundaries(sim.stones, sim.shot);
    // The skip values the resting house, and prefers keeping its own
    // delivered stone in play — a blanked take-out is a wasted rock.
    let value = positionValue(sim.stones, team);
    if (!sim.shot.out && inHouse(sim.shot)) value += 0.3;
    if (sim.shot.out) value -= 0.45;
    // Depth of house beats a cleared house: every extra friendly stone in
    // the rings is a future point the opponent must spend a rock on.
    const myInHouse = sim.stones.filter((s) => !s.out && s.team === team && inHouse(s)).length;
    const theirInHouse = sim.stones.filter((s) => !s.out && s.team !== team && inHouse(s)).length;
    value += (myInHouse - theirInHouse) * 0.2;
    // Early in the end a skip builds: guards and draws first, take-outs
    // only when the opponent is already counting two or more.
    const building = /Guard|Draw|Freeze|Come around/.test(c.call);
    if (stonesLeft >= 5 && building) value += 0.38;
    if (stonesLeft >= 5 && !building && scoreEnd(stones).points < 2) value -= 0.3;
    if (!best || value > best.value) best = { ...c, value };
  }
  const err = AI_LEVELS[level] ?? AI_LEVELS[1];
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
  return {
    call: best.call,
    aim: best.aim + gauss() * err.angleError,
    weight: Math.max(2.5, best.weight + gauss() * err.weightError),
    spin: best.spin,
  };
}
