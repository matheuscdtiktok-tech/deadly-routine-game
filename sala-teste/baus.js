// DEADLY ROUTINE — baús, emboscadas, portas de diamante e o MÍMICO (tudo desenhado em código; provisório).
// · Baú: no máximo um por sala (e nem toda sala tem). Chegue perto e aperte E (no celular, o botão ABRIR).
//   Dentro: velas de vida e granadas que pulam para fora.
// · Emboscada: alguns baús ficam acorrentados numa câmara vazia. Quando o jogador entra nela, grades de ferro
//   sobem nas passagens e aparece uma horda de 2 a 4 inimigos. O baú só destranca quando todos morrem.
// · Porta de diamante: em algumas salas, uma porta de pedra na parede tem o ícone de UM diamante (uma cor).
//   Ela só abre (E) se o jogador já pegou aquele diamante. Atrás dela: uma salinha secreta, sem inimigos
//   nem armadilhas, sempre com um baú dourado cheio. Ela não conta como sala da fase.
// · Mímico (10% dos baús comuns): parece um baú igualzinho; ao abrir, ele se levanta — um monstro alto de
//   pernas e braços de mangueira, luvas brancas, a tampa vira bocarra com dentes e língua. Ataca corpo a corpo
//   (vem andando, se encolhe e dá um bote mordendo). Conta como inimigo da sala; morto, larga o que guardava.
'use strict';

const baus = [], mimicos = [], grades = [];
window.mimicos = mimicos;
const EMB = { estado: 'nada', cam: -1, horda: [], fila: [], spawnT: 0, bau: null };
window.EMB = EMB;
const MM_HP = 14, MM_VEL = 135, MM_BOTE = 600, MM_ALCANCE = 66;
const BC = { cont: '#0d0907', madeira: '#8a5a2e', madeiraEsc: '#6a4222', ferro: '#3b3a40', ferroClaro: '#6a6870', ouro: '#d9b046', ouroEsc: '#9a7420',
  boca: '#3a0a0c', lingua: '#d2486a', dente: '#f3ead2', luva: '#f6f0e0' };

// ---------- sorteio (salas.js chama) ----------
// antes de cavar a sala: ela terá porta de diamante? devolve a cor exigida (de um diamante de uma sala anterior) ou null
function planoSegredo(n) {
  if (n < 2 || (window.CH_SALA && n >= CH_SALA) || !window.faseDaSala || Math.random() > 0.38) return null;
  const { i, k } = faseDaSala(n);
  if (i !== DIAM.fase) iniciarFase(i);
  const antes = [];
  for (let s = 0; s < k; s++) antes.push(...(DIAM.plano[s] || []));
  return antes.length ? pick(antes) : null;
}

function sortearBaus(n) {
  baus.length = 0; mimicos.length = 0; grades.length = 0;
  Object.assign(EMB, { estado: 'nada', cam: -1, horda: [], fila: [], spawnT: 0, bau: null });
  if (!MAPA.ok) return;
  const sg = MAPA.segredo;
  if (sg) { const s = sg.sala; porBau((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2 + 30, { segredo: true }); }   // a salinha sempre tem baú
  if (window.CH_SALA && n >= CH_SALA) return;
  if (Math.random() > (n === 1 ? 0.35 : 0.6)) return;               // nem toda sala tem baú
  const emb = n >= 2 && Math.random() < 0.4;
  const mimico = !emb && Math.random() < 0.1;                       // 10% de chance: é um mímico
  const host = sg ? camaraDe(sg.x, sg.y + 20) : -1;
  const cams = MAPA.camaras.map((_, i) => i).filter(i => i !== MAPA.ent && i !== MAPA.arena && (!emb || (i !== MAPA.sai && i !== host)));
  const p = lugarBau(cams, emb);
  if (!p) return;
  const b = porBau(p.x, p.y, { emboscada: emb, mimico, cam: p.cam });
  if (emb) { MAPA.semInimigos = p.cam; Object.assign(EMB, { estado: 'armada', cam: p.cam, bau: b }); b.travado = true; }
}

// um lugar para o baú: chão livre com folga em volta, alcançável, longe da chegada, das portas, itens e armadilhas
function lugarBau(cams, noMeio) {
  const d = bfs(celula(sala.inicio.x, sala.inicio.y)), cand = [];
  const longeDe = (x, y, lista, r) => !lista.some(o => Math.hypot(o.x - x, o.y - y) < r);
  const sg = MAPA.segredo;
  for (let i = 0; i < d.length; i++) {
    if (d[i] < 0) continue;
    const c = i % NAV.c, r = (i - c) / NAV.c, p = centro(i);
    const cam = camaraDe(p.x, p.y);
    if (!cams.includes(cam)) continue;
    let ok = true;
    for (let rr = r - 2; rr <= r + 2 && ok; rr++) for (let cc = c - 2; cc <= c + 2; cc++) if (rr < 0 || cc < 0 || rr >= NAV.r || cc >= NAV.c || NAV.bloq[rr * NAV.c + cc]) { ok = false; break; }
    if (!ok) continue;
    if (Math.hypot(p.x - sala.inicio.x, p.y - sala.inicio.y) < 320) continue;
    if (Math.hypot(p.x - DOOR.x, p.y - DOOR.y) < 170) continue;
    if (sg && Math.hypot(p.x - sg.x, p.y - sg.y) < 170) continue;
    if (sala.n === 1 && Math.hypot(p.x - pickup.x, p.y - pickup.y) < 160) continue;
    if (!longeDe(p.x, p.y, typeof itens !== 'undefined' ? itens : [], 110) || !longeDe(p.x, p.y, (window.DIAM && DIAM.noChao) || [], 130)) continue;
    if (typeof espinhos !== 'undefined' && !longeDe(p.x, p.y, espinhos.flatMap(e => e.placas.map(q => ({ x: q.x + CEL / 2, y: q.y + CEL / 2 }))), 130)) continue;
    if (typeof serras !== 'undefined' && serras.some(s => distSeg(p.x, p.y, s.x0, s.y0, s.x1, s.y1) < 110)) continue;
    const cm = MAPA.camaras[cam];
    cand.push({ x: p.x, y: p.y + 10, cam, meio: Math.hypot(p.x - (cm.x0 + cm.x1) / 2, p.y - (cm.y0 + cm.y1) / 2) });
  }
  if (!cand.length) return null;
  if (noMeio) { cand.sort((a, b) => a.meio - b.meio); return pick(cand.slice(0, 6)); }
  return pick(cand);
}
function distSeg(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, k = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l));
  return Math.hypot(px - ax - vx * k, py - ay - vy * k);
}

