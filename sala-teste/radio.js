// DEADLY ROUTINE — o Rádio (inimigo conceito, desenhado em código; provisório até refazer no PixelLab).
// Um rádio-capelinha dos anos 30 com pernas e braços de mangueira, luvas brancas e uma escopeta de dois canos.
// Quase não sai do lugar: fica dançando a própria música e, de tempos em tempos, bombeia a escopeta e
// solta 4 chumbos de uma vez, em leque. Quando morre, se desmancha em estática, molas e válvulas.
// Tecla 8: chama um Rádio.
'use strict';

const RD_HP = 7;
const RD_SPEED = 26;              // quase parado
const RD_ALCANCE = 650;           // só atira daqui para perto, e vendo o jogador
const RD_BOMBA = 0.45;            // tempo bombeando a escopeta antes do tiro (aviso)
const RD_CHUMBO = 430;            // velocidade dos chumbos
const RD_LEQUE = 0.30;            // meia-abertura do leque (rad, ≈ 17°)

const radios = [];
window.radios = radios;

function spawnRadio() {
  let x, y;
  if (window.lugarLivre) ({ x, y } = lugarLivre(320));
  else { x = ROOM.x + 80 + Math.random() * (ROOM.w - 160); y = ROOM.y + 60 + Math.random() * (ROOM.h - 100); }
  radios.push({ x, y, dir: dirIndex(player.x - x, player.y - y), state: 'spawn', t: 0, hp: RD_HP, hitT: 0, kx: 0, ky: 0,
    cd: 1.6 + Math.random() * 1.2, fase: Math.random() * 6.28, notas: [], notaT: 0, pecas: [], recuo: 0, morto: false });
  popups.push({ x, y: y - 130, t: 0, text: '♪ la-la-la ♪' });
  for (let k = 0; k < 10; k++) puffs.push({ x: x + (Math.random() - .5) * 50, y: y - 40 - Math.random() * 40, vx: (Math.random() - .5) * 140, vy: -Math.random() * 90, t: 0, life: 0.3, star: true });
}

const volRadio = e => Math.max(0.2, 1 - Math.hypot(e.x - player.x, e.y - player.y) / 1100);

// mão da escopeta (ponta dos canos) para onde ele mira
function bocaRadio(e) {
  const a = Math.atan2(player.y - 60 - (e.y - 52), player.x - e.x);
  return { a, x: e.x + Math.cos(a) * 62, y: e.y - 52 + Math.sin(a) * 30 };
}

function atirarRadio(e) {
  const m = bocaRadio(e);
  const alvo = Math.hypot(player.x - m.x, player.y - 60 - m.y) || 1, h0 = e.y - m.y;
  for (let k = 0; k < 4; k++) {
    const a = m.a + (k - 1.5) / 1.5 * RD_LEQUE + (Math.random() - .5) * 0.06, v = RD_CHUMBO * (0.92 + Math.random() * 0.16);
    enemyBullets.push({ x: m.x, y: m.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, trail: [], h: h0, dh: (60 - h0) / alvo, radio: true });
  }
  flashes.push({ x: m.x, y: m.y, a: m.a, t: 0, life: 0.14, seed: Math.random() * 6.28 });
  for (let i = 0; i < 8; i++) puffs.push({ x: m.x, y: m.y, vx: Math.cos(m.a + (Math.random() - .5) * 1.2) * 170, vy: Math.sin(m.a + (Math.random() - .5) * 1.2) * 170, t: 0, life: 0.35 });
  e.kx -= Math.cos(m.a) * 160; e.ky -= Math.sin(m.a) * 90; e.recuo = 1;
  shake = Math.max(shake, 5);
  sfx('escopeta', volRadio(e));
  popups.push({ x: e.x, y: e.y - 150, t: 0, text: 'BLAM-BLAM!', big: true });
}

