// DEADLY ROUTINE — inimigo: THE GRINNER.
// Alto, magro, terno de cauda e um sorriso que nunca sai do rosto.
// Anda devagar até o jogador; de vez em quando saca uma pistola, dispara e cai na gargalhada.
// Se o jogador chegar perto demais, golpeia com os braços compridos.
// Duas mortes: (A) a cabeça estoura em tinta e o corpo cai e tem espasmos;
//              (B) um braço é arrancado e sai voando pela sala, o corpo cai vazando tinta.
// Tecla 0: faz um Grinner aparecer.
'use strict';

const GR_BASE = '../inimigos/grinner/';
const GR_HP = 6;
const GR_SPEED = 62;               // anda devagar
const GR_WALK_FPS = 12;
const GR_IDLE_FPS = 10;
const GR_SHOOT_FPS = 16;           // 16 quadros: saca, mira, atira, guarda
const GR_SHOOT_FIRE = 8;           // quadro do disparo
const GR_LAUGH_FPS = 14;
const GR_MELEE_FPS = 18;           // 12 quadros
const GR_MELEE_HIT = 4;
const GR_MELEE_RANGE = 96;
const GR_MELEE_REACH = 128;
const GR_DEATH_FPS = 16;
const GR_TWITCH_FPS = 16;
const GR_BULLET_SPEED = 430;
const PLAYER_HP = 6;
const GR_SCALE = 1.35;            // ele é alto: desenhado maior que o coveiro

const grinners = [], inkDrops = [], enemyBullets = [], flyingArms = [];
const G = {};
const grAnim = p => (d, i) => GR_BASE + p + '/' + d + '/' + i + '.png';

async function loadEnemies() {
  const sets = [['idle', 'grIdle', 'parado', 16], ['walk', 'grWalk', 'andar', 16], ['shoot', 'grShoot', 'tiro', 16],
    ['laugh', 'grLaugh', 'risada', 16], ['melee', 'grMelee', 'golpe', 12], ['deathA', 'grDeathA', 'morte-cabeca', 16],
    ['twitchA', 'grTwitchA', 'espasmo-cabeca', 16], ['deathB', 'grDeathB', 'morte-braco', 16], ['twitchB', 'grTwitchB', 'espasmo-braco', 16]];
  const res = await Promise.all(sets.map(([, key, dir, n]) => loadSet(key, grAnim(dir), n)));
  sets.forEach(([name], i) => G[name] = res[i]);
  G.ok = !!(G.idle && G.walk && G.shoot && G.laugh && G.melee && G.deathA && G.deathB);
  // todas as animações nasceram da mesma tela da pose base: âncora dos pés do "parado" em todas
  // (a tinta da morte espirra até a borda e enganaria a medida; assim ele não pula de lugar)
  if (G.ok) for (const s of Object.values(G)) if (s && s !== true && s !== G.idle) for (const d of DIRS) { s[d].ax = G.idle[d].ax; s[d].ay = G.idle[d].ay; }
  player.hp = PLAYER_HP; player.hurtT = 0;
}

addEventListener('keydown', e => { if ((e.code === 'Digit0' || e.code === 'Numpad0') && !e.repeat) spawnGrinner(); });

// ---------- sons (matheus/sons/grinner) ----------
// <audio> comum: funciona até abrindo o index.html direto pelo JOGAR.bat (sem servidor).
// len = onde o som de fato termina (os arquivos têm silêncio no fim): a risada dura o mesmo que o som.
const GR_SONS = {
  tiro:   [['tiro1', 1.32], ['tiro2', 1.69]],
  risada: [['risada1', 2.45], ['risada2', 1.88]],
  morte:  [['morte1', 1.83], ['morte2', 2.19]],          // morte com a cabeça estourando
  fala:   [['fala1', 0.73], ['fala2', 1.69]],            // falas: só quando o braço é arrancado
  dano:   [['dano1', 0.5], ['dano2', 0.5], ['dano3', 0.5]],   // "a!" quando leva tiro e não morre
};
const grSom = {}, grUltimo = {};
for (const [k, lista] of Object.entries(GR_SONS))
  grSom[k] = lista.map(([n, len]) => { const a = new Audio('../sons/grinner/' + n + '.mp3'); a.preload = 'auto'; return { a, len }; });