function porBau(x, y, op) {
  const o = { x0: x - 31, y0: y - 26, x1: x + 31, y1: y, tipo: 'bau', h: 0, semImg: true };
  const b = Object.assign({ x, y, o, aberto: false, k: 0, t: Math.random() * 6, travado: false, tremeT: 4 + Math.random() * 4 }, op);
  o.bau = b; obst.push(o); montarGrade();
  baus.push(b);
  return b;
}
function tirarObst(o) { const i = obst.indexOf(o); if (i >= 0) { obst.splice(i, 1); montarGrade(); } }

// ---------- usar (E) ----------
// o que está ao alcance do jogador agora: um baú fechado ou a porta de diamante
function usavelPerto() {
  if (player.hp <= 0 || sala.fase !== 'jogo' || (window.FIM && FIM.on)) return null;
  for (const b of baus) {
    if (b.aberto) continue;
    if (Math.hypot(player.x - b.x, (player.y - b.y - 10) * 1.25) < 92) return { tipo: 'bau', b };
  }
  const sg = MAPA.segredo;
  if (sg && !sg.aberto && Math.abs(player.x - sg.x) < 74 && player.y - sg.y > -10 && player.y - sg.y < 96) return { tipo: 'porta', sg };
  return null;
}
window.usavelPerto = usavelPerto;
function usar() {
  const u = usavelPerto(); if (!u) return;
  if (u.tipo === 'bau') {
    const b = u.b;
    if (b.travado) {
      sfx('trancado'); b.tremeT = 0; b.sacode = 0.3;
      popups.push({ x: b.x, y: b.y - 90, t: 0, text: EMB.estado === 'luta' ? 'trancado! derrote todos' : 'trancado…' });
      return;
    }
    if (b.mimico) revelarMimico(b); else abrirBau(b);
  } else {
    const sg = u.sg, cor = DIAM_CORES[sg.cor];
    if (DIAM.pegos.has(sg.cor)) abrirPortaDiamante(sg);
    else {
      sfx('trancado'); sg.sacode = 0.3;
      popups.push({ x: sg.x, y: sg.y - 130, t: 0, text: 'precisa do diamante ' + cor.nome.toUpperCase() });
    }
  }
}
window.usar = usar;
addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && !(window.MENU && MENU.aberto)) usar(); });

function abrirBau(b) {
  b.aberto = true; b.k = 0; sfx('bau');
  const loot = b.segredo ? ['vida', 'granada', 'vida', 'granada'] : b.emboscada ? ['vida', 'granada', pick(['vida', 'granada'])]
    : Math.random() < 0.55 ? [pick(['vida', 'granada'])] : ['vida', 'granada'];
  loot.forEach((tipo, i) => {
    const a = (i - (loot.length - 1) / 2) * 0.55;
    itens.push({ tipo, x: b.x + Math.sin(a) * 70, y: b.y + 38 + Math.cos(a) * 22, t: Math.random() * 6, avisoT: 0.6 });
  });
  popups.push({ x: b.x, y: b.y - 110, t: 0, text: b.segredo ? 'TESOURO!' : 'BAÚ!', big: true });
  for (let k = 0; k < 18; k++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2; puffs.push({ x: b.x, y: b.y - 40, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, t: 0, life: 0.5, star: true }); }
  flashes.push({ x: b.x, y: b.y - 50, a: 0, t: 0, life: 0.18, seed: Math.random() * 6.28 });
}

function abrirPortaDiamante(sg) {
  sg.aberto = true; sg.k = 0; sfx('diamante'); sfx('porta-abrir');
  tirarObst(sg.porta); montarMinimapa();
  popups.push({ x: sg.x, y: sg.y - 150, t: 0, text: 'a porta de diamante se abriu!', big: true });
  for (let k = 0; k < 16; k++) { const a = k / 16 * 6.28; puffs.push({ x: sg.x, y: sg.y - 122, vx: Math.cos(a) * 180, vy: Math.sin(a) * 140, t: 0, life: 0.45, star: true }); }
}