function matarRadio(e, a = 0) {
  e.morto = true; e.state = 'morto'; e.t = 0; e.hp = 0; e.notas.length = 0;
  shake = Math.max(shake, 9);
  sfx('radio-morte', volRadio(e));
  popups.push({ x: e.x, y: e.y - 150, t: 0, text: 'KRSSSHHH!', big: true });
  // peças voando: válvulas, botões, molas
  for (let k = 0; k < 9; k++) {
    const ang = a + (Math.random() - .5) * 2.6, s = 120 + Math.random() * 260;
    e.pecas.push({ x: e.x, y: e.y, z: 50 + Math.random() * 30, vx: Math.cos(ang) * s, vy: Math.sin(ang) * s * 0.6, vz: 150 + Math.random() * 220,
      tipo: k % 3, rot: Math.random() * 6.28, vr: (Math.random() - .5) * 20, parado: false });
  }
  for (let k = 0; k < 18; k++) { const ang = Math.random() * 6.28; puffs.push({ x: e.x, y: e.y - 50, vx: Math.cos(ang) * 220, vy: Math.sin(ang) * 140, t: 0, life: 0.3 + Math.random() * 0.3, star: Math.random() < 0.6, dust: Math.random() < 0.4 }); }
}

// a musiquinha que sai dele (abafada como rádio AM); só o rádio acordado mais perto toca
const RD_MELODIA = [523, 659, 784, 659, 698, 587, 494, 587, 523, 392, 440, 494, 523, 0, 392, 0, 440, 523, 659, 523, 587, 494, 392, 494, 440, 349, 392, 440, 392, 0, 0, 0];
const RD_MUS = { t: 0, i: 0 };
function radioNota(f, vol) {
  const ac = typeof SFX !== 'undefined' && SFX.ctx; if (!ac || ac.state !== 'running' || !f) return;
  const t = ac.currentTime + 0.01, o = ac.createOscillator(), o2 = ac.createOscillator(), bp = ac.createBiquadFilter(), gn = ac.createGain();
  o.type = 'square'; o.frequency.value = f; o2.type = 'triangle'; o2.frequency.value = f / 2;
  bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 0.9;
  sfxEnv(gn, t, vol, 0.008, 0.2);
  o.connect(bp); o2.connect(bp); bp.connect(gn); sfxSaida(gn, 0.5);
  o.start(t); o2.start(t); o.stop(t + 0.25); o2.stop(t + 0.25);
  if (Math.random() < 0.3) sfxRuido(t, 'highpass', 3000, 0.5, vol * 0.25, 0.08, 0, 0.1);    // chiado de estática
}