// toca uma variação (nunca a mesma duas vezes seguidas); mais baixo quanto mais longe do jogador. Devolve a duração.
function grPlay(kind, e, vol = 0.9) {
  const lista = grSom[kind]; if (!lista || !lista.length) return 0;
  let i = Math.floor(Math.random() * lista.length);
  if (lista.length > 1 && i === grUltimo[kind]) i = (i + 1) % lista.length;
  grUltimo[kind] = i;
  const s = lista[i], a = s.a.cloneNode();
  const dist = e ? Math.hypot(e.x - player.x, e.y - player.y) : 0;
  a.volume = Math.max(0.25, Math.min(1, vol * (1.15 - dist / 1100)));
  a.play().catch(() => {});
  return s.len;
}

function spawnGrinner() {
  if (!G.ok) { popups.push({ x: player.x, y: player.y - 170, t: 0, text: 'sprites do Grinner não carregaram' }); return; }
  let x, y, tries = 0;
  if (window.lugarLivre) ({ x, y } = lugarLivre(320));   // salas.js: chão livre, alcançável e longe do jogador
  else do { x = ROOM.x + 70 + Math.random() * (ROOM.w - 140); y = ROOM.y + 50 + Math.random() * (ROOM.h - 90); tries++; }
  while (Math.hypot(x - player.x, y - player.y) < 340 && tries < 40);
  grinners.push({ x, y, dir: dirIndex(player.x - x, player.y - y), state: 'spawn', t: 0, hp: GR_HP, hitT: 0, kx: 0, ky: 0,
    shootCd: 1.5 + Math.random() * 1.5, meleeCd: 0.5, fired: false, hitDone: false, twitching: false, twitchWait: 1, leakT: 0 });
  for (let k = 0; k < 10; k++) inkDrops.push(newDrop(x, y - 10, Math.random() * 6.28, 60 + Math.random() * 90, 60 + Math.random() * 80, 5));
  popups.push({ x, y: y - 210, t: 0, text: 'hee hee…' });
}

function newDrop(x, y, a, sp, vz, r) { return { x, y, z: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz, r, t: 0 }; }

// mancha de tinta pintada no chão (fica até o fim da sala)
function inkSplat(x, y, r, splatter = true) {
  const f = floorCanvas.getContext('2d');
  f.save(); f.translate(x, y); f.scale(1, 0.55);
  f.fillStyle = '#0b0807';
  f.beginPath(); f.arc(0, 0, r, 0, 7); f.fill();
  const n = splatter ? 4 + Math.floor(Math.random() * 5) : 0;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, d = r * (0.8 + Math.random() * 0.9), rr = r * (0.15 + Math.random() * 0.35);
    f.beginPath(); f.arc(Math.cos(a) * d, Math.sin(a) * d, rr, 0, 7); f.fill();
    f.beginPath(); f.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); f.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    f.lineWidth = rr; f.strokeStyle = '#0b0807'; f.stroke();
  }
  f.fillStyle = 'rgba(255,240,210,0.16)';
  f.beginPath(); f.ellipse(-r * 0.3, -r * 0.35, r * 0.35, r * 0.15, -0.4, 0, 7); f.fill();
  f.restore();
}