// ---------- emboscada ----------
function iniciarEmboscada() {
  const cm = MAPA.camaras[EMB.cam]; if (!cm) return;
  EMB.estado = 'luta';
  const S = (c, r) => c < 0 || r < 0 || c >= MAPA.cols || r >= MAPA.rows ? 1 : MAPA.sol[r * MAPA.cols + c];
  // passagens na borda da câmara: cada trecho de chão vira uma grade
  const trechos = [];
  const varre = (fixo, de, ate, horiz) => {
    let ini = -1;
    for (let k = de; k <= ate; k++) {
      const livre = k < ate && (horiz ? !S(k, fixo) : !S(fixo, k));
      if (livre && ini < 0) ini = k;
      if (!livre && ini >= 0) { trechos.push(horiz ? { c0: ini, c1: k, r0: fixo, r1: fixo + 1, horiz } : { c0: fixo, c1: fixo + 1, r0: ini, r1: k, horiz }); ini = -1; }
    }
  };
  varre(cm.r0 - 1, cm.c0, cm.c1, true); varre(cm.r1, cm.c0, cm.c1, true);
  varre(cm.c0 - 1, cm.r0, cm.r1, false); varre(cm.c1, cm.r0, cm.r1, false);
  for (const tr of trechos) {
    const o = { x0: ROOM.x + tr.c0 * CEL, y0: ROOM.y + tr.r0 * CEL, x1: ROOM.x + tr.c1 * CEL, y1: ROOM.y + tr.r1 * CEL, tipo: 'grade', h: 0, semImg: true };
    if (MAPA.segredo && !MAPA.segredo.aberto) { const p = MAPA.segredo.porta; if (o.x0 < p.x1 && o.x1 > p.x0 && o.y0 < p.y1 && o.y1 > p.y0) continue; }
    obst.push(o); grades.push({ o, horiz: tr.horiz, k: 0, sobe: true });
  }
  montarGrade(); NAV.pc = -1;
  const n = ri(2, 4), tipos = [];
  for (let k = 0; k < n; k++) { const s = Math.random(); tipos.push(s < 0.5 ? 'g' : s < 0.75 ? 'b' : 'r'); }
  EMB.fila = tipos; EMB.horda = []; EMB.spawnT = 0.7;
  sfx('porta-bater'); sfx('grade'); shake = 14;
  popups.push({ x: player.x, y: player.y - 200, t: 0, text: 'EMBOSCADA!', big: true });
}
function vivoH(h) { return h.arr.includes(h.e) && !(h.e.dead || h.e.morto || isDown(h.e)); }
function terminarEmboscada() {
  EMB.estado = 'livre';
  for (const gr of grades) { gr.sobe = false; tirarObst(gr.o); }
  NAV.pc = -1;
  if (EMB.bau) EMB.bau.travado = false;
  sfx('grade'); sfx('porta-abrir');
  const b = EMB.bau;
  popups.push({ x: b ? b.x : player.x, y: (b ? b.y : player.y) - 120, t: 0, text: 'o baú destrancou!', big: true });
}
function updateEmboscada(dt) {
  if (EMB.estado === 'armada' && sala.fase === 'jogo' && player.hp > 0) {
    const cm = MAPA.camaras[EMB.cam];
    if (cm && player.x > cm.x0 + 40 && player.x < cm.x1 - 40 && player.y > cm.y0 + 50 && player.y < cm.y1 - 30) iniciarEmboscada();
  }
  if (EMB.estado === 'luta') {
    if (EMB.fila.length && (EMB.spawnT -= dt) <= 0) {
      const t = EMB.fila.shift();
      const arr = t === 'b' && window.spawnBomba ? bombas : t === 'r' && window.spawnRadio ? radios : grinners, n0 = arr.length;
      sala.lugarCam = EMB.cam;
      if (arr === grinners) spawnGrinner(); else if (arr === bombas) spawnBomba(); else spawnRadio();
      sala.lugarCam = null;
      if (arr.length > n0) { const e = arr[arr.length - 1]; e.dorme = false; EMB.horda.push({ e, arr }); }
      EMB.spawnT = 0.45;
    }
    if (!EMB.fila.length && EMB.horda.length && !EMB.horda.some(vivoH)) terminarEmboscada();
  }
  for (const gr of grades) gr.k = gr.sobe ? Math.min(1, gr.k + dt / 0.25) : Math.max(0, gr.k - dt / 0.5);
  for (let i = grades.length - 1; i >= 0; i--) if (!grades[i].sobe && grades[i].k <= 0) grades.splice(i, 1);
}

// o jogador morreu: a emboscada se desfaz (grades abaixam, a horda some) e arma de novo
function bausReviver() {
  if (EMB.estado === 'luta') {
    sala.fila = sala.fila.filter(q => q.c !== EMB.cam);
    for (const gr of grades) tirarObst(gr.o);
    grades.length = 0;
    Object.assign(EMB, { estado: 'armada', horda: [], fila: [] });
  }
  for (const m of mimicos) if (!isDown(m)) { m.state = 'anda'; m.t = 0; m.cd = 2; }
}

// ---------- mímico ----------
function revelarMimico(b) {
  tirarObst(b.o); baus.splice(baus.indexOf(b), 1);
  const m = { x: b.x, y: b.y - 4, state: 'revela', t: 0, hp: MM_HP, hitT: 0, kx: 0, ky: 0, face: player.x >= b.x ? 1 : -1, cd: 0.6, passo: 0, alvo: 0, mordeu: false, boca: 0 };
  mimicos.push(m); sala.spawned++;
  sfx('mimico'); shake = 16;
  popups.push({ x: b.x, y: b.y - 190, t: 0, text: 'É UM MÍMICO!', big: true });
  const a = Math.atan2(player.y - b.y, player.x - b.x); player.vx += Math.cos(a) * 420; player.vy += Math.sin(a) * 420;   // susto: empurra o jogador
  for (let k = 0; k < 14; k++) puffs.push({ x: b.x + (Math.random() - .5) * 60, y: b.y - 20, vx: (Math.random() - .5) * 200, vy: -Math.random() * 120, t: 0, life: 0.5, dust: true });
}
function mimicoVivo() { return mimicos.some(m => !isDown(m)); }
window.mimicoVivo = mimicoVivo;
function danoMimico(m, n, a) {
  if (isDown(m)) return;
  m.hp -= n; m.hitT = 0.12; m.kx += Math.cos(a) * 70; m.ky += Math.sin(a) * 50;
  sfx('mimico-dano');
  if (m.hp <= 0) {
    m.state = 'dying'; m.t = 0; sala.kills++;
    sfx('mimico-morte'); shake = 12;
    popups.push({ x: m.x, y: m.y - 200, t: 0, text: 'CRAAAC!', big: true });
  }
}
function mimicoExplosao(x, y, raio) {
  for (const m of mimicos) if (!isDown(m) && Math.hypot(m.x - x, (m.y - y) * 1.3) < raio + 24) danoMimico(m, 5, Math.atan2(m.y - y, m.x - x));
}
window.mimicoExplosao = mimicoExplosao;

