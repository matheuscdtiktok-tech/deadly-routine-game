// DEADLY ROUTINE — inimigo básico: o SORRIDENTE.
// Criatura de tinta, magra, cabeça enorme e sorriso que nunca some (nem quando apanha).
// Corre até o jogador e golpeia com os braços compridos. Ao morrer a cabeça estoura em tinta,
// que espirra e mancha o chão para sempre; o corpo fica no chão dando espasmos de vez em quando.
'use strict';

const EN_BASE = '../inimigos/sorridente/';
const EN_HP = 4;
const EN_SPEED = 150;             // px/s correndo
const EN_RUN_FPS = 20;
const EN_IDLE_FPS = 10;
const EN_ATK_FPS = 18;            // 12 quadros ≈ 0,67 s
const EN_ATK_HIT = 6;             // quadro em que os braços acertam
const EN_ATK_RANGE = 92;          // distância para começar o golpe
const EN_ATK_REACH = 118;         // alcance do golpe
const EN_DEATH_FPS = 20;
const EN_TWITCH_FPS = 16;
const PLAYER_HP = 6;

const enemies = [], inkDrops = [];
let waveT = 0, wave = 0;
const E = {};
const enAnim = p => (d, i) => EN_BASE + p + '/' + d + '/' + i + '.png';

async function loadEnemies() {
  [E.idle, E.run, E.atk, E.death, E.twitch] = await Promise.all([
    loadSet('enIdle', enAnim('parado'), 16),
    loadSet('enRun', enAnim('correr'), 16),
    loadSet('enAtk', enAnim('ataque'), 12),
    loadSet('enDeath', enAnim('morte'), 16),
    loadSet('enTwitch', enAnim('espasmo'), 16),
  ]);
  E.ok = !!(E.idle && E.run && E.atk && E.death);
  // todas as animações nasceram da mesma tela da pose base: usa a âncora dos pés do "parado" em todas,
  // assim ele não pula de lugar ao trocar de estado (a tinta da morte espirra até a borda e enganaria a medida)
  if (E.ok) for (const s of [E.run, E.atk, E.death, E.twitch]) if (s) for (const d of DIRS) { s[d].ax = E.idle[d].ax; s[d].ay = E.idle[d].ay; }
  E.twitch = E.twitch || null;
  player.hp = PLAYER_HP; player.hurtT = 0;
}

function spawnWave() {
  wave++;
  const n = Math.min(2 + wave, 6);
  for (let i = 0; i < n; i++) {
    // nasce longe do jogador, pelas bordas da sala
    let x, y, tries = 0;
    do { x = ROOM.x + 60 + Math.random() * (ROOM.w - 120); y = ROOM.y + 40 + Math.random() * (ROOM.h - 80); tries++; }
    while (Math.hypot(x - player.x, y - player.y) < 360 && tries < 40);
    enemies.push({ x, y, vx: 0, vy: 0, dir: dirIndex(player.x - x, player.y - y), state: 'spawn', t: Math.random() * 4, hp: EN_HP,
      hitT: 0, atkCd: 0.4 + Math.random() * 0.4, hitDone: false, twitchWait: 1 + Math.random() * 2, spawnT: 0, kx: 0, ky: 0 });
    for (let k = 0; k < 8; k++) inkDrops.push(newDrop(x, y - 10, Math.random() * 6.28, 60 + Math.random() * 90, 60 + Math.random() * 80, 5));
  }
}

function newDrop(x, y, a, sp, vz, r) {
  return { x, y, z: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz, r, t: 0 };
}

