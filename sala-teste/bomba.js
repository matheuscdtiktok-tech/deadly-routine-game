// DEADLY ROUTINE — o Pavio: inimigo conceito, uma bomba de corda que anda (desenho animado anos 30).
// Corpo de bomba preta com pavio aceso, olhos de torta, sorriso largo, perninhas de mangueira,
// luvas brancas e uma chave de dar corda nas costas. Corre atrás do jogador; quando chega perto,
// acende de vez (pisca vermelho e incha) e EXPLODE. Se levar tiro até morrer, explode na hora.
// A explosão machuca o jogador (a rolada atravessa), mata Grinners e detona outros Pavios em cadeia.
// Desenhado no código (sem sprites). Tecla 9 chama um Pavio.
'use strict';

const BB_HP = 3;
const BB_SPEED = 140;            // px/s (o jogador anda a 230)
const BB_SPEED_ARMADA = 70;      // aceso, continua vindo devagar
const BB_PERTO = 95;             // distância que faz ele acender
const BB_PAVIO = 0.85;           // segundos entre acender e explodir
const BB_RAIO = 130;             // alcance da explosão (no chão)
const BB_DANO = 2;               // velinhas que o jogador perde

const bombas = [], explosoes = [];
window.bombas = bombas; window.explosoes = explosoes;    // salas.js confere se existem

function spawnBomba() {
  let x, y;
  if (window.lugarLivre) ({ x, y } = lugarLivre(320));
  else { x = ROOM.x + 80 + Math.random() * (ROOM.w - 160); y = ROOM.y + 60 + Math.random() * (ROOM.h - 100); }
  bombas.push({ x, y, z: 260, vz: 0, dir: dirIndex(player.x - x, player.y - y), state: 'spawn', t: 0, hp: BB_HP,
    hitT: 0, kx: 0, ky: 0, armT: 0, walkT: Math.random() * 3, squash: 0, seed: Math.random() * 6.28 });
  popups.push({ x, y: y - 120, t: 0, text: 'tic-tac…' });
  for (let k = 0; k < 8; k++) puffs.push({ x: x + (Math.random() - .5) * 40, y: y - 6, vx: (Math.random() - .5) * 100, vy: -Math.random() * 50, t: 0, life: 0.5, dust: true });
}

function acender(e, tempo = BB_PAVIO) {
  if (e.state === 'armada') { e.armT = Math.min(e.armT, tempo); return; }
  e.state = 'armada'; e.armT = tempo; e.armTotal = tempo;
  if (tempo > 0.3) { sfx('pavio', volBomba(e)); popups.push({ x: e.x, y: e.y - 120, t: 0, text: 'tssss…' }); }
}
const volBomba = e => Math.max(0.25, 1 - Math.hypot(e.x - player.x, e.y - player.y) / 1100);

function explodirBomba(e) {
  e.dead = true;
  explosao(e.x, e.y, { fonte: e });
}