function updateMimicos(dt) {
  for (const m of mimicos) {
    m.t += dt; m.hitT = Math.max(0, m.hitT - dt);
    const amort = Math.exp(-dt * 9); m.x += m.kx * dt; m.y += m.ky * dt; m.kx *= amort; m.ky *= amort;
    const dx = player.x - m.x, dy = player.y - m.y, d = Math.hypot(dx, dy) || 1;
    let alvoBoca = 0.25;
    switch (m.state) {
      case 'revela': alvoBoca = m.t < 0.5 ? 1 : 0.6; if (m.t > 0.95) { m.state = 'anda'; m.t = 0; } break;
      case 'anda': {
        if (player.hp <= 0) { alvoBoca = 0.1; break; }
        m.face = dx >= 0 ? 1 : -1;
        const r = rumo(m); m.x += r.x * MM_VEL * dt; m.y += r.y * MM_VEL * dt; m.passo += dt * 9;
        alvoBoca = 0.2 + Math.abs(Math.sin(m.t * 9)) * 0.25;                     // mastigando o ar
        m.cd -= dt;
        if (d < 200 && m.cd <= 0 && linhaLivre(m.x, m.y, player.x, player.y, 18)) { m.state = 'prep'; m.t = 0; sfx('mimico', 0.6); }
        break;
      }
      case 'prep':                                                                  // se encolhe, boca escancarada
        alvoBoca = 1; m.face = dx >= 0 ? 1 : -1;
        if (m.t < 0.35) m.alvo = Math.atan2(dy, dx);
        if (m.t > 0.55) { m.state = 'bote'; m.t = 0; m.mordeu = false; }
        break;
      case 'bote':
        alvoBoca = m.t < 0.18 ? 1 : 0;
        m.x += Math.cos(m.alvo) * MM_BOTE * dt; m.y += Math.sin(m.alvo) * MM_BOTE * 0.8 * dt; m.passo += dt * 18;
        if (!m.mordeu && d < MM_ALCANCE && player.hp > 0) { m.mordeu = hurtPlayer(m, 1) || true; sfx('mordida'); }
        if (m.t > 0.3) { m.state = 'recua'; m.t = 0; if (!m.mordeu) sfx('mordida', 0.6); }
        break;
      case 'recua': alvoBoca = 0.15; if (m.t > 0.75) { m.state = 'anda'; m.t = 0; m.cd = 0.7 + Math.random() * 0.8; } break;
      case 'dying':
        alvoBoca = 1;
        if (m.t > 0.9) {
          m.state = 'dead'; m.dead = true;
          for (const [k, tipo] of [[-1, 'vida'], [1, 'granada']]) itens.push({ tipo, x: m.x + k * 46, y: m.y + 20, t: Math.random() * 6, avisoT: 0 });
          for (let k = 0; k < 24; k++) { const a = Math.random() * 6.28; puffs.push({ x: m.x, y: m.y - 60, vx: Math.cos(a) * 260, vy: Math.sin(a) * 180, t: 0, life: 0.5, dust: k % 2 === 0, star: k % 2 === 1 }); }
          for (let k = 0; k < 10; k++) inkDrops.push(newDrop(m.x, m.y - 60, Math.random() * 6.28, 80 + Math.random() * 120, 80 + Math.random() * 120, 5));
        }
        break;
    }
    m.boca += (alvoBoca - m.boca) * Math.min(1, dt * (m.state === 'bote' ? 30 : 12));
    if (!isDown(m)) {
      empurrar(m, 22, 10);
      m.x = Math.max(ROOM.x + 30, Math.min(ROOM.x + ROOM.w - 30, m.x)); m.y = Math.max(ROOM.y + 40, Math.min(ROOM.y + ROOM.h - 10, m.y));
      for (const b of bullets) {
        if (b.dead) continue;
        if (Math.abs(b.x - m.x) < 36 && b.y > m.y - 168 && b.y < m.y - 6) { b.dead = true; danoMimico(m, 1, Math.atan2(b.vy, b.vx)); }
      }
    }
  }
  remove(mimicos);
}

// ---------- atualização ----------
function updateBaus(dt) {
  for (const b of baus) {
    b.t += dt; b.sacode = Math.max(0, (b.sacode || 0) - dt);
    if (b.aberto) b.k = Math.min(1, b.k + dt / 0.35);
    if (b.mimico && !b.aberto && (b.tremeT -= dt) <= 0) { b.tremeT = 5 + Math.random() * 5; b.sacode = 0.25; }   // a dica: às vezes ele estremece sozinho
    if (b.segredo && !b.aberto && Math.random() < dt * 3) puffs.push({ x: b.x + (Math.random() - .5) * 60, y: b.y - 40 - Math.random() * 30, vx: 0, vy: -24, t: 0, life: 0.4, star: true });
  }
  const sg = MAPA.segredo;
  if (sg) {
    sg.sacode = Math.max(0, (sg.sacode || 0) - dt);
    if (sg.aberto) { sg.k = Math.min(1, sg.k + dt / 0.9); sg.nevoa = Math.max(0, sg.nevoa - dt / 1.1); }
  }
  updateEmboscada(dt);
  updateMimicos(dt);
}
window.updateBaus = updateBaus;

