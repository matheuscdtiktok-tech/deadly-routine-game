// DEADLY ROUTINE — mini-chefe: O MORCEGÃO (conceito desenhado em código; provisório até refazer no PixelLab).
// Aparece sempre na sala 10 (a última da fase), numa arena grande. Matar ele termina o jogo (tela de vitória). Um morcego gigante de borracha, orelhudo, com luvas brancas
// nas asas e um sorriso de presas pingando ácido verde. Tem 2 barras de vida, uma sobre a outra.
// Ataques:
//   investida  — se encolhe, uma linha vermelha mostra o caminho, e ele se joga voando reto;
//   pisada     — sobe alto (um círculo marca onde vai cair), despenca, faz um tremor e derruba pedras do teto;
//   leque      — cospe um leque de jatos de ácido e bolhas que viram poças no chão;
//   espiral    — (furioso) vai para o meio da arena e gira cuspindo ácido em espiral.
// Quando a 1ª barra acaba ele urra, fica VERMELHO e fica mais rápido e agressivo (mais investidas, mais ácido, mais pedras).
// Tecla 7: vai direto para a sala do chefe (teste).
'use strict';

const CH_SALA = 10;
window.CH_SALA = CH_SALA;
const CH_HP = 30;                         // cada barra
const CHEFE = { ativo: false, feito: false, morto: false };
window.CHEFE = CHEFE;
const pedras = [], gotasAcido = [], pocas = [], aneis = [];

function prepararChefe(n) {
  Object.assign(CHEFE, { ativo: false, feito: false, morto: false, state: 'nada', titulo: 0 });
  pedras.length = 0; gotasAcido.length = 0; pocas.length = 0; aneis.length = 0;
}
function arenaChefe() { return MAPA.ok && MAPA.arena >= 0 ? MAPA.camaras[MAPA.arena] : null; }
function limitarChefe(B) {
  const A = arenaChefe(); if (!A) return;
  B.x = Math.max(A.x0 + 80, Math.min(A.x1 - 80, B.x)); B.y = Math.max(A.y0 + 240, Math.min(A.y1 - 30, B.y));   // o desenho fica bem acima do chão: não sobe além da parede
}
const furioso = () => CHEFE.fase === 2;
const volChefe = () => Math.max(0.35, 1 - Math.hypot(CHEFE.x - player.x, CHEFE.y - player.y) / 1300);

function spawnChefe() {
  const A = arenaChefe();
  Object.assign(CHEFE, { ativo: true, morto: false, x: (A.x0 + A.x1) / 2, y: A.y0 + (A.y1 - A.y0) * 0.5, z: 560,
    state: 'intro', t: 0, hp1: CH_HP, hp2: CH_HP, vis1: CH_HP, vis2: CH_HP, fase: 1, red: 0, cd: 1, hitT: 0, flap: 0,
    ang: 0, dashes: 0, volleys: 0, giro: 0, ultimo: '', rot: 0, titulo: 3, orbita: Math.random() < 0.5 ? 1 : -1, tiroT: 0 });
  sala.spawned++;
  sfx('morcego-grito', 1); shake = 14;
  for (let k = 0; k < 20; k++) puffs.push({ x: CHEFE.x + (Math.random() - .5) * 300, y: A.y0 + Math.random() * 40, vx: (Math.random() - .5) * 60, vy: 60 + Math.random() * 80, t: 0, life: 1, dust: true });
}

function danoChefe(n, a = 0) {
  const B = CHEFE;
  if (!B.ativo || B.morto || B.state === 'intro' || B.state === 'furia') return false;
  B.hitT = 0.1;
  if (B.hp1 > 0) { B.hp1 = Math.max(0, B.hp1 - n); if (B.hp1 === 0) entrarFuria(); }
  else { B.hp2 = Math.max(0, B.hp2 - n); if (B.hp2 === 0) morrerChefe(a); }
  return true;
}
function entrarFuria() {
  const B = CHEFE;
  B.state = 'furia'; B.t = 0; B.fase = 2;
  sfx('chefe-furia', 1); shake = 22;
  popups.push({ x: B.x, y: B.y - B.z - 150, t: 0, text: 'ELE FICOU FURIOSO!', big: true });
}
function morrerChefe(a) {
  const B = CHEFE;
  B.morto = true; B.state = 'morrendo'; B.t = 0; B.rot = 0;
  sala.kills++;
  sfx('chefe-morte', 1); shake = 26;
  popups.push({ x: B.x, y: B.y - B.z - 160, t: 0, text: 'SQUIIIIIÊÊÊ!', big: true });
  for (const b of enemyBullets) if (b.acido) b.dead = true;
  pedras.length = 0; gotasAcido.length = 0;
}
// o jogador morreu e voltou: o chefe se recompõe no ar (a vida dele fica como estava)
function chefeReviver() {
  pedras.length = 0; gotasAcido.length = 0; pocas.length = 0;
  if (CHEFE.ativo && !CHEFE.morto) { CHEFE.state = 'paira'; CHEFE.t = 0; CHEFE.cd = 2.5; CHEFE.dashes = 0; }
}
function chefeExplosao(x, y, raio) {
  const B = CHEFE; if (!B.ativo || B.morto) return;
  if (Math.hypot(B.x - x, (B.y - y) * 1.3) < raio + 70 && B.z < 230) danoChefe(5, Math.atan2(B.y - y, B.x - x));
}
function chefeVivo() { return CHEFE.ativo && !CHEFE.morto; }