// explosão genérica (Pavio, barril explosivo, granada): fogo, fumaça, fuligem no chão e estrago em volta.
// op: { raio, dano (no jogador), fonte (quem explodiu, não é atingido de novo), texto }
function explosao(x0, y0, op = {}) {
  const raio = op.raio || BB_RAIO, dano = op.dano == null ? BB_DANO : op.dano;
  const e = { x: x0, y: y0 };
  const ex = { x: e.x, y: e.y, t: 0, life: 0.7, seed: Math.random() * 6.28, raio,
    nuvens: Array.from({ length: 9 }, (_, i) => ({ a: i / 9 * 6.28 + Math.random() * 0.5, d: 30 + Math.random() * 50, r: 16 + Math.random() * 14 })) };
  explosoes.push(ex);
  sfx('explosao', 1); shake = Math.max(shake, 22);
  popups.push({ x: e.x, y: e.y - 150, t: 0, text: op.texto || 'KABUM!', big: true });
  flashes.push({ x: e.x, y: e.y - 40, a: 0, t: 0, life: 0.22, seed: ex.seed });
  // fumaça, faíscas e estilhaços
  for (let k = 0; k < 22; k++) { const a = Math.random() * 6.28, s = 160 + Math.random() * 320; puffs.push({ x: e.x, y: e.y - 30, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, t: 0, life: 0.35 + Math.random() * 0.3, star: Math.random() < 0.45 }); }
  for (let k = 0; k < 14; k++) { const a = Math.random() * 6.28; puffs.push({ x: e.x + Math.cos(a) * 40, y: e.y + Math.sin(a) * 20, vx: Math.cos(a) * 60, vy: -40 - Math.random() * 40, t: 0, life: 0.8 + Math.random() * 0.4, dust: true }); }
  // marca de fuligem no chão
  const f = floorCanvas.getContext('2d');
  f.save(); f.translate(e.x, e.y); f.scale(1, 0.55);
  const fg = f.createRadialGradient(0, 0, 4, 0, 0, 90); fg.addColorStop(0, 'rgba(8,5,3,0.85)'); fg.addColorStop(0.6, 'rgba(8,5,3,0.45)'); fg.addColorStop(1, 'rgba(8,5,3,0)');
  f.fillStyle = fg; f.beginPath(); f.arc(0, 0, 90, 0, 7); f.fill();
  f.strokeStyle = 'rgba(8,5,3,0.8)'; f.lineWidth = 3;
  for (let k = 0; k < 7; k++) { const a = Math.random() * 6.28, r0 = 30 + Math.random() * 20; f.beginPath(); f.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); f.lineTo(Math.cos(a + 0.2) * (r0 + 30), Math.sin(a + 0.2) * (r0 + 30)); f.lineTo(Math.cos(a - 0.1) * (r0 + 55), Math.sin(a - 0.1) * (r0 + 55)); f.stroke(); }
  f.restore();
  // estrago: distância no chão (a profundidade conta um pouco mais)
  const dist = (o) => Math.hypot(o.x - e.x, (o.y - e.y) * 1.3);
  if (player.hp > 0 && dano > 0 && dist(player) < raio) hurtPlayer(e, dano);
  for (const gr of grinners) {
    if (isDown(gr) || gr.state === 'spawn' || dist(gr) > raio + 10) continue;
    gr.hp = 0; gr.kx += (gr.x - e.x) * 4; gr.ky += (gr.y - e.y) * 3;
    killGrinner(gr, Math.atan2(gr.y - e.y, gr.x - e.x), Math.random() < 0.5);
  }
  for (const b of bombas) if (!b.dead && b !== op.fonte && b.state !== 'spawn' && dist(b) < raio + 30) acender(b, 0.15 + Math.random() * 0.1);   // em cadeia
  if (window.radioExplosao) radioExplosao(e.x, e.y, raio);   // radio.js
  if (window.chefeExplosao) chefeExplosao(e.x, e.y, raio);   // chefe.js
  if (window.mimicoExplosao) mimicoExplosao(e.x, e.y, raio); // baus.js
  if (window.aoExplodir) aoExplodir(e.x, e.y, raio, op.fonte);   // itens.js: barris explosivos e granadas no chão
}