// ---------- desenho ----------
function desenharBau(b) {
  const sh = b.sacode > 0 ? Math.sin(b.t * 70) * 3 : 0;
  const x = b.x + sh, y = b.y, w = 62, hc = 30, ht = 18;
  g.save(); g.lineJoin = 'round';
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(b.x + 4, y - 2, 40, 10, 0, 0, 7); g.fill();
  const ouro = b.segredo, banda = ouro ? BC.ouro : BC.ferro, bandaEsc = ouro ? BC.ouroEsc : '#26252a';
  const fy0 = y - hc;                                         // topo da frente do corpo
  // tampa aberta: fica em pé atrás, mostrando o forro e o brilho de dentro
  if (b.aberto) {
    const k = b.k;
    g.fillStyle = '#2a120c'; g.fillRect(x - w / 2 + 3, fy0 - 14, w - 6, 16);                                  // fundo do baú
    if (ouro || k > 0) {
      const lg = g.createRadialGradient(x, fy0 - 6, 2, x, fy0 - 6, 60);
      lg.addColorStop(0, `rgba(255,214,120,${0.55 * (1 - k * 0.5)})`); lg.addColorStop(1, 'rgba(255,214,120,0)');
      g.fillStyle = lg; g.fillRect(x - 60, fy0 - 70, 120, 80);
    }
    const hl = 34 * k;                                                                                       // tampa em pé
    g.fillStyle = ouro ? '#7a4a22' : BC.madeiraEsc; g.fillRect(x - w / 2, fy0 - 14 - hl, w, hl + 2);
    g.fillStyle = '#4a2a14'; g.fillRect(x - w / 2 + 5, fy0 - 10 - hl, w - 10, Math.max(0, hl - 6));
    g.lineWidth = 3; g.strokeStyle = BC.cont; g.strokeRect(x - w / 2, fy0 - 14 - hl, w, hl + 2);
  }
  // corpo
  g.fillStyle = BC.madeira; g.fillRect(x - w / 2, fy0, w, hc);
  g.fillStyle = BC.madeiraEsc; for (const yy of [fy0 + 10, fy0 + 20]) g.fillRect(x - w / 2 + 2, yy, w - 4, 2);
  g.fillStyle = banda; g.fillRect(x - w / 2 + 7, fy0, 7, hc); g.fillRect(x + w / 2 - 14, fy0, 7, hc);
  g.fillStyle = bandaEsc; g.fillRect(x - w / 2 + 7, fy0 + hc - 4, 7, 4); g.fillRect(x + w / 2 - 14, fy0 + hc - 4, 7, 4);
  g.lineWidth = 3; g.strokeStyle = BC.cont; g.strokeRect(x - w / 2, fy0, w, hc);
  if (!b.aberto) {
    // tampa abaulada
    g.fillStyle = ouro ? '#9a6430' : '#94612f';
    g.beginPath(); g.moveTo(x - w / 2, fy0); g.lineTo(x - w / 2, fy0 - ht + 6); g.quadraticCurveTo(x, fy0 - ht - 8, x + w / 2, fy0 - ht + 6); g.lineTo(x + w / 2, fy0); g.closePath(); g.fill();
    g.fillStyle = banda; g.fillRect(x - w / 2 + 7, fy0 - ht + 2, 7, ht - 2); g.fillRect(x + w / 2 - 14, fy0 - ht + 2, 7, ht - 2);
    g.fillStyle = 'rgba(255,230,190,0.18)'; g.fillRect(x - w / 2 + 16, fy0 - ht + 4, w - 32, 3);
    g.stroke();
    g.beginPath(); g.moveTo(x - w / 2, fy0); g.lineTo(x + w / 2, fy0); g.stroke();
    // fechadura
    g.fillStyle = ouro ? BC.ouro : '#c9a44c'; g.fillRect(x - 7, fy0 - 6, 14, 16); g.strokeRect(x - 7, fy0 - 6, 14, 16);
    g.fillStyle = BC.cont; g.beginPath(); g.arc(x, fy0 + 1, 2.5, 0, 7); g.fill(); g.fillRect(x - 1, fy0 + 1, 2, 6);
    if (ouro && window.desenharDiamante && MAPA.segredo) desenharDiamante(g, x, fy0 - ht - 4, 0.55, DIAM_CORES[MAPA.segredo.cor].cor, Math.cos(b.t * 2));
  }
  // acorrentado (emboscada)
  if (b.travado) {
    g.strokeStyle = '#4a4a52'; g.lineWidth = 4;
    for (const s of [-1, 1]) {
      g.beginPath();
      for (let i = 0; i <= 6; i++) { const px = x - s * (w / 2 + 2) + s * i * (w + 4) / 6, py = fy0 - ht + 2 + i * (ht + hc - 4) / 6; g.moveTo(px - 3, py - 2); g.ellipse(px, py, 4, 2.6, s * 0.6, 0, 7); }
      g.stroke();
    }
    const pul = 1 + Math.sin(b.t * 5) * 0.06;
    g.save(); g.translate(x, fy0 + 6); g.scale(pul, pul);
    g.fillStyle = '#b8322a'; g.strokeStyle = BC.cont; g.lineWidth = 2.5;
    g.beginPath(); g.arc(0, -8, 7, Math.PI, 0); g.stroke();
    g.fillRect(-10, -8, 20, 16); g.strokeRect(-10, -8, 20, 16);
    g.fillStyle = BC.cont; g.beginPath(); g.arc(0, -2, 2.5, 0, 7); g.fill(); g.fillRect(-1, -2, 2, 6);
    g.restore();
  }
  g.restore();
}