// mancha de tinta pintada direto no chão (fica até o fim da sala)
function inkSplat(x, y, r) {
  const f = floorCanvas.getContext('2d');
  f.save(); f.translate(x, y); f.scale(1, 0.55);
  f.fillStyle = '#0b0807';
  f.beginPath(); f.arc(0, 0, r, 0, 7); f.fill();
  const n = 4 + Math.floor(Math.random() * 5);
  for (let i = 0; i < n; i++) {            // respingos em volta
    const a = Math.random() * 6.28, d = r * (0.8 + Math.random() * 0.9), rr = r * (0.15 + Math.random() * 0.35);
    f.beginPath(); f.arc(Math.cos(a) * d, Math.sin(a) * d, rr, 0, 7); f.fill();
    f.beginPath(); f.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); f.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    f.lineWidth = rr; f.strokeStyle = '#0b0807'; f.stroke();
  }
  f.fillStyle = 'rgba(255,240,210,0.18)';  // brilho molhado
  f.beginPath(); f.ellipse(-r * 0.3, -r * 0.35, r * 0.35, r * 0.15, -0.4, 0, 7); f.fill();
  f.restore();
}

function hurtPlayer(from, dmg) {
  if (player.invuln || player.hurtT > 0 || player.hp <= 0) return;
  player.hp -= dmg; player.hurtT = 1.0; shake = 10;
  const a = Math.atan2(player.y - from.y, player.x - from.x);
  player.vx += Math.cos(a) * 520; player.vy += Math.sin(a) * 520;
  popups.push({ x: player.x, y: player.y - 150, t: 0, text: 'ai!' });
  for (let k = 0; k < 6; k++) inkDrops.push(newDrop(player.x, player.y - 60, a + (Math.random() - .5) * 1.4, 120 + Math.random() * 120, 100 + Math.random() * 100, 4));
  if (player.hp <= 0) {
    popups.push({ x: player.x, y: player.y - 180, t: 0, text: 'APAGOU A VELA…', big: true });
    setTimeout(() => {              // volta para a sala com vida cheia
      player.hp = PLAYER_HP; player.x = W / 2; player.y = ROOM.y + ROOM.h - 90; player.hurtT = 1.5;
      for (const e of enemies) if (e.state !== 'dead' && e.state !== 'dying') e.dead = true;   // os vivos somem
      remove(enemies);
      waveT = 2;
    }, 1200);
  }
}

function killEnemy(e, a) {
  e.state = 'dying'; e.t = 0; e.frame = 0;
  // a cabeça estoura: jato de tinta para todo lado, mais forte na direção do tiro
  const hx = e.x, hy = e.y - 95;
  for (let k = 0; k < 46; k++) {
    const ang = Math.random() < 0.45 ? a + (Math.random() - .5) * 1.6 : Math.random() * 6.28;
    const d = newDrop(hx, e.y, ang, 120 + Math.random() * 380, 160 + Math.random() * 260, 3 + Math.random() * 9);
    d.z = 95; inkDrops.push(d);
  }
  inkSplat(e.x + Math.cos(a) * 20, e.y + Math.sin(a) * 10, 34);
  shake = 9;
  popups.push({ x: hx, y: hy - 30, t: 0, text: 'SPLASH!', big: true });
}

function enemyHitbox(e) { return { x: e.x, y: e.y - 62, r: 34 }; }