function hurtPlayer(from, dmg) {
  if (player.invuln || player.hurtT > 0 || player.hp <= 0) return false;
  player.hp -= dmg; player.hurtT = 1.0; shake = 10;
  const a = Math.atan2(player.y - from.y, player.x - from.x);
  player.vx += Math.cos(a) * 520; player.vy += Math.sin(a) * 520;
  popups.push({ x: player.x, y: player.y - 150, t: 0, text: 'ai!' });
  for (let k = 0; k < 6; k++) inkDrops.push(newDrop(player.x, player.y - 60, a + (Math.random() - .5) * 1.4, 120 + Math.random() * 120, 100 + Math.random() * 100, 4));
  if (player.hp <= 0) {
    popups.push({ x: player.x, y: player.y - 180, t: 0, text: 'APAGOU A VELA…', big: true });
    setTimeout(() => {          // volta com vida cheia; os Grinners vivos somem
      const p0 = window.pontoInicial ? pontoInicial() : { x: W / 2, y: ROOM.y + ROOM.h - 90 };
      player.hp = PLAYER_HP; player.x = p0.x; player.y = p0.y; player.hurtT = 1.5;
      if (window.aoReviver) aoReviver();          // salas.js: quem estava vivo volta para a fila
      else { for (const e of grinners) if (!isDown(e)) e.dead = true; remove(grinners); enemyBullets.length = 0; }
    }, 1200);
  }
  return true;
}

const isDown = e => e.state === 'dying' || e.state === 'dead';
const faceVec = e => { const a = e.dir * Math.PI / 8; return { x: Math.sin(a), y: Math.cos(a) }; };

// ---------- mortes ----------
function killGrinner(e, a, headshot) {
  e.state = 'dying'; e.t = 0; e.twitching = false;
  e.kind = headshot || Math.random() < 0.5 ? 'A' : 'B';
  shake = 10;
  if (e.kind === 'A') {
    // A: a cabeça estoura — jato de tinta para todo lado, mais forte na direção do tiro
    for (let k = 0; k < 60; k++) {
      const ang = Math.random() < 0.4 ? a + (Math.random() - .5) * 1.6 : Math.random() * 6.28;
      const d = newDrop(e.x, e.y, ang, 120 + Math.random() * 420, 180 + Math.random() * 280, 3 + Math.random() * 10);
      d.z = 150; inkDrops.push(d);
    }
    inkSplat(e.x + Math.cos(a) * 24, e.y + Math.sin(a) * 12, 40);
    popups.push({ x: e.x, y: e.y - 220, t: 0, text: 'SPLASH!', big: true });
    grPlay('morte', e, 1);
  } else {
    // B: o braço sai voando no quadro em que o sprite o arranca (ver launchArm)
    e.killA = a; e.armOut = false; e.leakX = 0; e.leakR = 10;
  }
}

function launchArm(e) {
  const a = e.killA;
  // um braço é arrancado e sai voando pela sala, deixando rastro de tinta
  const f = faceVec(e), side = Math.random() < 0.5 ? -1 : 1;
  const sx = e.x + f.y * side * 26, sy = e.y - 115;                 // ombro
  const fa = a + side * 0.5 + (Math.random() - .5) * 0.6;
  flyingArms.push({ x: sx, y: e.y + 4, z: 115, vx: Math.cos(fa) * (330 + Math.random() * 180), vy: Math.sin(fa) * (230 + Math.random() * 120),
    vz: 260 + Math.random() * 160, rot: Math.random() * 6.28, vr: (Math.random() < .5 ? -1 : 1) * (10 + Math.random() * 8),
    flip: side, landed: false, t: 0, twitchWait: 1.5 + Math.random() * 2, twitchT: 0, bend: 0 });
  for (let k = 0; k < 24; k++) { const d = newDrop(sx, e.y, fa + (Math.random() - .5) * 1.2, 80 + Math.random() * 260, 120 + Math.random() * 200, 3 + Math.random() * 6); d.z = 115; inkDrops.push(d); }
  e.leakX = sx - e.x; e.leakR = 10;
  popups.push({ x: e.x, y: e.y - 220, t: 0, text: 'RIIP!', big: true });
  grPlay('fala', e, 1);
}