// ---------- ácido ----------
function bocaChefe() { const B = CHEFE; return { x: B.x + Math.sign(player.x - B.x) * 6, y: B.y - B.z + 14 }; }
function cuspirBala(a, v, alcance = 360) {
  const B = CHEFE, m = bocaChefe(), h0 = Math.max(30, B.y - m.y);
  enemyBullets.push({ x: m.x, y: m.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, trail: [], h: h0, dh: (40 - h0) / alcance, acido: true });
}
function cuspirGota(tx, ty) {
  const m = bocaChefe();
  gotasAcido.push({ x0: CHEFE.x, y0: CHEFE.y, x1: tx, y1: ty, z0: CHEFE.z + 10, t: 0, dur: 0.7 + Math.random() * 0.3 });
}
function pontoLivreArena(perto) {
  const A = arenaChefe();
  for (let k = 0; k < 30; k++) {
    const x = perto ? perto.x + (Math.random() - .5) * 240 : A.x0 + 40 + Math.random() * (A.x1 - A.x0 - 80);
    const y = perto ? perto.y + (Math.random() - .5) * 160 : A.y0 + 40 + Math.random() * (A.y1 - A.y0 - 70);
    if (x < A.x0 + 30 || x > A.x1 - 30 || y < A.y0 + 30 || y > A.y1 - 20) continue;
    if (NAV.bloq[celula(x, y)]) continue;
    return { x, y };
  }
  return { x: (A.x0 + A.x1) / 2, y: (A.y0 + A.y1) / 2 };
}

// ---------- ataques ----------
function escolherAtaque() {
  const B = CHEFE, op = furioso() ? ['investida', 'pisada', 'leque', 'espiral', 'espiral'] : ['investida', 'pisada', 'leque'];
  let a; do { a = pick(op); } while (a === B.ultimo && Math.random() < 0.8);
  B.ultimo = a; B.t = 0;
  if (a === 'investida') { B.state = 'investida_prep'; B.dashes = furioso() ? 2 : 0; sfx('morcego-grito', 0.6); }
  else if (a === 'pisada') { B.state = 'sobe'; }
  else if (a === 'leque') { B.state = 'cuspir_prep'; B.volleys = furioso() ? 3 : 1; }
  else { B.state = 'vai_centro'; }
}
function voltarPairar() { const B = CHEFE; B.state = 'paira'; B.t = 0; B.cd = (1.3 + Math.random() * 0.8) * (furioso() ? 0.5 : 1); }
function encostou() {
  const B = CHEFE;
  if (player.hp > 0 && !player.invuln && B.z < 120 && Math.hypot(player.x - B.x, (player.y - B.y) * 1.3) < 78) hurtPlayer(B, 1);
}
function impactoChefe() {
  const B = CHEFE;
  shake = 24; sfx('pancada', 1);
  aneis.push({ x: B.x, y: B.y, t: 0 });
  for (let k = 0; k < 24; k++) { const a = k / 24 * 6.28; puffs.push({ x: B.x + Math.cos(a) * 60, y: B.y + Math.sin(a) * 30, vx: Math.cos(a) * 260, vy: Math.sin(a) * 140, t: 0, life: 0.6, dust: true }); }
  if (player.hp > 0 && !player.invuln && Math.hypot(player.x - B.x, (player.y - B.y) * 1.3) < 150) hurtPlayer(B, 1);
  const n = furioso() ? 13 : 7;
  for (let k = 0; k < n; k++) {
    const p = pontoLivreArena(k < 3 ? player : null);
    pedras.push({ x: p.x, y: p.y, t: -0.15 - Math.random() * (furioso() ? 1.2 : 0.9), dur: 0.95, caiu: false, forma: Math.random() * 6.28, r: 16 + Math.random() * 8 });
  }
  popups.push({ x: B.x, y: B.y - 40, t: 0, text: 'BUM!', big: true });
}