function updateRadios(dt) {
  let perto = null, dPerto = 1e9;
  for (const e of radios) {
    e.t += dt; e.hitT = Math.max(0, e.hitT - dt); e.recuo = Math.max(0, e.recuo - dt * 3);
    e.x += e.kx * dt; e.y += e.ky * dt; e.kx *= Math.exp(-dt * 8); e.ky *= Math.exp(-dt * 8);
    // peças do rádio quebrado
    for (const p of e.pecas) {
      if (p.parado) continue;
      p.vz -= 1000 * dt; p.z += p.vz * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.z <= 0) { p.z = 0; if (p.vz < -120) { p.vz = -p.vz * 0.35; p.vx *= 0.6; p.vy *= 0.6; p.vr *= 0.5; } else p.parado = true; }
      if (window.empurrar) empurrar(p, 3, 2);
    }
    for (const n of e.notas) { n.t += dt; n.y -= 40 * dt; n.x += Math.sin(n.t * 5 + n.s) * 20 * dt; if (n.t > 1.4) n.dead = true; }
    remove(e.notas);
    if (e.morto) {
      if (e.t < 4 && Math.random() < dt * 5) puffs.push({ x: e.x + (Math.random() - .5) * 20, y: e.y - 30, vx: (Math.random() - .5) * 30, vy: -40, t: 0, life: 0.9, dust: true });
      if (e.t < 2.5 && Math.random() < dt * 4) puffs.push({ x: e.x + (Math.random() - .5) * 30, y: e.y - 30, vx: (Math.random() - .5) * 120, vy: -Math.random() * 80, t: 0, life: 0.15, star: true });
      continue;
    }
    const dx = player.x - e.x, dy = player.y - e.y, dist = Math.hypot(dx, dy) || 1;
    e.dir = stickyDir(e.dir, dx, dy);
    if (e.state === 'spawn') { if (e.t > 0.6) { e.state = 'danca'; e.t = 0; } continue; }
    const acordado = !window.acorda || acorda(e) || e.hitT > 0;
    if (acordado) e.dorme = false;
    e.fase += dt * (e.state === 'bomba' ? 1.2 : 5.2);            // a dança (≈ 100 bpm)
    // notas musicais saindo do alto-falante
    e.notaT -= dt;
    if (e.notaT <= 0 && e.state === 'danca') { e.notaT = 0.45 + Math.random() * 0.4; e.notas.push({ x: e.x + (Math.random() - .5) * 30, y: e.y - 95, t: 0, s: Math.random() * 6, c: Math.random() < 0.5 ? '♪' : '♫' }); }
    if (!e.dorme && dist < dPerto) { dPerto = dist; perto = e; }

    if (e.state === 'danca') {
      if (!e.dorme && player.hp > 0) {
        e.cd -= dt;
        // vai chegando bem devagar (ou se afasta se o jogador encostar)
        if (dist > 330) { const v = window.rumo ? rumo(e) : { x: dx / dist, y: dy / dist }; e.x += v.x * RD_SPEED * dt; e.y += v.y * RD_SPEED * dt; }
        else if (dist < 150) { e.x -= dx / dist * RD_SPEED * 1.5 * dt; e.y -= dy / dist * RD_SPEED * 1.5 * dt; }
        if (e.cd <= 0 && dist < RD_ALCANCE && (!window.linhaLivre || linhaLivre(e.x, e.y, player.x, player.y, 6))) {
          e.state = 'bomba'; e.t = 0; sfx('pump', volRadio(e));
        }
      }
    } else if (e.state === 'bomba') {
      if (e.t >= RD_BOMBA) { atirarRadio(e); e.state = 'recuo'; e.t = 0; }
    } else if (e.state === 'recuo') {
      if (e.t >= 0.4) { e.state = 'danca'; e.t = 0; e.cd = 2.2 + Math.random() * 1.2; }
    }
    e.x = Math.max(ROOM.x + 30, Math.min(ROOM.x + ROOM.w - 30, e.x));
    e.y = Math.max(ROOM.y + 30, Math.min(ROOM.y + ROOM.h - 6, e.y));
    if (window.empurrar) empurrar(e, 16, 9);
  }
  // não se amontoam
  const vivosR = radios.filter(e => !e.morto && e.state !== 'spawn');
  for (const a of vivosR) for (const b of [...vivosR, ...grinners.filter(x => !isDown(x)), ...(window.bombas || [])]) {
    if (a === b || b.dead) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if (d >= 56) continue;
    const p = 56 - d; a.x -= dx / d * p * 0.5; a.y -= dy / d * p * 0.5;
    if (window.empurrar) empurrar(a, 16, 9);
  }
  // tiros do jogador
  for (const b of bullets) {
    if (b.dead) continue;
    for (const e of radios) {
      if (e.morto || e.state === 'spawn') continue;
      if (Math.abs(b.x - e.x) < 34 && b.y > e.y - 118 && b.y < e.y - 6) {
        b.dead = true; e.hp--; e.hitT = 0.12; e.dorme = false;
        const a = Math.atan2(b.vy, b.vx); e.kx += Math.cos(a) * 90; e.ky += Math.sin(a) * 60;
        for (let k = 0; k < 5; k++) puffs.push({ x: b.x, y: b.y, vx: Math.cos(a + Math.PI + (Math.random() - .5) * 1.4) * 150, vy: Math.sin(a + Math.PI + (Math.random() - .5) * 1.4) * 150, t: 0, life: 0.2, star: true });
        sfx('radio-dano', volRadio(e));
        if (e.hp <= 0) matarRadio(e, a);
        break;
      }
    }
  }
  // música
  RD_MUS.t -= dt;
  if (RD_MUS.t <= 0) {
    RD_MUS.t = 0.21; RD_MUS.i = (RD_MUS.i + 1) % RD_MELODIA.length;
    if (perto && dPerto < 800 && perto.state === 'danca') radioNota(RD_MELODIA[RD_MUS.i], 0.16 * (1 - dPerto / 800));
  }
}