// ---------- atualização ----------
function updateEnemies(dt) {
  if (!G.ok) return;
  player.hurtT = Math.max(0, (player.hurtT || 0) - dt);
  // pegou o revólver: o Grinner aparece (uma vez, logo depois de pegar)
  if (pickup.taken && !G.pickupSpawned) { G.pickupSpawned = true; setTimeout(() => window.inimigosIniciais ? inimigosIniciais() : spawnGrinner(), 600); }

  for (const e of grinners) {
    e.t += dt; e.hitT = Math.max(0, e.hitT - dt);
    e.x += e.kx * dt; e.y += e.ky * dt; e.kx *= Math.exp(-dt * 10); e.ky *= Math.exp(-dt * 10);
    const dx = player.x - e.x, dy = player.y - e.y, dist = Math.hypot(dx, dy) || 1;
    const alive = player.hp > 0;
    if (e.state === 'spawn') { if (e.t > 0.8) { e.state = e.dorme ? 'idle' : 'walk'; e.t = 0; } }
    else if (e.state === 'idle') {             // dormindo na câmara até ver o jogador (salas.js: acorda)
      if (!window.acorda || acorda(e)) { e.state = 'walk'; e.t = 0; e.dorme = false; e.shootCd = Math.max(e.shootCd, 0.9); popups.push({ x: e.x, y: e.y - 210, t: 0, text: 'hee hee!' }); }
    }
    else if (e.state === 'walk') {
      e.dir = stickyDir(e.dir, dx, dy);
      e.shootCd -= dt; e.meleeCd = Math.max(0, e.meleeCd - dt);
      if (alive && dist < GR_MELEE_RANGE && e.meleeCd <= 0) { e.state = 'melee'; e.t = 0; e.hitDone = false; }
      else if (alive && e.shootCd <= 0 && dist > 170 && dist < 760 && (!window.linhaLivre || linhaLivre(e.x, e.y, player.x, player.y, 6))) { e.state = 'shoot'; e.t = 0; e.fired = false; e.dir = dirIndex(dx, dy); }
      else if (dist > 70) { const v = window.rumo ? rumo(e) : { x: dx / dist, y: dy / dist }; e.x += v.x * GR_SPEED * dt; e.y += v.y * GR_SPEED * dt; }
    } else if (e.state === 'shoot') {
      const f = Math.floor(e.t * GR_SHOOT_FPS);
      if (f < GR_SHOOT_FIRE - 2) e.dir = stickyDir(e.dir, dx, dy);   // ainda acompanha enquanto saca
      if (!e.fired && f >= GR_SHOOT_FIRE) { e.fired = true; grinnerFire(e); }
      if (f >= 16) { e.state = 'laugh'; e.t = 0; e.laughLen = Math.max(16 / GR_LAUGH_FPS, grPlay('risada', e)); popups.push({ x: e.x, y: e.y - 220, t: 0, text: 'HA HA HA!', big: true }); }
    } else if (e.state === 'laugh') {
      if (e.t >= (e.laughLen || 16 / GR_LAUGH_FPS)) { e.state = 'walk'; e.t = 0; e.shootCd = 2.8 + Math.random() * 2.5; }
    } else if (e.state === 'melee') {
      const f = Math.floor(e.t * GR_MELEE_FPS);
      if (!e.hitDone && f >= GR_MELEE_HIT) {
        e.hitDone = true;
        const fv = faceVec(e);
        if (dist < GR_MELEE_REACH && (dx * fv.x + dy * fv.y) / dist > 0.2) hurtPlayer(e, 1);
        dust(e.x + fv.x * 60, e.y + fv.y * 30, 3);
      }
      if (f >= 12) { e.state = 'walk'; e.t = 0; e.meleeCd = 0.8; }
    } else if (e.state === 'dying') {
      if (e.kind === 'B' && !e.armOut && Math.floor(e.t * GR_DEATH_FPS) >= 2) { e.armOut = true; launchArm(e); }
      if (Math.floor(e.t * GR_DEATH_FPS) >= 16) { e.state = 'dead'; e.t = 0; e.twitchWait = 0.4; }
    } else if (e.state === 'dead') {
      // A: vários espasmos; B: espasmos leves e mais espaçados
      const tw = e.kind === 'A' ? G.twitchA : G.twitchB;
      if (!e.twitching) { e.twitchWait -= dt; if (e.twitchWait <= 0 && tw) { e.twitching = true; e.t = 0; } }
      else if (Math.floor(e.t * GR_TWITCH_FPS) >= 16) {
        e.twitching = false;
        e.twitchWait = e.kind === 'A' ? 0.3 + Math.random() * 1.6 : 1.8 + Math.random() * 3;
        if (e.kind === 'A' && Math.random() < 0.7) inkDrops.push(newDrop(e.x, e.y - 8, Math.random() * 6.28, 30 + Math.random() * 60, 50, 3 + Math.random() * 3));
      }
    }
    // B: o corpo vaza tinta pelo ombro, a poça cresce devagar
    if (e.kind === 'B' && isDown(e) && e.leakR < 46) {
      e.leakT += dt;
      if (e.leakT > 0.18) { e.leakT = 0; e.leakR += 1.2; inkSplat(e.x + e.leakX * 1.4 + (Math.random() - .5) * 10, e.y + 4 + (Math.random() - .5) * 6, e.leakR * (0.6 + Math.random() * 0.4), false); }
    }
    if (!isDown(e)) {
      e.x = Math.max(ROOM.x + 30, Math.min(ROOM.x + ROOM.w - 30, e.x));
      e.y = Math.max(ROOM.y + 30, Math.min(ROOM.y + ROOM.h - 6, e.y));
      if (window.empurrar) empurrar(e, 14, 8);
    }
  }
  // não se amontoam
  for (let i = 0; i < grinners.length; i++) for (let j = i + 1; j < grinners.length; j++) {
    const a = grinners[i], b = grinners[j]; if (isDown(a) || isDown(b)) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    if (d < 60) { const p = (60 - d) / 2; a.x -= dx / d * p; a.y -= dy / d * p; b.x += dx / d * p; b.y += dy / d * p; if (window.empurrar) { empurrar(a, 14, 8); empurrar(b, 14, 8); } }
  }
  // balas do jogador no Grinner
  for (const b of bullets) {
    if (b.dead) continue;
    for (const e of grinners) {
      if (isDown(e) || e.state === 'spawn') continue;
      if (Math.abs(b.x - e.x) < 36 && b.y > e.y - 170 && b.y < e.y - 10) {
        b.dead = true; e.hp--; e.hitT = 0.12; e.dorme = false; if (e.state === 'idle') { e.state = 'walk'; e.t = 0; }
        const a = Math.atan2(b.vy, b.vx); e.kx += Math.cos(a) * 140; e.ky += Math.sin(a) * 90;
        for (let k = 0; k < 6; k++) { const d = newDrop(b.x, e.y, a + (Math.random() - .5) * 1.2, 80 + Math.random() * 160, 60 + Math.random() * 120, 2 + Math.random() * 4); d.z = e.y - b.y; inkDrops.push(d); }
        if (e.hp <= 0) killGrinner(e, a, b.y < e.y - 105);
        else grPlay('dano', e, 1);
        break;
      }
    }
  }
  // balas do Grinner: a rolada atravessa
  for (const b of enemyBullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt;
    b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > 7) b.trail.shift();
    if (Math.hypot(b.x - player.x, b.y - (player.y - 60)) < 26 && !player.invuln && player.hurtT <= 0 && player.hp > 0) { b.dead = true; hurtPlayer(b, 1); }
    if ((window.balaBateu ? balaBateu(b, dt) : (b.x < 40 || b.x > W - 40 || b.y < 70 || b.y > H - 30)) || b.t > 4) {
      b.dead = true; if (b.radio || b.acido) { for (let k = 0; k < 3; k++) puffs.push({ x: b.x, y: b.y, vx: (Math.random() - .5) * 120, vy: -Math.random() * 80, t: 0, life: 0.25, star: !b.acido, dust: !!b.acido }); continue; }
      inkSplat(Math.max(ROOM.x, Math.min(ROOM.x + ROOM.w, b.x)), Math.max(ROOM.y, Math.min(ROOM.y + ROOM.h, b.y)), 7);
    }
  }
  remove(enemyBullets);
  // braços voando: giram, quicam, escorregam e ficam no chão (dando um tremelique de vez em quando)
  for (const m of flyingArms) {
    m.t += dt;
    if (!m.landed) {
      m.vz -= 900 * dt; m.z += m.vz * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.rot += m.vr * dt;
      if (m.x < ROOM.x + 20 || m.x > ROOM.x + ROOM.w - 20) { m.vx = -m.vx * 0.5; m.x = Math.max(ROOM.x + 20, Math.min(ROOM.x + ROOM.w - 20, m.x)); }
      if (m.y < ROOM.y + 10 || m.y > ROOM.y + ROOM.h - 4) { m.vy = -m.vy * 0.5; m.y = Math.max(ROOM.y + 10, Math.min(ROOM.y + ROOM.h - 4, m.y)); }
      if (Math.random() < 0.5) inkDrops.push(newDrop(m.x, m.y, Math.random() * 6.28, 20, 0, 2 + Math.random() * 3)), inkDrops[inkDrops.length - 1].z = m.z;
      if (m.z <= 0) {
        m.z = 0; inkSplat(m.x, m.y, 14);
        if (Math.abs(m.vz) > 140) { m.vz = -m.vz * 0.35; m.vx *= 0.5; m.vy *= 0.5; m.vr *= 0.5; }
        else { m.landed = true; m.vx *= 0.6; m.vy *= 0.6; }
      }
    } else {
      m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= Math.exp(-dt * 5); m.vy *= Math.exp(-dt * 5); m.vr *= Math.exp(-dt * 6); m.rot += m.vr * dt;
      m.twitchWait -= dt;
      if (m.twitchWait <= 0) { m.twitchT = 0.35; m.twitchWait = 2 + Math.random() * 4; }
      m.twitchT = Math.max(0, m.twitchT - dt);
      m.bend = m.twitchT > 0 ? Math.sin(m.twitchT * 40) * 0.35 : 0;
    }
  }
  // gotas de tinta voando: quando tocam o chão viram mancha
  for (const d of inkDrops) {
    d.t += dt; d.vz -= 900 * dt; d.z += d.vz * dt; d.x += d.vx * dt; d.y += d.vy * dt;
    if (d.z <= 0) { d.dead = true; if (d.x > ROOM.x - 20 && d.x < ROOM.x + ROOM.w + 20 && d.y > ROOM.y - 30 && d.y < ROOM.y + ROOM.h + 10) inkSplat(d.x, d.y, d.r * (1.2 + Math.random())); }
  }
  remove(inkDrops);
}