function updateChefe(dt) {
  const B = CHEFE, A = arenaChefe();
  // começa quando o jogador entra na arena
  if (!B.ativo && !B.feito && A && sala.n === CH_SALA && sala.fase === 'jogo' && camaraDe(player.x, player.y) === MAPA.arena && player.y < A.y1 - 40) { B.feito = true; spawnChefe(); }
  updateAcido(dt);
  updateFim(dt);
  if (!B.ativo) return;
  B.t += dt; B.hitT = Math.max(0, B.hitT - dt); B.titulo = Math.max(0, B.titulo - dt);
  B.vis1 += (B.hp1 - B.vis1) * Math.min(1, dt * 3); B.vis2 += (B.hp2 - B.vis2) * Math.min(1, dt * 3);
  B.red += ((furioso() ? 1 : 0) - B.red) * Math.min(1, dt * 2.5);
  const sp = furioso() ? 1.45 : 1;
  B.flap += dt * (B.state === 'investida' ? 16 : B.state === 'morto' ? 0 : 8 * sp);
  const dx = player.x - B.x, dy = player.y - B.y, dist = Math.hypot(dx, dy) || 1;
  const zAlvo = (z, k = 4) => { B.z += (z - B.z) * Math.min(1, dt * k); };
  if (furioso() && !B.morto && Math.random() < dt * 8) puffs.push({ x: B.x + (Math.random() - .5) * 80, y: B.y - B.z - 40, vx: (Math.random() - .5) * 40, vy: -60, t: 0, life: 0.6, dust: true });   // fumegando de raiva

  switch (B.state) {
    case 'intro': {
      const k = Math.min(1, B.t / 1.6), e = 1 - Math.pow(1 - k, 3);
      B.z = 560 - 440 * e;
      if (B.t > 2) voltarPairar();
      break;
    }
    case 'paira': {
      B.cd -= dt;
      const a = Math.atan2(B.y - player.y, B.x - player.x) + B.orbita * dt * 0.5;
      const tx = player.x + Math.cos(a) * 330, ty = player.y + Math.sin(a) * 230;
      const mx = tx - B.x, my = ty - B.y, md = Math.hypot(mx, my) || 1, v = Math.min(md, 150 * sp * dt);
      B.x += mx / md * v; B.y += my / md * v;
      zAlvo(120 + Math.sin(B.t * 3) * 14);
      if (Math.random() < dt * 0.3) B.orbita = -B.orbita;
      encostou();
      if (B.cd <= 0 && player.hp > 0) escolherAtaque();
      break;
    }
    case 'investida_prep': {
      const dur = furioso() ? 0.45 : 0.75;
      if (B.t < dur * 0.75) B.ang = Math.atan2(dy, dx);
      B.x -= Math.cos(B.ang) * 40 * dt; B.y -= Math.sin(B.ang) * 40 * dt;            // toma impulso para trás
      zAlvo(55, 6);
      if (B.t >= dur) { B.state = 'investida'; B.t = 0; sfx('asa', 1); }
      break;
    }
    case 'investida': {
      const v = 920 * (furioso() ? 1.15 : 1);
      B.x += Math.cos(B.ang) * v * dt; B.y += Math.sin(B.ang) * v * dt;
      if (Math.random() < dt * 30) puffs.push({ x: B.x, y: B.y - 20, vx: -Math.cos(B.ang) * 100, vy: -Math.sin(B.ang) * 60, t: 0, life: 0.3, dust: true });
      encostou();
      const x0 = B.x, y0 = B.y; limitarChefe(B);
      if (x0 !== B.x || y0 !== B.y || B.t > 0.95) {                                   // bateu na parede
        B.state = 'tonto'; B.t = 0;
        if (x0 !== B.x || y0 !== B.y) { shake = 12; sfx('pancada', 0.6); for (let k = 0; k < 10; k++) puffs.push({ x: B.x, y: B.y - 30, vx: (Math.random() - .5) * 240, vy: -Math.random() * 120, t: 0, life: 0.45, star: true }); }
      }
      break;
    }
    case 'tonto': {
      zAlvo(110, 3);
      if (B.t >= (furioso() ? 0.3 : 0.65)) { if (B.dashes > 0) { B.dashes--; B.state = 'investida_prep'; B.t = 0; } else voltarPairar(); }
      break;
    }
    case 'sobe': {
      zAlvo(360, 5);
      const v = Math.min(dist, 280 * sp * dt); B.x += dx / dist * v; B.y += dy / dist * v;
      if (B.t >= (furioso() ? 0.6 : 0.85)) { B.state = 'cai'; B.t = 0; B.zIni = B.z; }
      break;
    }
    case 'cai': {
      B.z = Math.max(0, B.zIni * (1 - B.t / 0.16));
      if (B.z <= 0) { impactoChefe(); B.state = 'levanta'; B.t = 0; }
      break;
    }
    case 'levanta': {
      if (B.t > 0.35) zAlvo(120, 3);
      if (B.t >= 0.9) voltarPairar();
      break;
    }
    case 'cuspir_prep': {
      zAlvo(130, 4);
      if (B.t >= (furioso() ? 0.32 : 0.55)) {
        const n = furioso() ? 9 : 7, abre = furioso() ? 1.4 : 1.2, a0 = Math.atan2(player.y - 60 - (B.y - B.z + 14), player.x - B.x);
        for (let k = 0; k < n; k++) cuspirBala(a0 + (k / (n - 1) - 0.5) * abre, 320 * (furioso() ? 1.15 : 1), dist);
        for (let k = 0; k < (furioso() ? 2 : 2); k++) { const p = pontoLivreArena(player); cuspirGota(p.x, p.y); }
        sfx('cuspe', 1);
        B.volleys--;
        if (B.volleys > 0) { B.t = 0.12; } else { B.state = 'pos_cuspe'; B.t = 0; }
      }
      break;
    }
    case 'pos_cuspe': if (B.t > 0.4) voltarPairar(); break;
    case 'vai_centro': {
      const cx = (A.x0 + A.x1) / 2, cy = (A.y0 + A.y1) / 2, mx = cx - B.x, my = cy - B.y, md = Math.hypot(mx, my) || 1;
      const v = Math.min(md, 380 * dt); B.x += mx / md * v; B.y += my / md * v; zAlvo(150, 3);
      if (md < 8 || B.t > 1.4) { B.state = 'gira'; B.t = 0; B.tiroT = 0; B.giro = Math.random() * 6.28; sfx('morcego-grito', 0.7); }
      break;
    }
    case 'gira': {
      zAlvo(150 + Math.sin(B.t * 8) * 10, 4);
      B.giro += dt * (furioso() ? 2.1 : 1.6);
      B.tiroT -= dt;
      if (B.tiroT <= 0) {
        B.tiroT = furioso() ? 0.075 : 0.1;
        const bracos = furioso() ? 3 : 2;
        for (let k = 0; k < bracos; k++) cuspirBala(B.giro + k / bracos * 6.283, 230, 380);
        if (Math.random() < 0.35) sfx('cuspe', 0.35);
      }
      if (B.t >= 2.8) voltarPairar();
      break;
    }
    case 'furia': {
      zAlvo(170, 3);
      if (Math.random() < dt * 10) shake = Math.max(shake, 6);
      if (B.t >= 1.8) {
        for (let k = 0; k < 18; k++) cuspirBala(k / 18 * 6.283, 260, 400);
        sfx('cuspe', 1); voltarPairar();
      }
      break;
    }
    case 'morrendo': {
      B.rot += dt * (6 + B.t * 6);
      B.z = Math.max(0, 170 * (1 - B.t / 2.2));
      if (Math.random() < dt * 25) puffs.push({ x: B.x + (Math.random() - .5) * 120, y: B.y - B.z - 40 + (Math.random() - .5) * 80, vx: (Math.random() - .5) * 200, vy: -Math.random() * 150, t: 0, life: 0.4, star: Math.random() < 0.5, dust: true });
      if (B.t >= 2.2) {
        B.state = 'morto'; B.t = 0; B.rot = 0; shake = 30; sfx('pancada', 1);
        FIM.espera = 3;                                             // daqui a pouco: tela de vitória
        manchaAcido(B.x, B.y, 120);
        for (let k = 0; k < 30; k++) { const a = Math.random() * 6.28; puffs.push({ x: B.x, y: B.y - 20, vx: Math.cos(a) * 300, vy: Math.sin(a) * 180, t: 0, life: 0.6, dust: true }); }
        popups.push({ x: B.x, y: B.y - 180, t: 0, text: 'O MORCEGÃO CAIU!', big: true });
        if (window.itens) for (const s of [-1, 1]) itens.push({ tipo: 'vida', x: B.x + s * 90, y: B.y + 30, t: Math.random() * 6, avisoT: 0 });   // recompensa: 2 velas
      }
      break;
    }
  }
  if (B.state !== 'morto' && B.state !== 'morrendo') limitarChefe(B);
  // tiros do jogador
  if (!B.morto) for (const b of bullets) {
    if (b.dead) continue;
    if (Math.abs(b.x - B.x) < 88 && b.y > B.y - B.z - 100 && b.y < B.y - B.z + 50) {
      b.dead = true;
      const a = Math.atan2(b.vy, b.vx);
      for (let k = 0; k < 4; k++) puffs.push({ x: b.x, y: b.y, vx: Math.cos(a + Math.PI + (Math.random() - .5) * 1.4) * 140, vy: Math.sin(a + Math.PI + (Math.random() - .5) * 1.4) * 140, t: 0, life: 0.2, star: true });
      if (danoChefe(1, a)) sfx('morcego-dano', volChefe() * 0.8); else sfx('clang', 0.4);
    }
  }
  for (const r of aneis) { r.t += dt; if (r.t > 0.45) r.dead = true; }
  remove(aneis);
}