// porta de pedra com o diamante exigido em cima (vista de frente, na parede de cima da câmara)
function desenharPortaDiamante(sg) {
  const sh = sg.sacode > 0 ? Math.sin(performance.now() / 14) * 2.5 : 0;
  const w = 92, h = 100, x0 = sg.x - w / 2 + sh, yB = sg.y - 2, yT = yB - h, k = sg.k;
  const cor = DIAM_CORES[sg.cor], tem = DIAM.pegos.has(sg.cor), t = performance.now() / 1000;
  const arco = () => { g.beginPath(); g.moveTo(x0, yB); g.lineTo(x0, yT + w / 2); g.arc(x0 + w / 2, yT + w / 2, w / 2, Math.PI, 0); g.lineTo(x0 + w, yB); g.closePath(); };
  g.save(); g.lineJoin = 'round';
  // moldura de pedra
  g.fillStyle = '#4a4540'; g.strokeStyle = BC.cont; g.lineWidth = 3;
  g.beginPath(); g.moveTo(x0 - 14, yB); g.lineTo(x0 - 14, yT + w / 2); g.arc(x0 + w / 2, yT + w / 2, w / 2 + 14, Math.PI, 0); g.lineTo(x0 + w + 14, yB); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#5d5750'; for (let i = 0; i < 7; i++) { const a = Math.PI + i / 6 * Math.PI; g.fillRect(x0 + w / 2 + Math.cos(a) * (w / 2 + 7) - 5, yT + w / 2 + Math.sin(a) * (w / 2 + 7) - 4, 10, 8); }
  // vão: escuro; aberto, a luz da salinha
  arco(); g.fillStyle = '#050302'; g.fill();
  if (k > 0) {
    g.save(); arco(); g.clip();
    const lg = g.createRadialGradient(sg.x, yT + 20, 4, sg.x, yT + 20, h);
    lg.addColorStop(0, `rgba(255,214,120,${0.5 * k})`); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lg; g.fillRect(x0, yT, w, h); g.restore();
  }
  // folha de pedra descendo para dentro do chão
  const desce = h * Math.min(1, k * 1.1);
  if (desce < h) {
    g.save(); arco(); g.clip();
    const fy = yT + desce;
    g.fillStyle = '#6a645c'; g.fillRect(x0, fy, w, h);
    g.fillStyle = '#57514a'; for (let yy = fy + 18; yy < yB; yy += 22) g.fillRect(x0, yy, w, 3);
    g.fillStyle = '#7a746b'; g.fillRect(x0 + w / 2 - 1, fy, 2, h);
    // fechadura em losango no meio
    const cy = fy + h * 0.55;
    g.fillStyle = tem ? cor.cor : '#2a201a'; g.strokeStyle = BC.cont; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(sg.x, cy - 12); g.lineTo(sg.x + 9, cy); g.lineTo(sg.x, cy + 12); g.lineTo(sg.x - 9, cy); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
  g.lineWidth = 4; g.strokeStyle = BC.cont; arco(); g.stroke();
  // o ícone do diamante exigido, num medalhão em cima do arco
  const my = yT - 22;
  g.fillStyle = '#2a201a'; g.strokeStyle = '#c9a44c'; g.lineWidth = 3;
  g.beginPath(); g.arc(sg.x, my, 24, 0, 7); g.fill(); g.stroke();
  if (tem || sg.aberto) {
    const brilho = 0.5 + Math.sin(t * 4) * 0.25;
    g.save(); g.globalCompositeOperation = 'lighter';
    const lg = g.createRadialGradient(sg.x, my, 2, sg.x, my, 60); lg.addColorStop(0, cor.cor); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.35 * brilho; g.fillStyle = lg; g.fillRect(sg.x - 60, my - 60, 120, 120); g.restore();
  }
  desenharDiamante(g, sg.x, my + 2, 1.05, cor.cor, tem || sg.aberto ? Math.cos(t * 2) : 1);
  if (!tem && !sg.aberto) { g.fillStyle = 'rgba(13,9,7,0.5)'; g.beginPath(); g.arc(sg.x, my, 21, 0, 7); g.fill(); }
  g.restore();
}

// a salinha secreta fica no escuro até a porta abrir
function desenharNevoa(sg) {
  if (sg.nevoa <= 0) return;
  g.save(); g.globalAlpha = sg.nevoa;
  // o mesmo desenho do topo das paredes (desenharMapa): some na parede em volta
  for (let r = sg.sr0 - 1; r < sg.hr0 - 3; r++) for (let c = sg.sc0 - 1; c < sg.sc1 + 1; c++) {
    const x = ROOM.x + c * CEL, y = ROOM.y + r * CEL, s = ((c * 7 + r * 13) % 5) * 2;
    g.fillStyle = `rgb(${24 + s},${17 + s},${12 + s})`; g.fillRect(x, y, CEL, CEL);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + ((c * 11 + r * 5) % 20), y + ((c * 3 + r * 17) % 22), 8, 5);
  }
  g.restore();
}