function grinnerFire(e) {
  grPlay('tiro', e);
  const fv = faceVec(e);
  const mx = e.x + fv.x * 64, my = e.y - 100 + fv.y * 22;          // mão com a pistola
  const a = Math.atan2(player.y - 60 - my, player.x - mx) + (Math.random() - .5) * 0.08;
  // h: altura do voo; desce da mão (≈100) até o peito do jogador (60) ao longo do caminho
  const h0 = e.y - my, alvo = Math.hypot(player.x - mx, player.y - 60 - my) || 1;
  enemyBullets.push({ x: mx, y: my, vx: Math.cos(a) * GR_BULLET_SPEED, vy: Math.sin(a) * GR_BULLET_SPEED, t: 0, trail: [], h: h0, dh: (60 - h0) / alvo });
  flashes.push({ x: mx, y: my, a, t: 0, life: 0.12, seed: Math.random() * 6.28 });
  for (let i = 0; i < 4; i++) puffs.push({ x: mx, y: my, vx: Math.cos(a + (Math.random() - .5)) * 120, vy: Math.sin(a + (Math.random() - .5)) * 120, t: 0, life: 0.25 });
  shake = Math.max(shake, 3);
}

// ---------- desenho ----------
function grinnerFrame(e) {
  const n16 = (fps) => Math.min(15, Math.floor(e.t * fps));
  let set, i;
  switch (e.state) {
    case 'dying': set = e.kind === 'A' ? G.deathA : G.deathB; i = n16(GR_DEATH_FPS); break;
    case 'dead': {
      const tw = e.kind === 'A' ? G.twitchA : G.twitchB;
      if (e.twitching && tw) { set = tw; i = Math.floor(e.t * GR_TWITCH_FPS) % 16; } else { set = e.kind === 'A' ? G.deathA : G.deathB; i = 15; }
      break;
    }
    case 'shoot': set = G.shoot; i = n16(GR_SHOOT_FPS); break;
    case 'laugh': set = G.laugh; i = Math.floor(e.t * GR_LAUGH_FPS) % 16; break;
    case 'melee': set = G.melee; i = Math.min(11, Math.floor(e.t * GR_MELEE_FPS)); break;
    case 'walk': set = G.walk; i = Math.floor(e.t * GR_WALK_FPS) % 16; break;
    default: set = G.idle; i = Math.floor(e.t * GR_IDLE_FPS) % 16;
  }
  const d = set[DIRS[e.dir]];
  return { d, im: d.frames[i] };
}