function updateBombas(dt) {
  for (const e of bombas) {
    if (e.dead) continue;
    e.t += dt; e.hitT = Math.max(0, e.hitT - dt); e.squash = Math.max(0, e.squash - dt * 4);
    e.x += e.kx * dt; e.y += e.ky * dt; e.kx *= Math.exp(-dt * 9); e.ky *= Math.exp(-dt * 9);
    const dx = player.x - e.x, dy = player.y - e.y, dist = Math.hypot(dx, dy) || 1;
    if (e.state === 'spawn') {                       // cai do alto e quica
      e.vz -= 1400 * dt; e.z += e.vz * dt;
      if (e.z <= 0) {
        e.z = 0; e.squash = 1;
        if (e.vz < -260) { e.vz = -e.vz * 0.35; sfx('boing', volBomba(e)); dust(e.x, e.y, 3); } else { e.vz = 0; e.state = 'walk'; e.t = 0; }
      }
      continue;
    }
    if (e.state === 'walk' && e.dorme && !(window.acorda && acorda(e)) && e.hitT <= 0) { e.walkT += dt * 0.6; continue; }   // cochilando
    if (e.state === 'walk' && e.dorme) { e.dorme = false; popups.push({ x: e.x, y: e.y - 120, t: 0, text: 'tic-tac!' }); }
    if (e.state === 'walk' || e.state === 'armada') {
      const sp = e.state === 'armada' ? BB_SPEED_ARMADA : BB_SPEED;
      if (player.hp > 0 && dist > 34) {
        const v = window.rumo ? rumo(e) : { x: dx / dist, y: dy / dist };
        e.x += v.x * sp * dt; e.y += v.y * sp * dt;
        e.dir = stickyDir(e.dir, v.x, v.y);
        e.walkT += dt * (e.state === 'armada' ? 3.2 : 2.4);
      }
      if (e.state === 'walk' && player.hp > 0 && dist < BB_PERTO) acender(e);
      if (e.state === 'armada') { e.armT -= dt; if (e.armT <= 0) { explodirBomba(e); continue; } }
      if (Math.random() < dt * 14) puffs.push({ x: e.x + (Math.random() - .5) * 8, y: e.y - 94 - Math.random() * 8, vx: (Math.random() - .5) * 90, vy: -40 - Math.random() * 60, t: 0, life: 0.18, star: true });
    }
    e.x = Math.max(ROOM.x + 24, Math.min(ROOM.x + ROOM.w - 24, e.x));
    e.y = Math.max(ROOM.y + 30, Math.min(ROOM.y + ROOM.h - 6, e.y));
    if (window.empurrar) empurrar(e, 12, 7);
  }
  // não se amontoam (nem em cima dos Grinners)
  const separa = (a, b, min, so) => {               // so = só a bomba "a" se mexe
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if (d >= min) return;
    const p = (min - d) * (so ? 1 : 0.5);
    a.x -= dx / d * p; a.y -= dy / d * p; if (!so) { b.x += dx / d * p; b.y += dy / d * p; }
  };
  for (let i = 0; i < bombas.length; i++) {
    const a = bombas[i]; if (a.dead || a.state === 'spawn') continue;
    for (let j = i + 1; j < bombas.length; j++) { const b = bombas[j]; if (!b.dead && b.state !== 'spawn') separa(a, b, 46, false); }
    for (const gr of grinners) if (!isDown(gr)) separa(a, gr, 50, true);
    if (window.empurrar) empurrar(a, 12, 7);
  }
  // tiros do jogador
  for (const b of bullets) {
    if (b.dead) continue;
    for (const e of bombas) {
      if (e.dead || e.state === 'spawn') continue;
      if (Math.abs(b.x - e.x) < 32 && b.y > e.y - 84 && b.y < e.y - 6) {
        b.dead = true; e.hp--; e.hitT = 0.1;
        const a = Math.atan2(b.vy, b.vx); e.kx += Math.cos(a) * 220; e.ky += Math.sin(a) * 140;
        for (let k = 0; k < 5; k++) puffs.push({ x: b.x, y: b.y, vx: Math.cos(a + Math.PI + (Math.random() - .5) * 1.4) * 150, vy: Math.sin(a + Math.PI + (Math.random() - .5) * 1.4) * 150, t: 0, life: 0.22, star: true });
        sfx('clang', volBomba(e));
        if (e.hp <= 0) acender(e, 0.08);          // furado: explode na hora
        break;
      }
    }
  }
  remove(bombas);
  for (const x of explosoes) { x.t += dt; if (x.t > x.life) x.dead = true; }
  remove(explosoes);
}

// ---------- desenho ----------
const BB = { corpo: '#1c1817', cont: '#0d0907', luva: '#efe6cf', latao: '#c9a44c', pavio: '#cdb68a' };

