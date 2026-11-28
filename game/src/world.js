// The game's rules and state, with no drawing and no browser in it: the running turkey, the
// farmer closing in from behind, the pool of hazards and corn cobs, spawning, collisions, score,
// lives, distance and stages. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns.
import {
  CORN, FIELD, FARMER, HAZARDS, LEVEL, LIVES, METRES_PER_PIXEL, PLAYER, POOL_SIZE,
  PARTICLE_POOL, FLOATER_POOL, RUN, SPAWN, STAGES, WIN_DISTANCE,
} from './config.js';

export const KIND_OVEN = 0;
export const KIND_KNIFE = 1;
export const KIND_FENCE = 2;
export const KIND_HAY = 3;
export const KIND_PUDDLE = 4;
export const KIND_PIN = 5;
export const KIND_PAN = 6;
export const KIND_CORN = 7;

/** Hazards the turkey must slide under instead of jumping. */
export const DUCK_KINDS = new Set([KIND_KNIFE, KIND_PUDDLE, KIND_PIN, KIND_PAN]);

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_STAGE = 16;

const KNIFE_TOP = 0;
const KNIFE_SWING_LOW = 560;
const KNIFE_SWING_HIGH = 625;
const PAN_SWING_LOW = 520;
const PAN_SWING_HIGH = 622;
const PIN_Y = 596;
const PUDDLE_Y = 560;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/**
 * The turkey's hitbox, a little smaller than its drawn body: a jump that clears a hazard by a
 * whisker counts as clearing it, which is what makes near misses feel fair.
 */
function hitbox(player) {
  return { x: player.x + 10, y: player.y + 4, width: player.width - 20, height: player.height - 8 };
}

/** Which hazards this stage may throw at the turkey, as [kind, weight] pairs. */
function hazardTable(stage) {
  const table = [
    [KIND_FENCE, HAZARDS.fence.weight],
    [KIND_HAY, HAZARDS.hay.weight],
    [KIND_PUDDLE, HAZARDS.puddle.weight],
    [KIND_KNIFE, HAZARDS.knife.weight],
  ];
  if (stage >= 1) {
    table.push([KIND_PIN, HAZARDS.pin.weight]);
    table.push([KIND_OVEN, HAZARDS.oven.weight - 1]);
  }
  if (stage >= 2) {
    table.push([KIND_PAN, HAZARDS.pan.weight]);
    table.push([KIND_OVEN, HAZARDS.oven.weight]);
  }
  return table;
}