const flashCanvas = document.createElement('canvas'); const flashG = flashCanvas.getContext('2d');
function drawGrinner(e) {
  const { d, im } = grinnerFrame(e);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.ellipse(e.x, e.y, e.state === 'dead' ? 52 : 30, 9, 0, 0, Math.PI * 2); g.fill();
  const S = GR_SCALE, w = im.width * S, h = im.height * S;
  const x = Math.round(e.x - d.ax * S), y = Math.round(e.y - d.ay * S);
  const smooth = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
  if (e.state === 'spawn') {        // sobe de uma poça de tinta
    const k = Math.min(1, e.t / 0.8);
    g.fillStyle = '#0b0807'; g.beginPath(); g.ellipse(e.x, e.y, 46 * (1.2 - k * 0.4), 13, 0, 0, 7); g.fill();
    g.save(); g.beginPath(); g.rect(x - 20, y - 40, w + 40, d.ay * S + 40); g.clip();
    g.globalAlpha = k; blit(g, im, x, y + (1 - k) * 160, w, h); g.restore();
    g.imageSmoothingEnabled = smooth; return;
  }
  blit(g, im, x, y, w, h);
  if (e.hitT > 0) {                  // pisca branco, mas o sorriso continua lá
    flashCanvas.width = im.width; flashCanvas.height = im.height;
    blit(flashG, im, 0, 0); flashG.globalCompositeOperation = 'source-atop';
    flashG.fillStyle = 'rgba(255,250,235,0.8)'; flashG.fillRect(0, 0, im.width, im.height); flashG.globalCompositeOperation = 'source-over';
    g.drawImage(flashCanvas, x, y, w, h);
  }
  g.imageSmoothingEnabled = smooth;
  if (debug) { g.strokeStyle = '#f0f'; g.strokeRect(e.x - 36, e.y - 170, 72, 160); }
}