// pedras caindo, bolhas de ácido no ar e poças no chão
function manchaAcido(x, y, r) {
  const f = floorCanvas.getContext('2d');
  f.save(); f.translate(x, y); f.scale(1, 0.55);
  const gr = f.createRadialGradient(0, 0, 4, 0, 0, r); gr.addColorStop(0, 'rgba(60,90,20,0.75)'); gr.addColorStop(1, 'rgba(60,90,20,0)');
  f.fillStyle = gr; f.beginPath(); f.arc(0, 0, r, 0, 7); f.fill(); f.restore();
}
function updateAcido(dt) {
  for (const p of pedras) {
    p.t += dt;
    if (!p.caiu && p.t >= p.dur) {
      p.caiu = true; sfx('pedra', Math.max(0.2, 1 - Math.hypot(p.x - player.x, p.y - player.y) / 900));
      for (let k = 0; k < 8; k++) puffs.push({ x: p.x + (Math.random() - .5) * 20, y: p.y - 6, vx: (Math.random() - .5) * 160, vy: -Math.random() * 80, t: 0, life: 0.5, dust: true });
      if (player.hp > 0 && !player.invuln && Math.hypot(player.x - p.x, (player.y - p.y) * 1.3) < p.r + 22) hurtPlayer(p, 1);
    }
    if (p.t > p.dur + 4) p.dead = true;
  }
  remove(pedras);
  for (const gt of gotasAcido) {
    gt.t += dt;
    if (gt.t >= gt.dur) { gt.dead = true; pocas.push({ x: gt.x1, y: gt.y1, t: 0, life: furioso() ? 6 : 4.5, seed: Math.random() * 6 }); sfx('cuspe', 0.3); manchaAcido(gt.x1, gt.y1, 40);
      for (let k = 0; k < 6; k++) puffs.push({ x: gt.x1, y: gt.y1 - 4, vx: (Math.random() - .5) * 140, vy: -Math.random() * 90, t: 0, life: 0.35, star: true }); }
  }
  remove(gotasAcido);
  for (const p of pocas) {
    p.t += dt; if (p.t > p.life) p.dead = true;
    const r = 54 * Math.min(1, p.t / 0.3);
    if (player.hp > 0 && !player.invuln && p.t < p.life - 0.6 && Math.pow((player.x - p.x) / r, 2) + Math.pow((player.y - p.y) / (r * 0.55), 2) < 1) hurtPlayer(p, 1);
    if (Math.random() < dt * 3) puffs.push({ x: p.x + (Math.random() - .5) * r, y: p.y + (Math.random() - .5) * r * 0.4, vx: 0, vy: -30, t: 0, life: 0.5, dust: true });
  }
  remove(pocas);
}