// explosões também quebram o Rádio (bomba.js chama)
function radioExplosao(x, y, raio) {
  for (const e of radios) {
    if (e.morto || e.state === 'spawn') continue;
    if (Math.hypot(e.x - x, (e.y - y) * 1.3) > raio + 10) continue;
    e.hp -= 5; e.hitT = 0.15; e.dorme = false; e.kx += (e.x - x) * 3; e.ky += (e.y - y) * 2;
    if (e.hp <= 0) matarRadio(e, Math.atan2(e.y - y, e.x - x));
  }
}

// ---------- desenho ----------
const RD = { madeira: '#7a4626', escura: '#4a2814', clara: '#a86a3a', pano: '#c9b48a', cont: '#0d0907', luva: '#efe6cf', latao: '#c9a44c', creme: '#efe3c4' };

function perna(x0, y0, x1, y1, curva) {
  g.strokeStyle = RD.cont; g.lineWidth = 8; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + curva, (y0 + y1) / 2, x1, y1); g.stroke();
}
function sapato(x, y, lado) {
  g.fillStyle = '#2a1f1a'; g.strokeStyle = RD.cont; g.lineWidth = 3;
  g.beginPath(); g.ellipse(x + lado * 4, y, 11, 6.5, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,240,210,0.35)'; g.beginPath(); g.ellipse(x + lado * 4 - 3, y - 2, 3.5, 1.6, 0, 0, 7); g.fill();
}
function luva(x, y) {
  g.fillStyle = RD.luva; g.strokeStyle = RD.cont; g.lineWidth = 2.5;
  g.beginPath(); g.ellipse(x, y, 7.5, 8, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(x - 1, y + 7, 4, 3, 0, 0, 7); g.fill(); g.stroke();
}

function escopeta(e, mx, my, a) {
  // coronha de madeira até a ponta dos canos; a "telha" (pump) vai para trás quando ele bombeia
  const ca = Math.cos(a), sa = Math.sin(a);
  const pump = e.state === 'bomba' ? Math.sin(Math.min(1, e.t / RD_BOMBA) * Math.PI) * 10 : 0;
  g.save(); g.translate(mx, my); g.rotate(a); if (Math.abs(a) > Math.PI / 2) g.scale(1, -1);
  const rec = -e.recuo * 8;
  g.translate(rec, 0);
  g.fillStyle = RD.escura; g.strokeStyle = RD.cont; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-34, -2); g.lineTo(-10, -4); g.lineTo(-10, 4); g.lineTo(-36, 9); g.closePath(); g.fill(); g.stroke();   // coronha
  g.fillStyle = '#3a3634'; g.fillRect(-10, -5, 52, 5); g.strokeRect(-10, -5, 52, 5);                                          // cano de cima
  g.fillStyle = '#2b2725'; g.fillRect(-10, 0, 52, 5); g.strokeRect(-10, 0, 52, 5);                                             // cano de baixo
  g.fillStyle = RD.madeira; g.fillRect(8 - pump, 3, 18, 6); g.strokeRect(8 - pump, 3, 18, 6);                                 // telha
  g.fillStyle = '#0d0907'; g.beginPath(); g.arc(42, -2.5, 2, 0, 7); g.arc(42, 2.5, 2, 0, 7); g.fill();
  g.restore();
  return { x: mx + ca * (rec + 4), y: my + sa * (rec + 4) };
}