// grade de ferro: postes com ponta de lança, subindo do chão
function desenharGrade(gr, py, px0, px1) {
  const o = gr.o, k = gr.k, alt = 86 * k, base = py + 6;
  g.save(); g.lineJoin = 'round';
  if (gr.horiz) {
    const n = Math.max(2, Math.round((o.x1 - o.x0) / 13));
    g.fillStyle = '#26252a'; g.strokeStyle = BC.cont; g.lineWidth = 2;
    for (const yy of [base - alt * 0.85, base - alt * 0.35]) { g.fillRect(o.x0, yy - 3, o.x1 - o.x0, 6); g.strokeRect(o.x0, yy - 3, o.x1 - o.x0, 6); }
    for (let i = 0; i <= n; i++) {
      const x = o.x0 + 4 + i * (o.x1 - o.x0 - 8) / n;
      g.fillStyle = BC.ferro; g.fillRect(x - 3, base - alt, 6, alt); g.strokeRect(x - 3, base - alt, 6, alt);
      g.fillStyle = BC.ferroClaro; g.fillRect(x - 1, base - alt + 4, 2, Math.max(0, alt - 8));
      g.fillStyle = BC.ferro; g.beginPath(); g.moveTo(x - 5, base - alt); g.lineTo(x, base - alt - 11 * k); g.lineTo(x + 5, base - alt); g.closePath(); g.fill(); g.stroke();
    }
  } else {
    // vertical (na lateral): um poste por item, ligado ao anterior
    const x = (o.x0 + o.x1) / 2;
    g.fillStyle = BC.ferro; g.strokeStyle = BC.cont; g.lineWidth = 2;
    if (px0 != null) for (const f of [0.85, 0.35]) { g.beginPath(); g.moveTo(x, px0 + 6 - alt * f); g.lineTo(x, base - alt * f); g.lineWidth = 6; g.strokeStyle = BC.cont; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#26252a'; g.stroke(); }
    g.lineWidth = 2; g.strokeStyle = BC.cont;
    g.fillRect(x - 3, base - alt, 6, alt); g.strokeRect(x - 3, base - alt, 6, alt);
    g.fillStyle = BC.ferroClaro; g.fillRect(x - 1, base - alt + 4, 2, Math.max(0, alt - 8));
    g.fillStyle = BC.ferro; g.beginPath(); g.moveTo(x - 5, base - alt); g.lineTo(x, base - alt - 11 * k); g.lineTo(x + 5, base - alt); g.closePath(); g.fill(); g.stroke();
  }
  g.restore();
}

// O MÍMICO: o baú é a cabeça; pernas e braços de mangueira, luvas brancas, sapatões
function desenharMimico(m) {
  const t = m.t, hit = m.hitT > 0, boca = m.boca;
  const sobe = m.state === 'revela' ? Math.min(1, t / 0.55) : 1, ease = 1 - Math.pow(1 - sobe, 3);
  const pernas = 18 + 66 * ease;
  const andando = m.state === 'anda' || m.state === 'bote';
  const bob = andando ? -Math.abs(Math.sin(m.passo)) * 6 : m.state === 'prep' ? 10 : 0;
  const morrendo = m.state === 'dying', mk = morrendo ? Math.min(1, t / 0.9) : 0;
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(m.x, m.y, 40, 11, 0, 0, 7); g.fill();
  g.translate(m.x, m.y);
  if (morrendo) { g.rotate(mk * 0.5 * m.face); g.globalAlpha = 1 - mk * 0.6; }
  g.scale(m.face, 1);
  const w = 70, hc = 38, baseY = -pernas + bob, topoY = baseY - hc;
  // pernas
  for (const s of [-1, 1]) {
    const fase = m.passo + (s > 0 ? 0 : Math.PI);
    const hx = s * 17, hy = baseY - 2;
    const fx = s * 20 + (andando ? Math.sin(fase) * 16 : 0), fy = andando ? -Math.max(0, Math.cos(fase)) * 9 : 0;
    g.strokeStyle = BC.cont; g.lineWidth = 11;
    g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo(hx + s * 16, (hy + fy) / 2, fx, fy - 7); g.stroke();
    g.fillStyle = hit ? '#fff' : '#5a2416'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(fx + 7, fy - 5, 15, 8, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.ellipse(fx + 11, fy - 8, 5, 2.5, 0, 0, 7); g.fill();
  }
  // braços (um de cada lado); no preparo do bote, sobem
  const braco = s => {
    const ox = s * (w / 2 - 4), oy = topoY + 16;
    const balanco = andando ? Math.sin(m.passo + (s > 0 ? Math.PI : 0)) * 14 : 0;
    const ergue = m.state === 'prep' ? 1 : m.state === 'revela' ? Math.max(0, Math.min(1, (t - 0.3) / 0.4)) * 0.6 : 0;
    const gx = s * (w / 2 + 26) + balanco * 0.4, gy = baseY + 16 + balanco - ergue * 90;
    g.strokeStyle = BC.cont; g.lineWidth = 9;
    g.beginPath(); g.moveTo(ox, oy); g.quadraticCurveTo(s * (w / 2 + 20), (oy + gy) / 2 - 18, gx, gy); g.stroke();
    // luva
    g.fillStyle = hit ? '#fff' : BC.luva; g.strokeStyle = BC.cont; g.lineWidth = 3;
    g.beginPath(); g.ellipse(gx, gy + 4, 12, 11, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(gx - 5, gy + 4); g.lineTo(gx - 5, gy + 12); g.moveTo(gx + 1, gy + 5); g.lineTo(gx + 1, gy + 13); g.lineWidth = 2; g.stroke();
    g.fillStyle = hit ? '#fff' : BC.luva; g.lineWidth = 3; g.beginPath(); g.ellipse(gx - 1, gy - 7, 9, 4, 0, 0, 7); g.fill(); g.stroke();   // punho
  };
  braco(-1);
  // corpo do baú (parte de baixo da "cabeça")
  const madeira = hit ? '#fff4e0' : BC.madeira;
  g.fillStyle = madeira; g.fillRect(-w / 2, topoY, w, hc);
  g.fillStyle = hit ? '#e8dcc0' : BC.madeiraEsc; for (const yy of [topoY + 12, topoY + 24]) g.fillRect(-w / 2 + 2, yy, w - 4, 2);
  g.fillStyle = BC.ferro; g.fillRect(-w / 2 + 8, topoY, 7, hc); g.fillRect(w / 2 - 15, topoY, 7, hc);
  g.lineWidth = 3; g.strokeStyle = BC.cont; g.strokeRect(-w / 2, topoY, w, hc);
  // bocarra: entre a borda do baú e a tampa levantada
  const abre = 8 + boca * 52, tampaY = topoY - abre;
  g.fillStyle = BC.boca; g.fillRect(-w / 2 + 3, tampaY, w - 6, abre + 2);
  g.fillStyle = '#6a1418'; g.beginPath(); g.ellipse(0, topoY - 4, w / 2 - 8, Math.max(2, abre * 0.35), 0, Math.PI, 0); g.fill();   // céu da boca / garganta
  // dentes de baixo (na borda do baú) e de cima (na tampa)
  g.fillStyle = BC.dente; g.strokeStyle = BC.cont; g.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + 8 + i * (w - 16) / 5;
    g.beginPath(); g.moveTo(x - 5, topoY + 1); g.lineTo(x, topoY - 9 - (i % 2) * 3); g.lineTo(x + 5, topoY + 1); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - 5, tampaY - 1); g.lineTo(x + 1, tampaY + 10 + ((i + 1) % 2) * 3); g.lineTo(x + 5, tampaY - 1); g.closePath(); g.fill(); g.stroke();
  }
  // língua pendurada para fora, balançando
  const lg = Math.sin(t * 6) * 8;
  g.fillStyle = hit ? '#fff' : BC.lingua; g.strokeStyle = BC.cont; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-10, topoY - 2); g.quadraticCurveTo(6 + lg, topoY + 26, 14 + lg, topoY + 38 + boca * 16);
  g.quadraticCurveTo(26 + lg, topoY + 30 + boca * 12, 14, topoY - 2); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(4, topoY + 4); g.quadraticCurveTo(10 + lg * 0.6, topoY + 18, 15 + lg, topoY + 28 + boca * 12); g.lineWidth = 1.5; g.stroke();
  // tampa (o "crânio"), com os olhos de desenho animado
  g.fillStyle = hit ? '#fff4e0' : '#94612f'; g.strokeStyle = BC.cont; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-w / 2, tampaY); g.lineTo(-w / 2, tampaY - 18); g.quadraticCurveTo(0, tampaY - 34, w / 2, tampaY - 18); g.lineTo(w / 2, tampaY); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = BC.ferro; g.fillRect(-w / 2 + 8, tampaY - 22, 7, 22); g.fillRect(w / 2 - 15, tampaY - 22, 7, 22);
  const raiva = m.state === 'prep' || m.state === 'bote';
  for (const s of [-1, 1]) {
    const ex = s * 13 + 3, ey = tampaY - 16;
    g.fillStyle = '#fff'; g.strokeStyle = BC.cont; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(ex, ey, 9, 11, 0, 0, 7); g.fill(); g.stroke();
    const olhaX = Math.max(-3, Math.min(3, (player.x - m.x) * m.face / 60)), olhaY = Math.max(-3, Math.min(3, (player.y - 60 - (m.y + tampaY)) / 80));
    g.fillStyle = BC.cont; g.beginPath(); g.ellipse(ex + olhaX + 1, ey + olhaY + 1, 4.5, 6.5, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(ex + olhaX + 1, ey + olhaY + 1); g.arc(ex + olhaX + 1, ey + olhaY + 1, 4.5, -1.2, -0.5); g.closePath(); g.fill();   // pupila "torta"
    if (raiva) { g.strokeStyle = BC.cont; g.lineWidth = 4; g.beginPath(); g.moveTo(ex - s * 10 + 2, ey - 15); g.lineTo(ex + s * 8 + 2, ey - 9); g.stroke(); }
  }
  // fechadura vira um "nariz"
  g.fillStyle = '#c9a44c'; g.strokeStyle = BC.cont; g.lineWidth = 2; g.fillRect(-4, tampaY - 6, 12, 9); g.strokeRect(-4, tampaY - 6, 12, 9);
  braco(1);
  g.restore();
  // gotas de baba de vez em quando
  if (!morrendo && boca > 0.5 && Math.random() < 0.08) puffs.push({ x: m.x + m.face * 18, y: m.y + topoY + 30, vx: 0, vy: 80, t: 0, life: 0.3, dust: true });
}