function updateEnemies(dt) {
  if (!E.ok) return;
  player.hurtT = Math.max(0, (player.hurtT || 0) - dt);
  // primeira leva quando pega o revólver; a próxima, 3 s depois de limpar a sala
  const alive = enemies.filter(e => e.state !== 'dead' && e.state !== 'dying').length;
  if (player.hasGun && alive === 0) { waveT -= dt; if (waveT <= 0 && player.hp > 0) { spawnWave(); waveT = 3; } }

  for (const e of enemies) {
    e.t += dt; e.hitT = Math.max(0, e.hitT - dt);
    e.x += e.kx * dt; e.y += e.ky * dt; e.kx *= Math.exp(-dt * 10); e.ky *= Math.exp(-dt * 10);
    const dx = player.x - e.x, dy = player.y - e.y, dist = Math.hypot(dx, dy);
    if (e.state === 'spawn') { e.spawnT += dt; if (e.spawnT > 0.7) { e.state = 'chase'; } }
    else if (e.state === 'chase') {
      e.dir = stickyDir(e.dir, dx, dy);
      e.atkCd = Math.max(0, e.atkCd - dt);
      if (dist < EN_ATK_RANGE && e.atkCd <= 0 && player.hp > 0) { e.state = 'attack'; e.t = 0; e.hitDone = false; }
      else if (dist > 60) { e.x += dx / dist * EN_SPEED * dt; e.y += dy / dist * EN_SPEED * dt; }
    } else if (e.state === 'attack') {
      const f = Math.floor(e.t * EN_ATK_FPS);
      if (!e.hitDone && f >= EN_ATK_HIT) {
        e.hitDone = true;
        const a = e.dir * Math.PI / 8, fx = Math.sin(a), fy = Math.cos(a);   // para onde ele está virado
        if (dist < EN_ATK_REACH && (dx * fx + dy * fy) / (dist || 1) > 0.2) hurtPlayer(e, 1);
        dust(e.x + fx * 60, e.y + fy * 30, 3);
      }
      if (f >= 12) { e.state = 'chase'; e.atkCd = 0.55; }
    } else if (e.state === 'dying') {
      if (Math.floor(e.t * EN_DEATH_FPS) >= 16) { e.state = 'dead'; e.t = 0; e.twitching = false; }
    } else if (e.state === 'dead') {
      // espasmos de vez em quando; às vezes ainda escorre tinta do pescoço
      if (!e.twitching) { e.twitchWait -= dt; if (e.twitchWait <= 0) { e.twitching = true; e.t = 0; } }
      else if (Math.floor(e.t * EN_TWITCH_FPS) >= 16) { e.twitching = false; e.twitchWait = 1.2 + Math.random() * 3.5;
        if (Math.random() < 0.6) inkDrops.push(newDrop(e.x, e.y - 8, Math.random() * 6.28, 30 + Math.random() * 50, 40, 3 + Math.random() * 3)); }
    }
    if (e.state !== 'dead' && e.state !== 'dying') {
      e.x = Math.max(ROOM.x + 30, Math.min(ROOM.x + ROOM.w - 30, e.x));
      e.y = Math.max(ROOM.y + 30, Math.min(ROOM.y + ROOM.h - 6, e.y));
    }
  }
  // não se amontoam
  for (let i = 0; i < enemies.length; i++) for (let j = i + 1; j < enemies.length; j++) {
    const a = enemies[i], b = enemies[j];
    if (a.state === 'dead' || b.state === 'dead' || a.state === 'dying' || b.state === 'dying') continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    if (d < 56) { const p = (56 - d) / 2; a.x -= dx / d * p; a.y -= dy / d * p; b.x += dx / d * p; b.y += dy / d * p; }
  }
  // balas
  for (const b of bullets) {
    if (b.dead) continue;
    for (const e of enemies) {
      if (e.state === 'dead' || e.state === 'dying' || e.state === 'spawn') continue;
      const h = enemyHitbox(e);
      if (Math.hypot(b.x - h.x, b.y - h.y) < h.r + 7) {
        b.dead = true; e.hp--; e.hitT = 0.12;
        const a = Math.atan2(b.vy, b.vx); e.kx += Math.cos(a) * 260; e.ky += Math.sin(a) * 160;
        for (let k = 0; k < 7; k++) inkDrops.push(newDrop(b.x, e.y, a + (Math.random() - .5) * 1.2, 80 + Math.random() * 160, 60 + Math.random() * 120, 2 + Math.random() * 4));
        for (const d of inkDrops.slice(-7)) d.z = e.y - b.y;
        if (e.hp <= 0) killEnemy(e, a);
        break;
      }
    }
  }
  // gotas de tinta voando: quando tocam o chão viram mancha
  for (const d of inkDrops) {
    d.t += dt; d.vz -= 900 * dt; d.z += d.vz * dt; d.x += d.vx * dt; d.y += d.vy * dt;
    if (d.z <= 0) { d.dead = true; if (d.x > ROOM.x - 20 && d.x < ROOM.x + ROOM.w + 20 && d.y > ROOM.y - 30 && d.y < ROOM.y + ROOM.h + 10) inkSplat(d.x, d.y, d.r * (1.2 + Math.random())); }
  }
  remove(inkDrops);
}