function drawBomba(e) {
  const a = e.dir * Math.PI / 8, fx = Math.sin(a), fy = Math.cos(a);
  const p = e.walkT * Math.PI * 2, andando = e.state !== 'spawn';
  const pulo = andando ? Math.abs(Math.sin(p)) * 5 : 0;
  const prog = e.state === 'armada' ? 1 - e.armT / e.armTotal : 0;
  const incha = 1 + prog * 0.22 + (e.state === 'armada' ? Math.sin(e.t * 40) * 0.02 : 0);
  const sq = e.squash;                                       // achata ao cair
  const tremor = e.state === 'armada' ? (Math.random() - .5) * 4 * prog : 0;
  const x = e.x + tremor, y = e.y;
  // sombra (diminui quando está no alto)
  const zs = Math.max(0.3, 1 - e.z / 300);
  g.fillStyle = `rgba(0,0,0,${0.35 * zs})`; g.beginPath(); g.ellipse(e.x, e.y, 26 * zs, 8 * zs, 0, 0, 7); g.fill();
  g.save(); g.translate(x, y - e.z); g.scale(incha * (1 + sq * 0.25), incha * (1 - sq * 0.25)); g.lineCap = 'round'; g.lineJoin = 'round';
  const by = -42 - pulo, R = 27;
  const piscaVermelho = e.state === 'armada' && Math.sin(e.t * (12 + prog * 38)) > 0;
  const corCorpo = e.hitT > 0 ? '#f3ead2' : piscaVermelho ? '#b8281e' : BB.corpo;

  // pernas de mangueira + sapatos
  for (const lado of [-1, 1]) {
    const fase = Math.sin(p + (lado > 0 ? 0 : Math.PI)) * (andando ? 1 : 0);
    const hx = lado * 10, hy = by + 18;
    const pxp = hx * (0.6 + 0.4 * Math.abs(fy)) + fx * fase * 9, pyp = -5 + fy * fase * 3 - Math.max(0, -Math.cos(p + (lado > 0 ? 0 : Math.PI))) * 4 * (andando ? 1 : 0);
    g.strokeStyle = BB.cont; g.lineWidth = 8; g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo(hx + lado * 9, (hy + pyp) / 2, pxp, pyp); g.stroke();
    g.fillStyle = '#2a1f1a'; g.strokeStyle = BB.cont; g.lineWidth = 3;
    g.beginPath(); g.ellipse(pxp + fx * 5, pyp + 2 + fy * 1, 9 + Math.abs(fx) * 3, 6, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,240,210,0.35)'; g.beginPath(); g.ellipse(pxp + fx * 5 - 3, pyp, 3, 1.6, 0, 0, 7); g.fill();
  }
  // chave de corda atrás do corpo (quando ele está de frente)
  const chave = () => {
    const kx = -fx * (R - 2), ky = by - fy * 6 + 4, giro = Math.cos(e.t * (e.state === 'armada' ? 22 : 7));
    g.strokeStyle = BB.cont; g.lineWidth = 7; g.beginPath(); g.moveTo(0, by); g.lineTo(kx * 1.25, ky); g.stroke();
    g.strokeStyle = BB.latao; g.lineWidth = 3; g.stroke();
    g.fillStyle = BB.latao; g.strokeStyle = BB.cont; g.lineWidth = 3;
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(kx * 1.25 + s * 9 * giro, ky, 8 * Math.abs(giro) + 2, 7, 0, 0, 7); g.fill(); g.stroke(); }
  };
  if (fy >= -0.2) chave();
  // braços de mangueira + luvas (atrás do corpo, o braço do lado de lá)
  const braco = (lado) => {
    const sx = lado * (R - 4), sy = by + 4;
    let gx, gy;
    if (e.state === 'armada') { gx = lado * (R + 12); gy = by - 34 + Math.sin(e.t * 28 + lado) * 7; }            // desespero: braços pra cima
    else { const s = Math.sin(p + (lado > 0 ? Math.PI : 0)) * (andando ? 1 : 0); gx = lado * (R + 8) + fx * s * 8; gy = by + 18 + s * 6 * fy; }
    g.strokeStyle = BB.cont; g.lineWidth = 7; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(lado * (R + 10), (sy + gy) / 2 + 6, gx, gy); g.stroke();
    g.fillStyle = BB.luva; g.strokeStyle = BB.cont; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(gx, gy, 7, 8, 0, 0, 7); g.fill(); g.stroke();
    for (let k = 0; k < 3; k++) { const aa = (lado > 0 ? -0.9 : Math.PI + 0.9) + (lado > 0 ? 1 : -1) * k * 0.55; g.beginPath(); g.ellipse(gx + Math.cos(aa) * 8, gy + Math.sin(aa) * 8, 4, 2.6, aa, 0, 7); g.fill(); g.stroke(); }
    g.beginPath(); g.ellipse(gx - lado * 7, gy + 2, 3.5, 5, 0, 0, 7); g.fill(); g.stroke();   // punho
  };
  // corpo
  g.fillStyle = corCorpo; g.strokeStyle = BB.cont; g.lineWidth = 4;
  g.beginPath(); g.arc(0, by, R, 0, 7); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(255,250,235,0.55)'; g.lineWidth = 5;                       // brilho de borracha
  g.beginPath(); g.arc(0, by, R - 7, Math.PI * 1.08, Math.PI * 1.38); g.stroke();
  g.fillStyle = 'rgba(255,250,235,0.6)'; g.beginPath(); g.arc(-R * 0.62, by - R * 0.12, 2.5, 0, 7); g.fill();
  // tampa e pavio
  const cx = -fx * 3, cy = by - R + 2;
  g.fillStyle = '#56504b'; g.strokeStyle = BB.cont; g.lineWidth = 3;
  g.beginPath(); g.rect(cx - 9, cy - 9, 18, 11); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(cx - 7, cy - 7, 4, 7);
  const tam = e.state === 'armada' ? 1 - prog * 0.75 : 1;
  const tipX = cx + 10 + Math.sin(e.t * 4 + e.seed) * 3, tipY = cy - 9 - 22 * tam;
  const pav = () => { g.beginPath(); g.moveTo(cx, cy - 9); g.bezierCurveTo(cx - 8, cy - 16 * tam, cx + 14, cy - 18 * tam, tipX, tipY); };
  g.strokeStyle = BB.cont; g.lineWidth = 7; pav(); g.stroke();
  g.strokeStyle = BB.pavio; g.lineWidth = 3.5; pav(); g.stroke();
  // faísca na ponta
  const fr = (e.state === 'armada' ? 9 : 6) + Math.random() * 3;
  g.beginPath(); for (let k = 0; k < 16; k++) { const rr = k % 2 ? fr * 0.4 : fr * (0.7 + Math.random() * 0.5); const aa = k * Math.PI / 8 + e.t * 9; g.lineTo(tipX + Math.cos(aa) * rr, tipY + Math.sin(aa) * rr); }
  g.closePath(); g.fillStyle = '#ffe27a'; g.fill(); g.strokeStyle = BB.cont; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#fff8e0'; g.beginPath(); g.arc(tipX, tipY, fr * 0.3, 0, 7); g.fill();
  // rosto (só quando vira para a câmera)
  if (fy > -0.35) {
    const ws = 0.5 + 0.5 * Math.min(1, Math.max(0, fy + 0.35) / 0.9) * (1 - Math.abs(fx) * 0.35);
    const fcx = fx * 13, fcy = by + 1 + fy * 2;
    const olhoRy = e.state === 'armada' ? 11 : 9, olhoRx = 6.5 * ws + 1;
    for (const s of [-1, 1]) {
      const ox = fcx + s * 8 * ws, oy = fcy - 7;
      g.fillStyle = '#f5edd8'; g.strokeStyle = BB.cont; g.lineWidth = 2.5;
      g.beginPath(); g.ellipse(ox, oy, olhoRx, olhoRy, 0, 0, 7); g.fill(); g.stroke();
      // pupila de torta (com a fatia branca), olhando para a frente; acesa fica miudinha
      const pr = e.state === 'armada' ? 2.5 : 4.5, px = ox + fx * 2.5, py = oy + 2;
      g.fillStyle = BB.cont; g.beginPath(); g.ellipse(px, py, pr * 0.9, pr * 1.4, 0, 0, 7); g.fill();
      if (e.state !== 'armada') { g.fillStyle = '#f5edd8'; g.beginPath(); g.moveTo(px, py); g.arc(px, py, pr * 1.6, -1.95, -1.35); g.closePath(); g.fill(); }
    }
    // sorriso enorme com dentes
    const mw = 15 * ws + 3, my = fcy + 6, aberto = e.state === 'armada' ? 12 : 9;
    g.fillStyle = '#2a0c0c'; g.strokeStyle = BB.cont; g.lineWidth = 3;
    g.beginPath(); g.moveTo(fcx - mw, my); g.quadraticCurveTo(fcx, my + aberto * 2, fcx + mw, my); g.quadraticCurveTo(fcx, my + 3, fcx - mw, my); g.closePath(); g.fill();
    g.save(); g.clip(); g.fillStyle = '#f5edd8'; g.fillRect(fcx - mw, my - 2, mw * 2, 6.5);
    g.strokeStyle = '#8a7f6c'; g.lineWidth = 1.2; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(fcx + k * mw / 3, my - 2); g.lineTo(fcx + k * mw / 3, my + 5); g.stroke(); }
    g.restore();
    g.strokeStyle = BB.cont; g.lineWidth = 3;
    g.beginPath(); g.moveTo(fcx - mw, my); g.quadraticCurveTo(fcx, my + aberto * 2, fcx + mw, my); g.quadraticCurveTo(fcx, my + 3, fcx - mw, my); g.stroke();
    g.beginPath(); g.arc(fcx - mw - 1, my - 2, 3, 0.3, 2.2); g.arc(fcx + mw + 1, my - 2, 3, 0.9, 2.8); g.stroke();   // covinhas
  }
  // braços: o do lado de lá fica atrás, mas o corpo redondo é pequeno, então os dois vão por cima
  braco(-1); braco(1);
  if (fy < -0.2) chave();                                   // de costas: chave de corda na frente
  g.restore();
}

