// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Every
// sprite is drawn in canvas code (a turkey, a farmer, an oven, a carving knife, corn, fences,
// hay, a barn, kitchen props); the only text is canvas text for the HUD and the panels. Text
// that holds a number is rebuilt only when the number changes, so a frame allocates nothing.
import { FIELD, FONT, LIVES, PALETTE, STAGES } from './config.js';
import { KIND_CORN, KIND_FENCE, KIND_HAY, KIND_KNIFE, KIND_OVEN, KIND_PAN, KIND_PIN, KIND_PUDDLE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The mute speaker's hit box in playfield coordinates; main.js tests pointer taps against it. */
export const SPEAKER_RECT = { x: 1228, y: 16, width: 36, height: 36 };

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 150, line: 36, bottom: 76 };
const HEART_SIZE = 22;
const HEART_GAP = 8;
const FARMER_BAR = { x: 24, y: 104, width: 220, height: 14 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const distanceLabel = cachedLabel('DISTANCE ');
  const finalLabel = cachedLabel('SCORE ');
  const distanceFinalLabel = cachedLabel('DISTANCE ');
  const bestLabel = cachedLabel('BEST ');
  let audioMuted = false;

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

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function stageOf(state) {
    return STAGES[state.stage];
  }

  function drawSky(state) {
    const stage = stageOf(state);
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, stage.skyTop);
    gradient.addColorStop(1, stage.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    context.fillStyle = stage.sun;
    context.beginPath();
    context.arc(1080, 110, 46, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 246, 230, 0.85)';
    for (let index = 0; index < 4; index += 1) {
      const cx = ((index * 397 + state.scrollX * 0.1) % 1400) - 60;
      const cy = 70 + index * 38;
      context.beginPath();
      context.ellipse(cx, cy, 70, 20, 0, 0, Math.PI * 2);
      context.ellipse(cx + 44, cy + 8, 50, 16, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHills(state) {
    const stage = stageOf(state);
    context.fillStyle = stage.hillFar;
    for (let index = 0; index < 4; index += 1) {
      const cx = ((index * 520 - state.scrollX * 0.25) % 1560) - 140;
      context.beginPath();
      context.ellipse(cx, FIELD.groundY, 340, 120, 0, Math.PI, 0);
      context.fill();
    }
    context.fillStyle = stage.hillNear;
    for (let index = 0; index < 4; index += 1) {
      const cx = ((index * 430 - state.scrollX * 0.5 + 200) % 1500) - 110;
      context.beginPath();
      context.ellipse(cx, FIELD.groundY, 300, 70, 0, Math.PI, 0);
      context.fill();
    }
  }

  /** A red barn sliding past in the middle distance, farmyard and barnyard only. */
  function drawBarn(state) {
    if (state.stage >= 2) return;
    const stage = stageOf(state);
    const bx = ((900 - state.scrollX * 0.4) % 1800) - 260;
    const by = FIELD.groundY - 150;
    context.fillStyle = stage.accent;
    context.fillRect(bx, by + 40, 180, 110);
    context.beginPath();
    context.moveTo(bx - 12, by + 44);
    context.lineTo(bx + 90, by - 10);
    context.lineTo(bx + 192, by + 44);
    context.closePath();
    context.fill();
    context.fillStyle = stage.groundDark;
    context.fillRect(bx + 66, by + 86, 48, 64);
    context.strokeStyle = stage.groundDark;
    context.lineWidth = 3;
    context.strokeRect(bx + 20, by + 70, 26, 26);
  }

  /** The kitchen's back wall: a window on the night, a shelf of jars and hanging pans. */
  function drawKitchenWall(state) {
    const stage = stageOf(state);
    context.fillStyle = stage.hillFar;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    context.fillStyle = '#2a1a3a';
    context.fillRect(180, 120, 220, 180);
    context.fillStyle = '#ffe9b0';
    context.beginPath();
    context.arc(330, 170, 26, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = stage.groundDark;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(290, 120);
    context.lineTo(290, 300);
    context.moveTo(180, 210);
    context.lineTo(400, 210);
    context.stroke();
    context.fillStyle = stage.groundDark;
    context.fillRect(760, 150, 320, 14);
    for (let index = 0; index < 4; index += 1) {
      const jarX = 780 + index * 72;
      context.fillStyle = index % 2 === 0 ? '#c96a2e' : '#7ba23f';
      context.beginPath();
      context.ellipse(jarX + 18, 128, 20, 24, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = '#5a3a28';
    context.lineWidth = 4;
    for (let index = 0; index < 3; index += 1) {
      const panX = 560 + index * 90;
      context.beginPath();
      context.moveTo(panX, 60);
      context.lineTo(panX, 96);
      context.stroke();
      context.fillStyle = PALETTE.pan;
      context.beginPath();
      context.arc(panX, 118, 22, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGround(state) {
    const stage = stageOf(state);
    context.fillStyle = stage.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = stage.groundDark;
    context.fillRect(0, FIELD.groundY, FIELD.width, 6);
    if (state.stage >= 2) {
      context.strokeStyle = stage.groundDark;
      context.lineWidth = 2;
      for (let index = 0; index < 10; index += 1) {
        const tx = ((index * 160 - state.scrollX) % 1440) - 80;
        context.beginPath();
        context.moveTo(tx, FIELD.groundY + 6);
        context.lineTo(tx, FIELD.height);
        context.stroke();
      }
      return;
    }
    context.fillStyle = stage.groundDark;
    for (let index = 0; index < 14; index += 1) {
      const px = ((index * 130 - state.scrollX) % 1560) - 40;
      context.beginPath();
      context.ellipse(px, FIELD.groundY + 26, 12, 4, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = stage.groundDark;
    context.lineWidth = 3;
    for (let index = 0; index < 8; index += 1) {
      const gx = ((index * 220 - state.scrollX * 0.9) % 1760) - 40;
      context.beginPath();
      context.moveTo(gx, FIELD.groundY + 10);
      context.lineTo(gx + 14, FIELD.groundY - 6);
      context.moveTo(gx + 14, FIELD.groundY + 10);
      context.lineTo(gx + 28, FIELD.groundY - 6);
      context.stroke();
    }
  }

  function drawBackground(state) {
    if (state.stage >= 2) {
      drawSky(state);
      drawKitchenWall(state);
    } else {
      drawSky(state);
      drawHills(state);
      drawBarn(state);
    }
    drawGround(state);
  }

  /** A swinging carving knife: handle at the pivot, blade hanging down and swaying. */
  function drawKnife(item) {
    const pivotY = 0;
    const angle = Math.sin(item.phase) * 0.45;
    context.save();
    context.translate(item.x + item.width / 2, pivotY);
    context.rotate(angle);
    context.fillStyle = PALETTE.handle;
    context.fillRect(-item.width * 0.28, 0, item.width * 0.56, 26);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(-item.width / 2, 26);
    context.lineTo(item.width / 2, 26);
    context.lineTo(0, item.height);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.knifeEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(item.width / 2, 26);
    context.lineTo(0, item.height);
    context.stroke();
    context.restore();
  }

  /** A hanging copper pan, swaying like the knife. */
  function drawPan(item) {
    const angle = Math.sin(item.phase) * 0.4;
    context.save();
    context.translate(item.x + item.width / 2, 0);
    context.rotate(angle);
    context.strokeStyle = '#5a3a28';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, 34);
    context.stroke();
    context.fillStyle = PALETTE.pan;
    context.beginPath();
    context.arc(0, 34 + item.height / 2 - 17, item.width / 2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#7a4a1e';
    context.beginPath();
    context.arc(0, 34 + item.height / 2 - 17, item.width / 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  /** A hot oven with a glowing door and a chimney, its fire flickering. */
  function drawOven(item, state) {
    const flicker = 0.7 + Math.sin(state.elapsed * 9 + item.x * 0.01) * 0.3;
    context.fillStyle = PALETTE.oven;
    context.fillRect(item.x, item.y, item.width, item.height);
    context.fillStyle = '#2a2725';
    context.fillRect(item.x + 14, item.y + 34, item.width - 28, 62);
    context.fillStyle = PALETTE.ovenGlow;
    context.globalAlpha = flicker;
    context.beginPath();
    context.moveTo(item.x + 22, item.y + 88);
    context.lineTo(item.x + 34, item.y + 52);
    context.lineTo(item.x + 48, item.y + 88);
    context.lineTo(item.x + 62, item.y + 52);
    context.lineTo(item.x + 74, item.y + 88);
    context.closePath();
    context.fill();
    context.globalAlpha = 1;
    context.fillStyle = '#5a5552';
    context.fillRect(item.x + item.width - 22, item.y - 22, 12, 24);
    context.fillStyle = PALETTE.knife;
    for (let index = 0; index < 3; index += 1) {
      context.fillRect(item.x + 16 + index * 22, item.y + 12, 14, 8);
    }
  }

  function drawFence(item) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(item.x + 6, item.y + 8, 10, item.height - 8);
    context.fillRect(item.x + item.width - 16, item.y + 8, 10, item.height - 8);
    context.fillRect(item.x, item.y + 12, item.width, 10);
    context.fillRect(item.x, item.y + 36, item.width, 10);
  }

  function drawHay(item) {
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + item.height / 2, item.height / 2, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#a87c22';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + item.height / 2, item.height / 4, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + item.height / 2, item.height / 2 - 6, 0.4, 2.2);
    context.stroke();
  }

  /** A mud puddle that sprays arcs of mud: slide under the spray. */
  function drawPuddle(item, state) {
    context.fillStyle = PALETTE.puddle;
    context.beginPath();
    context.ellipse(item.x + item.width / 2, FIELD.groundY - 4, item.width / 2, 10, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.puddle;
    context.lineWidth = 5;
    const wobble = Math.sin(state.elapsed * 6 + item.x * 0.02) * 6;
    context.beginPath();
    context.arc(item.x + item.width * 0.25, FIELD.groundY - 30, 34, Math.PI * 1.15, Math.PI * 1.85);
    context.stroke();
    context.beginPath();
    context.arc(item.x + item.width * 0.7, FIELD.groundY - 36 + wobble, 30, Math.PI * 1.1, Math.PI * 1.9);
    context.stroke();
  }

  /** A rolling pin hurled at head height, spinning as it flies. */
  function drawPin(item) {
    context.save();
    context.translate(item.x + item.width / 2, item.y + item.height / 2);
    context.rotate(item.spin);
    context.fillStyle = PALETTE.pin;
    context.fillRect(-22, -9, 44, 18);
    context.fillStyle = PALETTE.handle;
    context.fillRect(-33, -4, 12, 8);
    context.fillRect(21, -4, 12, 8);
    context.restore();
  }

  function drawCorn(item, state) {
    const bob = Math.sin(state.elapsed * 4 + item.x * 0.05) * 3;
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + bob;
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(cx - 12, cy + 4);
    context.lineTo(cx - 20, cy + 14);
    context.lineTo(cx - 6, cy + 12);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(cx, cy, 9, 13, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9a41e';
    for (let index = -1; index <= 1; index += 1) {
      context.fillRect(cx + index * 5 - 1, cy - 9, 2, 18);
    }
  }

  function drawHazard(item, state) {
    if (item.kind === KIND_CORN) {
      drawCorn(item, state);
      return;
    }
    if (item.kind === KIND_KNIFE) drawKnife(item);
    else if (item.kind === KIND_PAN) drawPan(item);
    else if (item.kind === KIND_OVEN) drawOven(item, state);
    else if (item.kind === KIND_FENCE) drawFence(item);
    else if (item.kind === KIND_HAY) drawHay(item);
    else if (item.kind === KIND_PUDDLE) drawPuddle(item, state);
    else if (item.kind === KIND_PIN) drawPin(item);
  }

  /**
   * The turkey: a fanned tail, a round brown body, a small head with a beak and a red wattle.
   * Squash-and-stretch rides on player.squash; legs run, tuck in the air, and flatten in a slide.
   */
  function drawTurkey(player, state) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const running = player.onGround && !player.ducking;
    const legSwing = running ? Math.sin(state.elapsed * 18) * 10 : 0;
    const squashY = 1 + player.squash;
    const squashX = 1 - player.squash * 0.6;
    context.save();
    context.translate(cx, base);
    context.scale(squashX, squashY);
    context.translate(-cx, -base);
    const tailBaseY = base - player.height * 0.35;
    for (let index = 0; index < 5; index += 1) {
      const spread = (index - 2) * 0.42;
      context.fillStyle = PALETTE.tail[index % PALETTE.tail.length];
      context.save();
      context.translate(cx - player.width * 0.2, tailBaseY);
      context.rotate(spread - 0.5);
      context.beginPath();
      context.ellipse(-player.width * 0.28, -player.height * 0.42, player.width * 0.16, player.height * 0.5, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.ellipse(cx, base - player.height * 0.42, player.width * 0.36, player.height * 0.42, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.playerDark;
    context.beginPath();
    context.ellipse(cx - 4, base - player.height * 0.4, player.width * 0.16, player.height * 0.22, -0.4, 0, Math.PI * 2);
    context.fill();
    const headX = cx + player.width * 0.3;
    const headY = base - player.height * (player.ducking ? 0.62 : 0.92);
    context.fillStyle = PALETTE.head;
    context.beginPath();
    context.arc(headX, headY, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(headX + 10, headY - 2);
    context.lineTo(headX + 24, headY + 3);
    context.lineTo(headX + 10, headY + 7);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(headX + 8, headY + 12, 4, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2a1a10';
    context.beginPath();
    context.arc(headX + 5, headY - 3, 2.5, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.beak;
    context.lineWidth = 4;
    if (running) {
      context.beginPath();
      context.moveTo(cx - 6, base - 6);
      context.lineTo(cx - 6 + legSwing, base);
      context.moveTo(cx + 8, base - 6);
      context.lineTo(cx + 8 - legSwing, base);
      context.stroke();
    } else if (!player.onGround) {
      context.beginPath();
      context.moveTo(cx - 6, base - 6);
      context.lineTo(cx - 12, base - 2);
      context.moveTo(cx + 8, base - 6);
      context.lineTo(cx + 14, base - 2);
      context.stroke();
    }
    context.restore();
  }

  /** The farmer, chasing from the left: straw hat, red shirt, overalls, arms reaching for the turkey. */
  function drawFarmer(state, xOverride) {
    const gap = state.farmerGap;
    const x = xOverride !== undefined ? xOverride : 8 + (1 - gap) * 240;
    const base = FIELD.groundY;
    const legSwing = Math.sin(state.elapsed * 16) * 12;
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(x + 22, base - 44);
    context.lineTo(x + 22 + legSwing, base);
    context.moveTo(x + 38, base - 44);
    context.lineTo(x + 38 - legSwing, base);
    context.stroke();
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(x + 14, base - 84, 48, 44);
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(x + 10, base - 108, 56, 30);
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(x + 58, base - 100);
    context.lineTo(x + 84, base - 92);
    context.moveTo(x + 58, base - 88);
    context.lineTo(x + 82, base - 76);
    context.stroke();
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(x + 38, base - 126, 17, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(x + 38, base - 138, 30, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(x + 22, base - 158, 32, 22);
    context.fillStyle = '#2a1a10';
    context.fillRect(x + 30, base - 132, 8, 3);
    context.fillRect(x + 44, base - 132, 8, 3);
    context.strokeStyle = '#2a1a10';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x + 28, base - 138);
    context.lineTo(x + 38, base - 135);
    context.moveTo(x + 48, base - 135);
    context.lineTo(x + 56, base - 138);
    context.stroke();
    if (gap < 0.35) {
      text('!', x + 38, base - 176, 34, PALETTE.heart, 'center');
    }
  }

  function drawParticles(state) {
    for (let index = 0; index < state.particles.length; index += 1) {
      const p = state.particles[index];
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 0) {
        context.globalAlpha = alpha * 0.7;
        context.fillStyle = PALETTE.dust;
        context.beginPath();
        context.arc(p.x, p.y, p.size * (1.6 - alpha * 0.6), 0, Math.PI * 2);
        context.fill();
      } else {
        context.globalAlpha = alpha;
        context.fillStyle = PALETTE.tail[1];
        context.beginPath();
        context.ellipse(p.x, p.y, p.size, p.size * 0.5, p.life * 3, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalAlpha = 1;
    for (let index = 0; index < state.floaters.length; index += 1) {
      const f = state.floaters[index];
      if (!f.active) continue;
      context.globalAlpha = Math.max(0, f.life / 0.9);
      text(f.text, f.x, f.y, 24, PALETTE.floater, 'center');
    }
    context.globalAlpha = 1;
  }

  function drawHeart(x, y, size, filled) {
    context.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
    context.beginPath();
    context.moveTo(x, y + size * 0.35);
    context.bezierCurveTo(x - size * 0.6, y - size * 0.25, x - size * 0.3, y - size * 0.7, x, y - size * 0.2);
    context.bezierCurveTo(x + size * 0.3, y - size * 0.7, x + size * 0.6, y - size * 0.25, x, y + size * 0.35);
    context.fill();
  }

  function drawSpeaker() {
    const rect = SPEAKER_RECT;
    context.fillStyle = 'rgba(43, 24, 12, 0.55)';
    context.beginPath();
    context.arc(rect.x + rect.width / 2, rect.y + rect.height / 2, 18, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.text;
    context.beginPath();
    context.moveTo(rect.x + 8, rect.y + 14);
    context.lineTo(rect.x + 14, rect.y + 14);
    context.lineTo(rect.x + 20, rect.y + 8);
    context.lineTo(rect.x + 20, rect.y + 28);
    context.lineTo(rect.x + 14, rect.y + 22);
    context.lineTo(rect.x + 8, rect.y + 22);
    context.closePath();
    context.fill();
    if (audioMuted) {
      context.strokeStyle = PALETTE.heart;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(rect.x + 23, rect.y + 11);
      context.lineTo(rect.x + 31, rect.y + 25);
      context.moveTo(rect.x + 31, rect.y + 11);
      context.lineTo(rect.x + 23, rect.y + 25);
      context.stroke();
    } else {
      context.strokeStyle = PALETTE.text;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(rect.x + 22, rect.y + 18, 6, -0.9, 0.9);
      context.stroke();
    }
  }

  function drawHud(state, best) {
    const stage = stageOf(state);
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 28, PALETTE.text, 'left');
    text(distanceLabel(`${Math.floor(state.distance)} m`), 24, 52, 22, PALETTE.text, 'left');
    text('FARMER', FARMER_BAR.x, 82, 16, PALETTE.text, 'left');
    context.fillStyle = PALETTE.barBack;
    context.fillRect(FARMER_BAR.x, FARMER_BAR.y, FARMER_BAR.width, FARMER_BAR.height);
    const gapColor = state.farmerGap > 0.35 ? PALETTE.barGood : state.farmerGap > 0.15 ? PALETTE.barWarn : PALETTE.barBad;
    context.fillStyle = gapColor;
    context.fillRect(FARMER_BAR.x, FARMER_BAR.y, FARMER_BAR.width * state.farmerGap, FARMER_BAR.height);
    text(stage.name, FIELD.width / 2, 18, 26, PALETTE.text, 'center');
    text(bestLabel(best), 1216, 18, 22, PALETTE.text, 'right');
    const firstHeart = 1216 - LIVES * (HEART_SIZE + HEART_GAP) + HEART_GAP;
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(firstHeart + life * (HEART_SIZE + HEART_GAP) + HEART_SIZE / 2, 62, HEART_SIZE, life < state.lives);
    }
    drawSpeaker();
  }

  function drawBanner(state) {
    if (state.banner <= 0) return;
    const stage = stageOf(state);
    context.globalAlpha = Math.min(1, state.banner);
    context.textBaseline = 'alphabetic';
    text(stage.name, FIELD.width / 2, 210, 64, stage.banner, 'center');
    context.globalAlpha = 1;
  }

  function drawField(state) {
    context.save();
    if (state.shake > 0) {
      const strength = state.shake * 22;
      context.translate(Math.sin(state.elapsed * 97) * strength, Math.cos(state.elapsed * 83) * strength * 0.6);
    }
    drawBackground(state);
    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      drawHazard(item, state);
    }
    drawFarmer(state);
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) drawTurkey(player, state);
    drawParticles(state);
    context.restore();
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 52, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.corn, 'center');
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      const lines = [
        'Escape Thanksgiving! Outrun the farmer, dodge the oven',
        'and the carving knife, and grab the corn on the way.',
        'JUMP: Space / ↑ / W / click      DUCK: ↓ / S      PAUSE: P',
        `Best ${best}`,
      ];
      drawPanel('TURKEY RUN', lines, 'Press Space or click to start');
      return;
    }
    drawHud(state, best);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const lines = state.escaped
        ? ['You made it past Thanksgiving!', finalLabel(state.score), distanceFinalLabel(`${Math.floor(state.distance)} m`), bestLabel(best)]
        : ['The farmer caught you for dinner.', finalLabel(state.score), distanceFinalLabel(`${Math.floor(state.distance)} m`), bestLabel(best)];
      drawPanel(state.escaped ? 'ESCAPED!' : 'CAUGHT!', lines, 'Press Space or click to run again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    setMuted(muted) {
      audioMuted = muted;
    },
  };
}