function enemyFrame(e) {
  let set, i;
  if (e.state === 'dying') { set = E.death; i = Math.min(15, Math.floor(e.t * EN_DEATH_FPS)); }
  else if (e.state === 'dead') { if (e.twitching && E.twitch) { set = E.twitch; i = Math.floor(e.t * EN_TWITCH_FPS) % 16; } else { set = E.death; i = 15; } }
  else if (e.state === 'attack') { set = E.atk; i = Math.min(11, Math.floor(e.t * EN_ATK_FPS)); }
  else if (e.state === 'chase') { set = E.run; i = Math.floor(e.t * EN_RUN_FPS) % 16; }
  else { set = E.idle; i = Math.floor(e.t * EN_IDLE_FPS) % 16; }
  const d = set[DIRS[e.dir]];
  return { d, im: d.frames[i] };
}

// cópia branca do quadro para o "pisca" de dano (o sorriso continua lá)
const flashCanvas = document.createElement('canvas'); const flashG = flashCanvas.getContext('2d');
function drawEnemy(e) {
  const { d, im } = enemyFrame(e);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.ellipse(e.x, e.y, e.state === 'dead' ? 46 : 30, 9, 0, 0, Math.PI * 2); g.fill();
  const x = Math.round(e.x - d.ax), y = Math.round(e.y - d.ay);
  if (e.state === 'spawn') {           // sobe de uma poça de tinta
    const k = Math.min(1, e.spawnT / 0.7);
    g.save(); g.beginPath(); g.rect(x - 20, y - 40, im.width + 40, d.ay + 40); g.clip();   // corta na linha do chão
    g.globalAlpha = k; g.drawImage(im, x, y + (1 - k) * 90); g.restore();
    g.fillStyle = '#0b0807'; g.beginPath(); g.ellipse(e.x, e.y, 40 * (1.2 - k * 0.4), 12, 0, 0, 7); g.fill();
    return;
  }
  g.drawImage(im, x, y);
  if (e.hitT > 0) {
    flashCanvas.width = im.width; flashCanvas.height = im.height;
    flashG.drawImage(im, 0, 0); flashG.globalCompositeOperation = 'source-atop';
    flashG.fillStyle = 'rgba(255,250,235,0.85)'; flashG.fillRect(0, 0, im.width, im.height); flashG.globalCompositeOperation = 'source-over';
    g.drawImage(flashCanvas, x, y);
  }
  if (debug) { const h = enemyHitbox(e); g.strokeStyle = '#f0f'; g.beginPath(); g.arc(h.x, h.y, h.r, 0, 7); g.stroke(); }
}

function enemyDrawItems() { return E.ok ? enemies.map(e => ({ y: e.state === 'dead' ? e.y - 40 : e.y, f: () => drawEnemy(e) })) : []; }

function drawInkDrops() {
  for (const d of inkDrops) {
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(d.x, d.y, d.r, d.r * 0.4, 0, 0, 7); g.fill();
    const sx = d.x, sy = d.y - d.z;
    g.fillStyle = '#0b0807'; g.beginPath(); g.ellipse(sx, sy, d.r, d.r * 1.25, Math.atan2(d.vz, d.vx), 0, 7); g.fill();
    g.fillStyle = 'rgba(255,240,210,0.5)'; g.beginPath(); g.arc(sx - d.r * 0.3, sy - d.r * 0.4, d.r * 0.25, 0, 7); g.fill();
  }
}

function drawEnemyHud() {
  if (player.hp == null) return;
  for (let i = 0; i < PLAYER_HP; i++) {          // velinhas de vida
    const x = 40 + i * 34, y = H - 60, on = i < player.hp;
    g.fillStyle = on ? '#efe3c4' : '#3a2f28'; g.strokeStyle = '#0d0907'; g.lineWidth = 3;
    g.beginPath(); g.rect(x - 8, y - 10, 16, 28); g.fill(); g.stroke();
    if (on) { g.fillStyle = '#ffb347'; g.beginPath(); g.ellipse(x, y - 18, 5, 9, 0, 0, 7); g.fill(); g.stroke(); }
  }
}