// dica "E" em cima do que dá para usar
function desenharDica(u) {
  const x = u.tipo === 'bau' ? u.b.x : u.sg.x, y = u.tipo === 'bau' ? u.b.y - 92 : u.sg.y - 176;
  let txt = 'abrir', cor = '#f3e7c8';
  if (u.tipo === 'bau' && u.b.travado) { txt = 'trancado'; cor = '#e0705a'; }
  if (u.tipo === 'porta' && !DIAM.pegos.has(u.sg.cor)) { txt = 'precisa: ' + DIAM_CORES[u.sg.cor].nome; cor = '#e0705a'; }
  const bob = Math.sin(performance.now() / 180) * 3, toque = window.TOQUE && TOQUE.ativo;
  g.save(); g.textAlign = 'center'; g.lineJoin = 'round';
  if (!toque) {
    g.fillStyle = '#efe6cf'; g.strokeStyle = BC.cont; g.lineWidth = 3;
    g.beginPath(); g.roundRect ? g.roundRect(x - 15, y - 34 + bob, 30, 30, 6) : g.rect(x - 15, y - 34 + bob, 30, 30); g.fill(); g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - 13, y - 9 + bob, 26, 4);
    g.fillStyle = BC.cont; g.font = 'bold 20px Georgia'; g.fillText('E', x, y - 12 + bob);
  }
  g.font = 'bold 17px Georgia'; g.lineWidth = 5; g.strokeStyle = BC.cont; g.strokeText(txt, x, y + 14 + bob); g.fillStyle = cor; g.fillText(txt, x, y + 14 + bob);
  g.restore();
}

function bausDrawItems() {
  const it = [];
  for (const b of baus) it.push({ y: b.y, f: () => desenharBau(b) });
  for (const m of mimicos) it.push({ y: m.y, f: () => desenharMimico(m) });
  const sg = MAPA.segredo;
  if (sg) {
    it.push({ y: sg.porta.y0, f: () => desenharNevoa(sg) });
    it.push({ y: sg.y, f: () => desenharPortaDiamante(sg) });
  }
  for (const gr of grades) {
    if (gr.horiz) it.push({ y: gr.o.y1 - 6, f: () => desenharGrade(gr, gr.o.y1 - 6) });
    else for (let yy = gr.o.y0 + 8, prev = null; yy <= gr.o.y1 - 4; prev = yy, yy += 13) { const p = prev, py = yy; it.push({ y: py, f: () => desenharGrade(gr, py, p) }); }
  }
  const u = usavelPerto();
  if (u) it.push({ y: 1e9, f: () => desenharDica(u) });
  return it;
}
window.bausDrawItems = bausDrawItems;

// no minimapa: baús fechados e a porta de diamante
function miniBaus(P) {
  for (const b of baus) {
    if (b.aberto || (b.segredo && MAPA.segredo && !MAPA.segredo.aberto)) continue;
    const [x, y] = P(b.x, b.y); g.fillStyle = b.travado ? '#b8322a' : '#c9a44c'; g.fillRect(x - 2.5, y - 2.5, 5, 4);
  }
  const sg = MAPA.segredo;
  if (sg && !sg.aberto) { const [x, y] = P(sg.x, sg.y); g.fillStyle = DIAM_CORES[sg.cor].cor; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 4, y - 1); g.lineTo(x, y + 3); g.lineTo(x - 4, y - 1); g.closePath(); g.fill(); }
}
window.miniBaus = miniBaus;