function drawRadio(e) {
  // sombra
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(e.x, e.y, e.morto ? 42 : 32, 9, 0, 0, 7); g.fill();
  for (const p of e.pecas) drawPeca(p);
  if (e.morto) return drawRadioQuebrado(e);
  const nasce = e.state === 'spawn' ? Math.min(1, e.t / 0.6) : 1;
  const a16 = e.dir * Math.PI / 8, fx = Math.sin(a16), fy = Math.cos(a16);
  const ph = e.fase, dancando = e.state === 'danca' && !e.dorme;
  const pulo = dancando ? Math.abs(Math.sin(ph)) * 7 : e.dorme ? Math.abs(Math.sin(ph * 0.5)) * 2 : 0;
  const ginga = dancando ? Math.sin(ph) * 0.13 : e.dorme ? Math.sin(ph * 0.5) * 0.04 : 0;
  const tremor = e.state === 'bomba' ? (Math.random() - .5) * 2 : 0;
  g.save(); g.translate(e.x + tremor, e.y); g.scale(nasce, nasce); g.lineCap = 'round'; g.lineJoin = 'round';
  // pernas: passinho para os lados (charleston)
  const yQ = -30 - pulo;
  for (const lado of [-1, 1]) {
    const passo = dancando ? Math.sin(ph + (lado > 0 ? 0 : Math.PI)) : 0;
    const px = lado * 13 + passo * 9, py = -4 - Math.max(0, passo) * 7;
    perna(lado * 9, yQ, px, py, lado * 10 + passo * 6);
    sapato(px, py + 2, lado);
  }
  g.rotate(ginga);
  const by = yQ - 4;                                   // base do gabinete
  const BW = 60, BH = 74, topo = by - BH;
  const corpo = () => { g.beginPath(); g.moveTo(-BW / 2, by); g.lineTo(-BW / 2, topo + BW / 2); g.arc(0, topo + BW / 2, BW / 2, Math.PI, 0); g.lineTo(BW / 2, by); g.closePath(); };
  const m = bocaRadio(e), aRel = m.a - ginga;
  const costas = fy < -0.35;
  // braço e escopeta atrás do corpo quando mira para cima
  const armaAtras = Math.sin(aRel) < -0.35;
  const desenhaArma = () => {
    const sx = Math.cos(aRel) > 0 ? BW / 2 - 4 : -BW / 2 + 4, sy = by - 34;
    const hx = Math.cos(aRel) * 30, hy = sy + Math.sin(aRel) * 16;
    perna(sx, sy, hx, hy, 0);                                                              // braço da coronha
    perna(-sx * 0.6, sy + 6, hx + Math.cos(aRel) * 20, hy + Math.sin(aRel) * 10 + 4, 6);   // braço da telha
    escopeta(e, hx - Math.cos(aRel) * 6, hy, aRel);
    luva(hx, hy + 3);
    luva(hx + Math.cos(aRel) * 20, hy + Math.sin(aRel) * 10 + 6);
  };
  if (armaAtras) desenhaArma();
  // antena balançando
  const ant = Math.sin(ph * 1.5) * 0.3;
  g.strokeStyle = RD.cont; g.lineWidth = 3; g.beginPath(); g.moveTo(8, topo + 2); g.lineTo(8 + Math.sin(ant) * 24, topo - 20); g.stroke();
  g.fillStyle = '#b8281e'; g.beginPath(); g.arc(8 + Math.sin(ant) * 24, topo - 21, 4, 0, 7); g.fill(); g.stroke();
  // gabinete
  corpo(); g.fillStyle = e.hitT > 0 ? RD.creme : RD.madeira; g.fill(); g.lineWidth = 4; g.strokeStyle = RD.cont; g.stroke();
  g.save(); corpo(); g.clip();
  g.fillStyle = 'rgba(255,230,190,0.16)'; g.fillRect(-BW / 2 + 5, topo, 5, BH);                 // brilho do verniz
  g.fillStyle = RD.escura; g.fillRect(-BW / 2, by - 10, BW, 10);                                 // rodapé
  g.restore();
  const ox = fx * 7;                                                                             // rosto vira um pouco (3/4)
  if (!costas) {
    // testa: grade em arco (pano + ripas)
    g.fillStyle = e.hitT > 0 ? '#fff' : RD.pano; g.strokeStyle = RD.cont; g.lineWidth = 3;
    g.beginPath(); g.moveTo(ox - 20, topo + 30); g.arc(ox, topo + 30, 20, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = RD.escura; g.lineWidth = 2.5;
    for (const k of [-10, 0, 10]) { g.beginPath(); g.moveTo(ox + k, topo + 30); g.lineTo(ox + k, topo + 30 - Math.sqrt(400 - k * k) + 2); g.stroke(); }
    // olhos = dois botões grandes, com pupilas de "torta" olhando o jogador
    const ex = Math.max(-1, Math.min(1, (player.x - e.x) / 300)) * 2.5, ey = Math.max(-1, Math.min(1, (player.y - e.y) / 300)) * 2;
    for (const s of [-1, 1]) {
      const cx = ox + s * 14, cy = topo + 44;
      g.fillStyle = RD.creme; g.strokeStyle = RD.cont; g.lineWidth = 3;
      g.beginPath(); g.ellipse(cx, cy, 9, e.dorme ? 2 : 10, 0, 0, 7); g.fill(); g.stroke();
      if (!e.dorme) {
        g.fillStyle = RD.cont; g.beginPath(); g.ellipse(cx + ex, cy + ey, 4, 6, 0, 0, 7); g.fill();
        g.fillStyle = RD.creme; g.beginPath(); g.moveTo(cx + ex, cy + ey); g.arc(cx + ex, cy + ey, 4.5, -1.2, -0.6); g.closePath(); g.fill();   // corte de torta
      }
      g.strokeStyle = RD.cont; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx - 8, cy - 14 + (e.state === 'bomba' ? s * 3 : 0)); g.lineTo(cx + 8, cy - 14 - (e.state === 'bomba' ? s * 3 : 0)); g.stroke();   // sobrancelha
    }
    // dial no meio (nariz) com o ponteiro mexendo
    g.fillStyle = RD.latao; g.strokeStyle = RD.cont; g.lineWidth = 2;
    g.beginPath(); g.arc(ox, topo + 58, 5, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(ox, topo + 58); g.lineTo(ox + Math.cos(Math.PI + 0.5 + Math.sin(ph) * 0.8) * 5, topo + 58 + Math.sin(Math.PI + 0.5 + Math.sin(ph) * 0.8) * 5); g.stroke();
    // boca = alto-falante sorrindo, abre e fecha com a música
    const ab = e.dorme ? 2 : 5 + Math.abs(Math.sin(ph * 2)) * 5 + (e.state === 'recuo' ? 6 : 0);
    g.fillStyle = '#1a0f0a'; g.strokeStyle = RD.cont; g.lineWidth = 3;
    g.beginPath(); g.moveTo(ox - 20, topo + 63); g.quadraticCurveTo(ox, topo + 63 + ab * 2.2, ox + 20, topo + 63); g.quadraticCurveTo(ox, topo + 63 + ab * 0.6, ox - 20, topo + 63); g.fill(); g.stroke();
    if (!e.dorme) { g.strokeStyle = RD.pano; g.lineWidth = 1.5; for (const k of [-10, -3, 4, 11]) { g.beginPath(); g.moveTo(ox + k, topo + 64); g.lineTo(ox + k, topo + 63 + ab * 1.2); g.stroke(); } }
  } else {
    // de costas: tampa com furos de ventilação
    g.fillStyle = RD.escura; g.strokeStyle = RD.cont; g.lineWidth = 2;
    g.fillRect(-18, topo + 24, 36, 40); g.strokeRect(-18, topo + 24, 36, 40);
    g.fillStyle = '#1a0f0a'; for (let k = 0; k < 4; k++) g.fillRect(-12, topo + 30 + k * 9, 24, 3);
  }
  // Zzz quando dorme
  if (e.dorme) { g.fillStyle = RD.creme; g.strokeStyle = RD.cont; g.lineWidth = 3; g.font = 'bold 16px Georgia'; const z = (performance.now() / 600) % 1; g.strokeText('z', 26, topo - 4 - z * 16); g.fillText('z', 26, topo - 4 - z * 16); }
  if (!armaAtras) desenhaArma();
  g.restore();
  // notas musicais
  g.save(); g.font = 'bold 20px Georgia'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = RD.cont;
  for (const n of e.notas) { g.globalAlpha = Math.max(0, 1 - n.t / 1.4); g.fillStyle = RD.creme; g.strokeText(n.c, n.x, n.y); g.fillText(n.c, n.x, n.y); }
  g.restore();
}

function drawRadioQuebrado(e) {
  // caído de lado, a grade rasgada, uma mola saindo
  g.save(); g.translate(e.x, e.y); g.lineJoin = 'round';
  g.fillStyle = '#5a3420'; g.strokeStyle = RD.cont; g.lineWidth = 4;
  g.beginPath(); g.moveTo(-40, 0); g.lineTo(-40, -30); g.quadraticCurveTo(-40, -44, 0, -44); g.lineTo(30, -44); g.lineTo(34, -6); g.lineTo(20, 0); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#1a0f0a'; g.beginPath(); g.moveTo(-26, -8); g.lineTo(-22, -34); g.lineTo(-4, -30); g.lineTo(6, -38); g.lineTo(14, -12); g.lineTo(-2, -16); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = '#9c9a94'; g.lineWidth = 2.5; g.beginPath();
  for (let k = 0; k < 7; k++) { const yy = -30 - k * 5; g.ellipse(4 + Math.sin(k) * 2, yy, 6, 2.2, 0, 0, 7); } g.stroke();
  g.fillStyle = RD.creme; g.strokeStyle = RD.cont; g.lineWidth = 2;
  g.beginPath(); g.arc(22, -24, 6, 0, 7); g.fill(); g.stroke();
  g.strokeStyle = RD.cont; g.beginPath(); g.moveTo(19, -27); g.lineTo(25, -21); g.moveTo(25, -27); g.lineTo(19, -21); g.stroke();   // olho em X
  g.restore();
}

function drawPeca(p) {
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(p.x, p.y, 6, 2.5, 0, 0, 7); g.fill();
  g.save(); g.translate(p.x, p.y - p.z - 4); g.rotate(p.rot); g.strokeStyle = RD.cont; g.lineWidth = 2;
  if (p.tipo === 0) { g.fillStyle = 'rgba(220,200,160,0.8)'; g.beginPath(); g.ellipse(0, 0, 4, 7, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ff9a4a'; g.fillRect(-1, -2, 2, 4); }   // válvula
  else if (p.tipo === 1) { g.fillStyle = RD.creme; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); g.stroke(); }                                                                // botão
  else { g.strokeStyle = '#9c9a94'; g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 4; k++) g.ellipse(k * 3 - 4, 0, 2.5, 4, 0, 0, 7); g.stroke(); }                         // mola
  g.restore();
}

function radioDrawItems() { return radios.map(e => ({ y: e.morto ? e.y - 30 : e.y, f: () => drawRadio(e) })); }

addEventListener('keydown', e => { if ((e.code === 'Digit8' || e.code === 'Numpad8') && !e.repeat) spawnRadio(); });
