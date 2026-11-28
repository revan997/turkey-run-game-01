// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward from a
// fresh world for a fixed number of steps, steered by a simple autopilot (jump the ground hazards,
// slide under the hanging ones, hop for high corn), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { DUCK_KINDS, EVENT_OVER, KIND_CORN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
/**
 * How far ahead, in pixels, the autopilot reacts: the play scene's pilot sees the hazard early
 * and keeps all its lives; the end scene's reacts late and skips every third jump, so it is
 * caught out once the hazards speed up, as a hurried player is.
 */
const LOOKAHEAD_PLAY = 120;
const LOOKAHEAD_END = 70;
const DUCK_AHEAD_PLAY = 200;
const DUCK_AHEAD_END = 80;

/** The nearest hazard still ahead of the turkey's beak, and how far ahead it is. */
function nearestHazard(state) {
  const player = state.player;
  const beak = player.x + player.width;
  let nearest = null;
  let nearestDistance = Infinity;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (!item.active || item.kind === KIND_CORN) continue;
    const distance = item.x - beak;
    // Still a threat while any of it overlaps the turkey, not just while its front is ahead.
    if (distance >= -(item.width + player.width) && distance < nearestDistance) {
      nearest = item;
      nearestDistance = distance;
    }
  }
  return { item: nearest, distance: nearestDistance };
}

/** The nearest corn cob still ahead of the turkey. */
function nearestCorn(state) {
  const player = state.player;
  const beak = player.x + player.width;
  let nearest = null;
  let nearestDistance = Infinity;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (!item.active || item.kind !== KIND_CORN) continue;
    const distance = item.x - beak;
    if (distance >= 0 && distance < nearestDistance) {
      nearest = item;
      nearestDistance = distance;
    }
  }
  return { item: nearest, distance: nearestDistance };
}

/**
 * Jump the ground hazards, slide under the hanging ones, hop for high corn. `memory` tracks the
 * hazard being dealt with: a clumsy pilot decides once per hazard, and skips every third one
 * outright — a hurried player who never even tries to dodge it.
 */
function autopilot(state, lookahead, duckAhead, memory) {
  const player = state.player;
  const hazard = nearestHazard(state);
  if (hazard.item !== null) {
    if (memory.item !== hazard.item || hazard.item.x > memory.x) {
      memory.item = hazard.item;
      memory.skip = memory.clumsy && memory.count % 3 === 0;
      memory.count += 1;
    }
    memory.x = hazard.item.x;
    if (memory.skip) return { jump: false, duck: false };
    if (DUCK_KINDS.has(hazard.item.kind)) {
      return { jump: false, duck: hazard.distance < duckAhead };
    }
    if (hazard.distance < lookahead && player.onGround) {
      return { jump: true, duck: false };
    }
    return { jump: false, duck: false };
  }
  memory.item = null;
  const corn = nearestCorn(state);
  if (corn.item !== null && corn.item.y < FIELD.groundY - 60 && corn.distance < 140 && player.onGround) {
    return { jump: true, duck: false };
  }
  return { jump: false, duck: false };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { jump: false, duck: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const lookahead = name === 'end' ? LOOKAHEAD_END : LOOKAHEAD_PLAY;
  const duckAhead = name === 'end' ? DUCK_AHEAD_END : DUCK_AHEAD_PLAY;
  const memory = { item: null, x: 0, skip: false, count: 0, clumsy: name === 'end' };
  for (let index = 0; index < limit / STEP; index += 1) {
    if (world.step(STEP, autopilot(world.state, lookahead, duckAhead, memory), false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0 || world.state.farmerGap === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