// braço arrancado: manga preta de borracha + luva branca de quatro dedos
function drawArm(m) {
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(m.x, m.y, 26, 7, 0, 0, 7); g.fill();
  g.save(); g.translate(m.x, m.y - m.z - 6); g.rotate(m.rot); g.scale(m.flip, 1);
  g.lineCap = 'round';
  const bend = 0.5 + m.bend;
  g.beginPath(); g.moveTo(-30, 0); g.quadraticCurveTo(0, -14 * bend, 22, 0);
  g.lineWidth = 13; g.strokeStyle = '#0d0907'; g.stroke();
  g.lineWidth = 8; g.strokeStyle = '#2a2320'; g.stroke();
  g.fillStyle = '#0b0807'; g.beginPath(); g.arc(-31, 0, 7, 0, 7); g.fill();          // ombro rasgado pingando tinta
  g.lineWidth = 3; g.strokeStyle = '#0d0907'; g.fillStyle = '#efe6cf';
  g.beginPath(); g.ellipse(26, 0, 7, 9, 0, 0, 7); g.fill(); g.stroke();             // punho da luva
  g.beginPath(); g.arc(36, 0, 10, 0, 7); g.fill(); g.stroke();                        // mão
  for (let k = 0; k < 4; k++) {                                                        // dedos
    const a = -0.9 + k * 0.6 + m.bend * 0.5;
    g.beginPath(); g.ellipse(36 + Math.cos(a) * 13, Math.sin(a) * 13, 6, 3.5, a, 0, 7); g.fill(); g.stroke();
  }
  g.restore();
}