// explosão de desenho animado: estrela com contorno, núcleo branco, nuvens de fumaça
function drawExplosoes() {
  for (const x of explosoes) {
    const k = x.t / x.life, ease = 1 - Math.pow(1 - Math.min(1, k * 1.6), 3), al = k < 0.55 ? 1 : Math.max(0, 1 - (k - 0.55) / 0.45);
    const cy = x.y - 40;
    g.save(); g.globalAlpha = al;
    for (const n of x.nuvens) {                              // fumaça (embaixo da estrela)
      const d = n.d * (0.4 + ease * 1.3), r = n.r * (0.6 + ease * 0.9);
      g.fillStyle = '#3a3330'; g.strokeStyle = CONT_BB; g.lineWidth = 3;
      g.beginPath(); g.arc(x.x + Math.cos(n.a) * d * 1.2, cy + Math.sin(n.a) * d * 0.7 - k * 40, r, 0, 7); g.fill(); g.stroke();
    }
    const R = (x.raio || BB_RAIO) * (0.35 + ease * 0.75);
    g.beginPath();
    for (let i = 0; i < 28; i++) { const rr = i % 2 ? R * 0.55 : R * (0.85 + 0.3 * Math.sin(x.seed + i * 1.7)); const a = i * Math.PI / 14 + x.seed; g.lineTo(x.x + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8); }
    g.closePath(); g.fillStyle = '#ff8a2a'; g.fill(); g.lineWidth = 5; g.strokeStyle = CONT_BB; g.stroke();
    g.beginPath();
    for (let i = 0; i < 20; i++) { const rr = i % 2 ? R * 0.32 : R * 0.6; const a = i * Math.PI / 10 - x.seed; g.lineTo(x.x + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8); }
    g.closePath(); g.fillStyle = '#ffe27a'; g.fill(); g.lineWidth = 3; g.stroke();
    if (k < 0.3) { g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(x.x, cy, R * 0.28 * (1 - k / 0.3), 0, 7); g.fill(); }
    g.restore();
    // luz que estoura na sala
    g.save(); g.globalCompositeOperation = 'lighter';
    const e2 = Math.pow(1 - k, 2), L = g.createRadialGradient(x.x, cy, 0, x.x, cy, 420);
    L.addColorStop(0, `rgba(255,200,110,${0.7 * e2})`); L.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = L; g.fillRect(x.x - 420, cy - 420, 840, 840); g.restore();
  }
}
const CONT_BB = '#0d0907';

function bombaDrawItems() { return bombas.map(e => ({ y: e.y, f: () => drawBomba(e) })); }

addEventListener('keydown', e => { if ((e.code === 'Digit9' || e.code === 'Numpad9') && !e.repeat) spawnBomba(); });