export function createWorld(random) {
  const player = {
    x: PLAYER.x, y: FIELD.groundY - PLAYER.height, vy: 0,
    width: PLAYER.width, height: PLAYER.height,
    onGround: true, jumps: 0, ducking: false, invulnerable: 0, squash: 0,
  };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, phase: 0, spin: 0 });
  }
  const particles = [];
  for (let index = 0; index < PARTICLE_POOL; index += 1) {
    particles.push({ active: false, kind: 0, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4 });
  }
  const floaters = [];
  for (let index = 0; index < FLOATER_POOL; index += 1) {
    floaters.push({ active: false, x: 0, y: 0, life: 0, text: '' });
  }
  const state = {
    player, items, particles, floaters,
    score: 0, corn: 0, distance: 0, lives: LIVES, level: 1,
    stage: 0, banner: 0, bannerText: STAGES[0].name,
    farmerGap: FARMER.startGap, speed: RUN.startSpeed, scrollX: 0,
    elapsed: 0, hazardTimer: SPAWN.first, cornTimer: CORN.interval,
    dustTimer: 0, shake: 0, over: false, escaped: false,
  };

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) if (!particles[index].active) return particles[index];
    return null;
  }

  function freeFloater() {
    for (let index = 0; index < floaters.length; index += 1) if (!floaters[index].active) return floaters[index];
    return null;
  }

  /** kind 0 is dust, kind 1 is a gobble feather. */
  function spawnParticle(kind, x, y, vx, vy, life, size) {
    const p = freeParticle();
    if (p === null) return;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.maxLife = life;
    p.size = size;
  }

  function spawnDust() {
    spawnParticle(0, player.x + random() * player.width, FIELD.groundY - 2,
      -40 - random() * 60, -20 - random() * 50, 0.4 + random() * 0.3, 5 + random() * 5);
  }

  function spawnLandingDust() {
    for (let index = 0; index < 4; index += 1) spawnDust();
  }

  function spawnGobble() {
    for (let index = 0; index < 5; index += 1) {
      spawnParticle(1, player.x + player.width / 2 + (random() - 0.5) * 40,
        player.y + 10, (random() - 0.5) * 120, -80 - random() * 80, 0.7 + random() * 0.4, 6 + random() * 4);
    }
  }

  function spawnFloater(x, y, text) {
    const f = freeFloater();
    if (f === null) return;
    f.active = true;
    f.x = x;
    f.y = y;
    f.life = 0.9;
    f.text = text;
  }

  function reset() {
    player.x = PLAYER.x;
    player.y = FIELD.groundY - PLAYER.height;
    player.vy = 0;
    player.width = PLAYER.width;
    player.height = PLAYER.height;
    player.onGround = true;
    player.jumps = 0;
    player.ducking = false;
    player.invulnerable = 0;
    player.squash = 0;
    for (const item of items) item.active = false;
    for (const p of particles) p.active = false;
    for (const f of floaters) f.active = false;
    state.score = 0;
    state.corn = 0;
    state.distance = 0;
    state.lives = LIVES;
    state.level = 1;
    state.stage = 0;
    state.banner = 0;
    state.bannerText = STAGES[0].name;
    state.farmerGap = FARMER.startGap;
    state.speed = RUN.startSpeed;
    state.scrollX = 0;
    state.elapsed = 0;
    state.hazardTimer = SPAWN.first;
    state.cornTimer = CORN.interval;
    state.dustTimer = 0;
    state.shake = 0;
    state.over = false;
    state.escaped = false;
    spawnGobble();
  }

  function pickHazardKind() {
    const table = hazardTable(state.stage);
    let total = 0;
    for (const entry of table) total += entry[1];
    let roll = random() * total;
    for (const entry of table) {
      roll -= entry[1];
      if (roll <= 0) return entry[0];
    }
    return KIND_FENCE;
  }

  function spawnHazard() {
    const item = freeItem();
    if (item === null) return;
    const kind = pickHazardKind();
    item.active = true;
    item.kind = kind;
    item.phase = random() * Math.PI * 2;
    item.spin = 0;
    item.x = FIELD.width + 40;
    if (kind === KIND_OVEN) {
      item.width = HAZARDS.oven.width;
      item.height = HAZARDS.oven.height;
      item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_FENCE) {
      item.width = HAZARDS.fence.width;
      item.height = HAZARDS.fence.height;
      item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_HAY) {
      item.width = HAZARDS.hay.width;
      item.height = HAZARDS.hay.height;
      item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_KNIFE) {
      item.width = HAZARDS.knife.width;
      item.height = KNIFE_SWING_LOW;
      item.y = KNIFE_TOP;
    } else if (kind === KIND_PAN) {
      item.width = HAZARDS.pan.width;
      item.height = PAN_SWING_LOW;
      item.y = KNIFE_TOP;
    } else if (kind === KIND_PUDDLE) {
      item.width = HAZARDS.puddle.width;
      item.height = HAZARDS.puddle.height;
      item.y = PUDDLE_Y;
    } else if (kind === KIND_PIN) {
      item.width = HAZARDS.pin.width;
      item.height = HAZARDS.pin.height;
      item.y = PIN_Y;
    }
  }

  /** A row of corn on the ground, or an arc of corn to jump for. */
  function spawnCorn() {
    const arc = random() < 0.5;
    const count = 3 + Math.floor(random() * (CORN.arcSize - 2));
    const startX = FIELD.width + 40;
    for (let index = 0; index < count; index += 1) {
      const item = freeItem();
      if (item === null) return;
      item.active = true;
      item.kind = KIND_CORN;
      item.width = CORN.size;
      item.height = CORN.size;
      item.phase = 0;
      item.spin = 0;
      item.x = startX + index * (CORN.size + 14);
      if (arc) {
        const arcT = index / Math.max(1, count - 1);
        item.y = FIELD.groundY - CORN.size - 30 - Math.sin(arcT * Math.PI) * 130;
      } else {
        item.y = FIELD.groundY - CORN.size - 6;
      }
    }
  }

  function spawnInterval() {
    const progress = Math.min(1, state.distance / WIN_DISTANCE);
    return Math.max(SPAWN.fastest, SPAWN.base - (SPAWN.base - SPAWN.fastest) * progress) + random() * SPAWN.jitter;
  }

  function updateStage() {
    let stage = 0;
    for (let index = 0; index < STAGES.length; index += 1) {
      if (state.distance >= STAGES[index].from) stage = index;
    }
    if (stage !== state.stage) {
      state.stage = stage;
      state.bannerText = STAGES[stage].name;
      state.banner = 2.2;
      return true;
    }
    return false;
  }

  function movePlayer(dt, control) {
    const wasAirborne = !player.onGround;
    if (control.duck && player.onGround) {
      player.ducking = true;
      player.height = PLAYER.duckHeight;
    } else {
      player.ducking = false;
      player.height = PLAYER.height;
    }
    if (player.onGround) player.y = FIELD.groundY - player.height;
    if (control.jump) {
      if (player.onGround) {
        player.vy = -PLAYER.jumpVelocity;
        player.onGround = false;
        player.jumps = 1;
        player.squash = -0.18;
      } else if (player.jumps < 2) {
        player.vy = -PLAYER.doubleJumpVelocity;
        player.jumps = 2;
        player.squash = -0.18;
        spawnDust();
      }
    }
    if (!player.onGround) {
      player.vy += PLAYER.gravity * dt;
      if (control.duck) player.vy += PLAYER.airDuckFall * dt;
    }
    player.y += player.vy * dt;
    if (player.y + player.height >= FIELD.groundY) {
      player.y = FIELD.groundY - player.height;
      player.vy = 0;
      if (wasAirborne) {
        player.squash = 0.2;
        spawnLandingDust();
      }
      player.onGround = true;
      player.jumps = 0;
    }
    if (player.squash !== 0) {
      player.squash += (0 - player.squash) * Math.min(1, dt * 10);
      if (Math.abs(player.squash) < 0.01) player.squash = 0;
    }
  }

  /**
   * One fixed step. `control` is { jump, duck }: jump is a one-frame press, duck is held.
   * With `harmless` set (the title screen's backdrop) the turkey runs and things scroll past,
   * but nothing touches the player, nothing scores and the farmer never catches anyone.
   */
  function step(dt, control, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));
    const progress = Math.min(1, state.distance / WIN_DISTANCE);
    state.speed = RUN.startSpeed + (RUN.maxSpeed - RUN.startSpeed) * progress;
    state.scrollX += state.speed * dt;
    state.distance += state.speed * dt * METRES_PER_PIXEL;
    if (updateStage()) events |= EVENT_STAGE;
    if (state.banner > 0) state.banner = Math.max(0, state.banner - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    if (!harmless) {
      state.farmerGap = Math.max(0, state.farmerGap - FARMER.driftPerSecond * dt);
      if (state.farmerGap === 0) {
        state.over = true;
        return EVENT_OVER;
      }
    }

    movePlayer(dt, control);

    if (player.onGround && !player.ducking) {
      state.dustTimer -= dt;
      if (state.dustTimer <= 0) {
        spawnDust();
        state.dustTimer = RUN.dustEvery;
      }
    }

    state.hazardTimer -= dt;
    if (state.hazardTimer <= 0) {
      spawnHazard();
      state.hazardTimer = spawnInterval();
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCorn();
      state.cornTimer = CORN.interval + random() * CORN.intervalJitter;
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.x -= state.speed * dt;
      if (item.kind === KIND_KNIFE || item.kind === KIND_PAN) {
        item.phase += dt * 2.2;
        const swing = Math.sin(item.phase) * 0.5 + 0.5;
        item.height = item.kind === KIND_KNIFE
          ? KNIFE_SWING_LOW + swing * (KNIFE_SWING_HIGH - KNIFE_SWING_LOW)
          : PAN_SWING_LOW + swing * (PAN_SWING_HIGH - PAN_SWING_LOW);
      }
      if (item.kind === KIND_PIN) item.spin += dt * 9;
      if (item.x + item.width < -40) {
        item.active = false;
        continue;
      }
      if (harmless || !overlaps(item, player)) continue;
      if (item.kind === KIND_CORN) {
        item.active = false;
        state.corn += 1;
        state.farmerGap = Math.min(1, state.farmerGap + FARMER.cornGain);
        spawnFloater(item.x, item.y - 10, `+${CORN.points}`);
        events |= EVENT_CORN;
      } else if (player.invulnerable === 0 && overlaps(item, hitbox(player))) {
        item.active = false;
        state.lives -= 1;
        state.farmerGap = Math.max(0, state.farmerGap - FARMER.hitLoss);
        player.invulnerable = PLAYER.invulnerable;
        player.squash = 0.25;
        state.shake = 0.35;
        events |= EVENT_HIT;
        if (state.lives === 0 || state.farmerGap === 0) {
          state.over = true;
          events |= EVENT_OVER;
          break;
        }
      }
    }

    for (let index = 0; index < particles.length; index += 1) {
      const p = particles[index];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      if (p.kind === 1) p.vy += 60 * dt;
      else p.vy -= 20 * dt;
    }
    for (let index = 0; index < floaters.length; index += 1) {
      const f = floaters[index];
      if (!f.active) continue;
      f.life -= dt;
      f.y -= 40 * dt;
      if (f.life <= 0) f.active = false;
    }

    if (!harmless) state.score = Math.floor(state.distance) + state.corn * CORN.points;

    if (!harmless && state.distance >= WIN_DISTANCE) {
      state.over = true;
      state.escaped = true;
      events |= EVENT_OVER | EVENT_ESCAPED;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