function enemyDrawItems() {
  if (!G.ok) return [];
  return [...grinners.map(e => ({ y: e.state === 'dead' ? e.y - 40 : e.y, f: () => drawGrinner(e) })),
          ...flyingArms.map(m => ({ y: m.landed ? m.y - 30 : m.y, f: () => drawArm(m) }))];
}

function drawInkDrops() {
  for (const b of enemyBullets) {    // bala de tinta do Grinner
    if (b.acido) {                    // jato de ácido do Morcegão (chefe.js)
      for (let i = 0; i < b.trail.length; i++) { const p = b.trail[i]; g.fillStyle = `rgba(140,210,70,${i / b.trail.length * 0.5})`; g.beginPath(); g.arc(p.x, p.y, 2 + i * 0.9, 0, 7); g.fill(); }
      g.fillStyle = '#8fd14f'; g.strokeStyle = '#0d0907'; g.lineWidth = 3; g.beginPath(); g.ellipse(b.x, b.y, 10, 9, Math.atan2(b.vy, b.vx), 0, 7); g.fill(); g.stroke();
      g.fillStyle = 'rgba(240,255,200,0.75)'; g.beginPath(); g.arc(b.x - 3, b.y - 3, 2.6, 0, 7); g.fill(); continue;
    }
    if (b.radio) {                    // chumbinho de escopeta do Rádio
      for (let i = 0; i < b.trail.length; i++) { const p = b.trail[i]; g.fillStyle = `rgba(255,200,90,${i / b.trail.length * 0.5})`; g.beginPath(); g.arc(p.x, p.y, 1 + i * 0.6, 0, 7); g.fill(); }
      g.fillStyle = '#e0b04a'; g.strokeStyle = '#0d0907'; g.lineWidth = 2.5; g.beginPath(); g.arc(b.x, b.y, 6, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#fff2c0'; g.beginPath(); g.arc(b.x - 2, b.y - 2, 1.8, 0, 7); g.fill(); continue;
    }
    for (let i = 0; i < b.trail.length; i++) { const p = b.trail[i]; g.fillStyle = `rgba(20,14,12,${i / b.trail.length * 0.6})`; g.beginPath(); g.arc(p.x, p.y, 2 + i * 0.8, 0, 7); g.fill(); }
    g.fillStyle = '#16100d'; g.strokeStyle = '#efe3c4'; g.lineWidth = 3;
    g.beginPath(); g.arc(b.x, b.y, 8, 0, 7); g.fill(); g.stroke();
  }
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
  g.fillStyle = 'rgba(243,231,200,0.7)'; g.font = '15px Georgia'; g.textAlign = 'left';
  if (!(window.TOQUE && TOQUE.ativo)) g.fillText('tecla 0: Grinner · 9: Pavio · 8: Rádio', 24, H - 100);
}