// ---------- desenho ----------
function misturaCor(a, b, k) {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * k)).join(',')})`;
}
const CHC = { cont: '#0d0907', luva: '#efe6cf', acido: '#8fd14f', acidoEsc: '#4f8a1f' };

function chefeDrawItems() {
  const it = [];
  const CHAO = -1e9;                                  // marcas no chão: por baixo de tudo
  for (const p of pocas) it.push({ y: CHAO + p.y, f: () => desenharPoca(p) });
  for (const r of aneis) it.push({ y: CHAO + r.y, f: () => { const k = r.t / 0.45; g.save(); g.globalAlpha = 1 - k; g.strokeStyle = '#efe3c4'; g.lineWidth = 10 * (1 - k) + 2; g.beginPath(); g.ellipse(r.x, r.y, 160 * k + 20, (160 * k + 20) * 0.55, 0, 0, 7); g.stroke(); g.restore(); } });
  for (const p of pedras) {
    if (p.t < 0) continue;
    if (!p.caiu) it.push({ y: CHAO + p.y, f: () => { const k = p.t / p.dur; g.fillStyle = `rgba(0,0,0,${0.15 + 0.35 * k})`; g.beginPath(); g.ellipse(p.x, p.y, (p.r + 6) * (0.4 + 0.8 * k), (p.r + 6) * 0.5 * (0.4 + 0.8 * k), 0, 0, 7); g.fill();
      g.strokeStyle = `rgba(220,60,40,${0.3 + 0.5 * k})`; g.lineWidth = 2; g.stroke(); } });
    it.push({ y: p.y, f: () => desenharPedra(p) });
  }
  for (const gt of gotasAcido) it.push({ y: gt.y0 + (gt.y1 - gt.y0) * (gt.t / gt.dur), f: () => desenharGota(gt) });
  const B = CHEFE;
  if (B.ativo) {
    if (B.state === 'investida_prep' || (B.state === 'sobe') || B.state === 'cai') it.push({ y: CHAO + B.y, f: () => desenharAviso(B) });
    it.push({ y: B.state === 'morto' ? B.y - 60 : B.y, f: () => desenharMorcego(B) });
  }
  return it;
}
function desenharAviso(B) {
  g.save();
  const pul = 0.5 + 0.5 * Math.sin(performance.now() / 70);
  if (B.state === 'investida_prep') {
    g.strokeStyle = `rgba(220,50,40,${0.35 + 0.35 * pul})`; g.lineWidth = 10; g.setLineDash([22, 14]);
    g.beginPath(); g.moveTo(B.x, B.y); g.lineTo(B.x + Math.cos(B.ang) * 900, B.y + Math.sin(B.ang) * 900); g.stroke();
  } else {
    g.fillStyle = `rgba(220,50,40,${0.12 + 0.12 * pul})`; g.strokeStyle = `rgba(220,50,40,${0.5 + 0.4 * pul})`; g.lineWidth = 4; g.setLineDash([16, 10]);
    g.beginPath(); g.ellipse(B.x, B.y, 150, 82, 0, 0, 7); g.fill(); g.stroke();
  }
  g.restore();
}
function desenharPoca(p) {
  const r = 54 * Math.min(1, p.t / 0.3), a = Math.min(1, (p.life - p.t) / 0.8);
  g.save(); g.globalAlpha = a;
  g.fillStyle = 'rgba(120,200,60,0.55)'; g.strokeStyle = '#2f5a10'; g.lineWidth = 3;
  g.beginPath();
  for (let k = 0; k <= 16; k++) { const ang = k / 16 * 6.283, rr = r * (0.85 + 0.15 * Math.sin(ang * 3 + p.seed + p.t * 2)); g[k ? 'lineTo' : 'moveTo'](p.x + Math.cos(ang) * rr, p.y + Math.sin(ang) * rr * 0.55); }
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = 'rgba(220,255,160,0.6)';
  for (let k = 0; k < 3; k++) { const ph = (p.t * 1.5 + k / 3) % 1; g.beginPath(); g.arc(p.x + Math.cos(p.seed + k * 2) * r * 0.5, p.y + Math.sin(p.seed + k * 2) * r * 0.25, 3 + ph * 4, 0, 7); g.fill(); }   // bolhas
  g.restore();
}
function desenharPedra(p) {
  const z = p.caiu ? 0 : Math.pow(1 - Math.max(0, p.t) / p.dur, 2) * 650, a = p.caiu ? Math.min(1, (p.dur + 4 - p.t) / 1) : 1;
  g.save(); g.globalAlpha = a; g.translate(p.x, p.y - z - p.r * 0.6);
  g.fillStyle = '#6d655e'; g.strokeStyle = CHC.cont; g.lineWidth = 3;
  g.beginPath();
  for (let k = 0; k < 7; k++) { const ang = k / 7 * 6.283 + p.forma, rr = p.r * (0.8 + 0.25 * Math.sin(p.forma * 3 + k * 1.7)); g[k ? 'lineTo' : 'moveTo'](Math.cos(ang) * rr, Math.sin(ang) * rr * 0.8); }
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,240,210,0.25)'; g.beginPath(); g.ellipse(-p.r * 0.3, -p.r * 0.3, p.r * 0.35, p.r * 0.2, -0.4, 0, 7); g.fill();
  g.restore();
}
function desenharGota(gt) {
  const k = gt.t / gt.dur, x = gt.x0 + (gt.x1 - gt.x0) * k, y = gt.y0 + (gt.y1 - gt.y0) * k, z = gt.z0 * (1 - k) + 260 * 4 * k * (1 - k);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y, 10, 4, 0, 0, 7); g.fill();
  g.fillStyle = CHC.acido; g.strokeStyle = CHC.cont; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y - z, 11, 13, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,220,0.7)'; g.beginPath(); g.arc(x - 3, y - z - 4, 3, 0, 7); g.fill();
}

function desenharMorcego(B) {
  const corpo = misturaCor('#3b2f45', '#8c1f1c', B.red), membrana = misturaCor('#2a2030', '#5e1210', B.red);
  const flash = B.hitT > 0, sx = B.x, sy = B.y - B.z - 70, ol = Math.max(-1, Math.min(1, (player.x - B.x) / 200));
  // sombra
  g.fillStyle = `rgba(0,0,0,${0.4 * Math.max(0.3, 1 - B.z / 500)})`; g.beginPath(); g.ellipse(B.x, B.y, 110 * Math.max(0.4, 1 - B.z / 700), 26, 0, 0, 7); g.fill();
  g.save(); g.translate(sx, sy); g.lineJoin = 'round'; g.lineCap = 'round';
  if (B.state === 'morrendo') g.rotate(Math.sin(B.rot) * 0.6);
  if (B.state === 'morto') {                                      // caído de barriga pra cima, asas abertas no chão
    g.translate(0, 70); g.scale(1, 0.55);
    for (const s of [-1, 1]) { g.fillStyle = membrana; g.strokeStyle = CHC.cont; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(s * 220, -30); g.quadraticCurveTo(s * 180, 30, s * 140, 20); g.quadraticCurveTo(s * 100, 50, s * 60, 30); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = corpo; g.beginPath(); g.ellipse(0, 0, 70, 60, 0, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = CHC.cont; g.lineWidth = 5;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 22 - 9, -20); g.lineTo(s * 22 + 9, -2); g.moveTo(s * 22 + 9, -20); g.lineTo(s * 22 - 9, -2); g.stroke(); }
    g.restore(); return;
  }
  const f = Math.sin(B.flap), abre = B.state === 'cuspir_prep' || B.state === 'gira' || B.state === 'furia' ? 1 : B.state === 'pos_cuspe' ? 0.6 : 0;
  // asas
  for (const s of [-1, 1]) {
    const ox = s * 46, oy = -6;
    const pulso = { x: s * 150, y: -80 - f * 55 }, ponta = { x: s * 250, y: -20 - f * 80 };
    const d1 = { x: s * 210, y: 40 - f * 40 }, d2 = { x: s * 150, y: 52 - f * 22 }, d3 = { x: s * 90, y: 42 - f * 8 };
    g.fillStyle = flash ? '#f3ead2' : membrana; g.strokeStyle = CHC.cont; g.lineWidth = 5;
    g.beginPath(); g.moveTo(ox, oy - 20); g.quadraticCurveTo(s * 100, -90 - f * 40, pulso.x, pulso.y); g.lineTo(ponta.x, ponta.y);
    g.quadraticCurveTo((ponta.x + d1.x) / 2 - s * 6, (ponta.y + d1.y) / 2 + 22, d1.x, d1.y);
    g.quadraticCurveTo((d1.x + d2.x) / 2, (d1.y + d2.y) / 2 + 26, d2.x, d2.y);
    g.quadraticCurveTo((d2.x + d3.x) / 2, (d2.y + d3.y) / 2 + 26, d3.x, d3.y);
    g.quadraticCurveTo(s * 60, 40, ox, oy + 30); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = CHC.cont; g.lineWidth = 4;                                    // ossinhos dos dedos
    for (const d of [ponta, d1, d2]) { g.beginPath(); g.moveTo(pulso.x, pulso.y); g.lineTo(d.x, d.y); g.stroke(); }
    g.beginPath(); g.moveTo(pulso.x, pulso.y); g.lineTo(d3.x, d3.y); g.stroke();
    g.fillStyle = CHC.luva; g.lineWidth = 3;                                      // luva branca no "polegar"
    g.beginPath(); g.ellipse(pulso.x, pulso.y - 6, 11, 12, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(pulso.x + s * 8, pulso.y - 14, 5, 7, s * 0.5, 0, 7); g.fill(); g.stroke();
  }
  // pernas de mangueira penduradas
  for (const s of [-1, 1]) {
    const bal = Math.sin(B.flap * 0.5 + s) * 8;
    g.strokeStyle = CHC.cont; g.lineWidth = 8; g.beginPath(); g.moveTo(s * 20, 52); g.quadraticCurveTo(s * 30 + bal, 75, s * 22 + bal, 96); g.stroke();
    g.lineWidth = 3; g.beginPath(); for (const k of [-1, 0, 1]) { g.moveTo(s * 22 + bal, 96); g.lineTo(s * 22 + bal + k * 7, 106); } g.stroke();
  }
  // orelhas
  for (const s of [-1, 1]) {
    const tr = Math.sin(B.t * 2 + s) * 4;
    g.fillStyle = flash ? '#f3ead2' : corpo; g.strokeStyle = CHC.cont; g.lineWidth = 5;
    g.beginPath(); g.moveTo(s * 14, -44); g.quadraticCurveTo(s * 40, -120, s * 58 + tr, -136); g.quadraticCurveTo(s * 70, -80, s * 56, -32); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = misturaCor('#c77a8a', '#e05a40', B.red); g.beginPath(); g.moveTo(s * 26, -48); g.quadraticCurveTo(s * 42, -104, s * 54 + tr, -116); g.quadraticCurveTo(s * 58, -76, s * 48, -44); g.closePath(); g.fill();
  }
  // corpo-cabeça (uma bolota peluda)
  g.fillStyle = flash ? '#f3ead2' : corpo; g.strokeStyle = CHC.cont; g.lineWidth = 6;
  g.beginPath(); g.ellipse(0, 0, 66, 62, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = 'rgba(0,0,0,0.25)'; for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(k * 12 - 8, -60); g.lineTo(k * 12, -74); g.lineTo(k * 12 + 8, -60); g.fill(); }   // topete
  g.fillStyle = 'rgba(255,240,220,0.14)'; g.beginPath(); g.ellipse(-26, -26, 18, 10, -0.6, 0, 7); g.fill();
  // olhos de torta (vermelhos quando furioso)
  for (const s of [-1, 1]) {
    const ex = s * 24 + ol * 4, ey = -18;
    g.fillStyle = B.red > 0.5 ? '#ffd36a' : '#f3ead2'; g.strokeStyle = CHC.cont; g.lineWidth = 4;
    g.beginPath(); g.ellipse(ex, ey, 17, 21, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = B.red > 0.5 ? '#b01810' : CHC.cont; g.beginPath(); g.ellipse(ex + ol * 5, ey + 3, 8, 12, 0, 0, 7); g.fill();
    g.fillStyle = B.red > 0.5 ? '#ffd36a' : '#f3ead2'; g.beginPath(); g.moveTo(ex + ol * 5, ey + 3); g.arc(ex + ol * 5, ey + 3, 9, -1.3, -0.6); g.closePath(); g.fill();
    g.strokeStyle = CHC.cont; g.lineWidth = 5; g.beginPath(); g.moveTo(ex - s * 16, ey - 26 + B.red * 6); g.lineTo(ex + s * 12, ey - 22 - B.red * 4); g.stroke();   // sobrancelha brava
  }
  // boca: sorrisão com presas pingando ácido (abre para cuspir)
  const bh = 10 + abre * 26;
  g.fillStyle = '#3a0a0a'; g.strokeStyle = CHC.cont; g.lineWidth = 5;
  g.beginPath(); g.moveTo(-40, 14); g.quadraticCurveTo(0, 14 + bh * 2.2, 40, 14); g.quadraticCurveTo(0, 20 + bh * 0.4, -40, 14); g.closePath(); g.fill(); g.stroke();
  if (abre > 0) { g.save(); g.globalCompositeOperation = 'lighter'; const lg = g.createRadialGradient(0, 24 + bh * 0.6, 2, 0, 24 + bh * 0.6, 40); lg.addColorStop(0, 'rgba(150,240,80,0.7)'); lg.addColorStop(1, 'rgba(150,240,80,0)'); g.fillStyle = lg; g.fillRect(-40, 0, 80, 80); g.restore(); }
  g.fillStyle = '#f3ead2'; g.lineWidth = 3;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 20, 17); g.lineTo(s * 12, 17); g.lineTo(s * 16, 36 + abre * 6); g.closePath(); g.fill(); g.stroke(); }
  // baba de ácido escorrendo dos cantos
  const tt = performance.now() / 1000;
  for (const s of [-1, 1]) {
    const ph = (tt * 0.8 + (s > 0 ? 0.5 : 0)) % 1, len = 10 + ph * 26;
    g.fillStyle = CHC.acido; g.strokeStyle = CHC.cont; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(s * 34 - 4, 18); g.quadraticCurveTo(s * 34, 18 + len, s * 34 + 4, 18); g.fill(); g.stroke();
    if (ph > 0.75) { g.beginPath(); g.arc(s * 34, 22 + len + (ph - 0.75) * 120, 4, 0, 7); g.fill(); g.stroke(); }
  }
  g.restore();
}

// barras de vida (uma sobre a outra) e o cartão de apresentação
function drawChefeHud() {
  const B = CHEFE;
  if (FIM.on) drawFim();
  if (!B.ativo || B.state === 'morto') return;
  const w = 520, x = W / 2 - w / 2, y1 = H - 66, y2 = H - 44, h = 15;          // embaixo da tela
  g.save(); g.textAlign = 'center'; g.lineJoin = 'round';
  g.font = 'bold 22px Georgia'; g.lineWidth = 5; g.strokeStyle = CHC.cont;
  g.strokeText('O MORCEGÃO', W / 2, H - 78); g.fillStyle = B.red > 0.5 ? '#ff8a6a' : '#f3e7c8'; g.fillText('O MORCEGÃO', W / 2, H - 78);
  const barra = (y, vis, hp, cor) => {
    g.fillStyle = 'rgba(13,9,7,0.85)'; g.fillRect(x - 4, y - 4, w + 8, h + 8);
    g.fillStyle = '#2a1f1a'; g.fillRect(x, y, w, h);
    g.fillStyle = '#f3ead2'; g.fillRect(x, y, w * vis / CH_HP, h);                // o que acabou de perder (some devagar)
    g.fillStyle = cor; g.fillRect(x, y, w * hp / CH_HP, h);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x, y + 2, w * hp / CH_HP, 3);
    g.strokeStyle = '#c9a44c'; g.lineWidth = 2; g.strokeRect(x - 4, y - 4, w + 8, h + 8);
  };
  barra(y1, B.vis1, B.hp1, '#8fd14f');                                          // 1ª barra: verde ácido
  barra(y2, B.vis2, B.hp2, '#c8322a');                                          // 2ª barra: vermelha (a da fúria)
  g.restore();
  if (B.titulo > 0) {
    const a = Math.min(1, B.titulo / 0.5, (3 - B.titulo) / 0.4);
    g.save(); g.globalAlpha = Math.max(0, a); g.textAlign = 'center';
    g.font = 'bold 72px Georgia'; g.lineWidth = 10; g.strokeStyle = CHC.cont; g.strokeText('O MORCEGÃO', W / 2, H / 2 + 120);
    g.fillStyle = '#8fd14f'; g.fillText('O MORCEGÃO', W / 2, H / 2 + 120);
    g.font = 'bold 26px Georgia'; g.lineWidth = 6; g.strokeText('o cuspidor de ácido do porão', W / 2, H / 2 + 162);
    g.fillStyle = '#f3e7c8'; g.fillText('o cuspidor de ácido do porão', W / 2, H / 2 + 162);
    g.restore();
  }
}

// ---------- fim de jogo: matou o Morcegão ----------
const FIM = { on: false, t: 0, espera: -1, tempo: 0, kills: 0 };
window.FIM = FIM;
function updateFim(dt) {
  if (FIM.espera > 0 && (FIM.espera -= dt) <= 0) {
    Object.assign(FIM, { on: true, t: 0, tempo: window.DIAM ? DIAM.tempo || 0 : 0, kills: (window.DIAM ? DIAM.kills : 0) + sala.kills });
    sfx('diamante'); sfx('porta-abrir');
  }
  if (FIM.on) FIM.t += dt;
}
function drawFim() {
  const t = FIM.t, a = Math.min(1, t / 0.8);
  g.save();
  g.fillStyle = `rgba(8,5,3,${0.82 * a})`; g.fillRect(0, 0, W, H);
  g.globalAlpha = a; g.textAlign = 'center'; g.lineJoin = 'round';
  // raios girando atrás do título
  g.save(); g.translate(W / 2, 200); g.rotate(t * 0.25);
  for (let k = 0; k < 16; k++) { g.rotate(Math.PI / 8); g.fillStyle = k % 2 ? 'rgba(201,164,76,0.10)' : 'rgba(201,164,76,0.04)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-60, -520); g.lineTo(60, -520); g.closePath(); g.fill(); }
  g.restore();
  const pulo = Math.max(0, 1 - t / 0.6), esc = 1 + pulo * 0.6;
  g.save(); g.translate(W / 2, 200); g.scale(esc, esc);
  g.font = 'bold 92px Georgia'; g.lineWidth = 14; g.strokeStyle = '#0d0907'; g.strokeText('VOCÊ VENCEU!', 0, 0);
  g.fillStyle = '#ffd36a'; g.fillText('VOCÊ VENCEU!', 0, 0);
  g.restore();
  g.font = 'bold 26px Georgia'; g.lineWidth = 6; g.strokeStyle = '#0d0907';
  const sub = 'O MORCEGÃO caiu — fim da fase de teste';
  g.strokeText(sub, W / 2, 252); g.fillStyle = '#f3e7c8'; g.fillText(sub, W / 2, 252);
  // os 7 diamantes
  const f = window.dadosFase ? dadosFase(0) : { diamantes: 7 }, n = f.diamantes, pegos = window.DIAM ? DIAM.pegos : new Set();
  for (let k = 0; k < n; k++) {
    const x = W / 2 + (k - (n - 1) / 2) * 70, y = 340 + Math.sin(t * 2 + k) * 4;
    if (window.desenharDiamante) desenharDiamante(g, x, y, 1.6, pegos.has(k) ? DIAM_CORES[k].cor : null, pegos.has(k) ? Math.cos(t * 2 + k) : 1);
  }
  const mm = Math.floor(FIM.tempo / 60), ss = String(Math.floor(FIM.tempo % 60)).padStart(2, '0');
  const linhas = [['DIAMANTES', pegos.size + ' / ' + n], ['INIMIGOS DERROTADOS', String(FIM.kills)], ['TEMPO', mm + ':' + ss]];
  g.font = 'bold 28px Georgia';
  linhas.forEach(([rot, val], i) => {
    const y = 420 + i * 44;
    g.textAlign = 'right'; g.strokeText(rot, W / 2 - 20, y); g.fillStyle = '#c9a44c'; g.fillText(rot, W / 2 - 20, y);
    g.textAlign = 'left'; g.strokeText(val, W / 2 + 20, y); g.fillStyle = '#f3e7c8'; g.fillText(val, W / 2 + 20, y);
  });
  if (t > 1.2 && Math.sin(t * 5) > -0.3) {
    g.textAlign = 'center'; g.font = 'bold 24px Georgia';
    const txt = window.TOQUE && TOQUE.ativo ? 'toque na tela para jogar de novo' : 'clique ou aperte ENTER para jogar de novo';
    g.strokeText(txt, W / 2, H - 70); g.fillStyle = '#ffd36a'; g.fillText(txt, W / 2, H - 70);
  }
  g.restore();
}
const jogarDeNovo = () => { if (FIM.on && FIM.t > 1.2) location.reload(); };
addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE' || e.code === 'NumpadEnter') jogarDeNovo(); });
addEventListener('pointerdown', jogarDeNovo);
addEventListener('touchstart', jogarDeNovo);

// tecla 7: pula para a sala do chefe (teste)
addEventListener('keydown', e => {
  if ((e.code !== 'Digit7' && e.code !== 'Numpad7') || e.repeat || sala.fase !== 'jogo') return;
  if (!player.hasGun) { pickup.taken = true; player.hasGun = true; player.ammo = MAG; G.pickupSpawned = true; }
  sala.n = CH_SALA - 1; sala.fase = 'saindo'; sala.fade = 0;
});
