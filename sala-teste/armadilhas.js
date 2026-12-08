// DEADLY ROUTINE — armadilhas (desenhadas em código; provisórias).
// Aparecem ao acaso a partir da sala 3 e ficam mais numerosas quanto mais o jogador avança:
//   espinhos — placas de ferro no chão; de tempos em tempos as pontas tremem (aviso) e saltam para fora;
//   serras   — uma lâmina girando que corre num trilho, de um lado para o outro.
// Machucam o jogador (1 velinha). A rolada passa por elas sem dano. Nunca ficam na câmara da chegada nem na arena do chefe.
'use strict';

const espinhos = [], serras = [];
const AR_CICLO = { baixo: 1.7, aviso: 0.55, cima: 0.9 };      // segundos de cada etapa dos espinhos

function sortearArmadilhas(n) {
  espinhos.length = 0; serras.length = 0;
  if (n < 3 || !MAPA.ok) return;
  const nEsp = ri(Math.min(2, n - 2), Math.min(9, 1 + Math.floor(n * 0.8)));
  const nSer = n < 4 ? 0 : ri(Math.min(1, n - 3), Math.min(5, Math.floor((n - 2) / 2)));
  const proibida = i => i === MAPA.ent || i === MAPA.arena;
  const longe = (x, y) => Math.hypot(x - sala.inicio.x, y - sala.inicio.y) > 260 && Math.hypot(x - DOOR.x, y - DOOR.y) > 130;
  const livreCel = (c, r) => c > 0 && r > 0 && c < NAV.c - 1 && r < NAV.r - 1 && !NAV.bloq[r * NAV.c + c];
  const usado = new Set();
  const cams = MAPA.camaras.map((cm, i) => ({ cm, i })).filter(o => !proibida(o.i));
  if (!cams.length) return;
  // espinhos: grupos de 2×2, 3×1 ou 1×3 placas
  for (let k = 0; k < nEsp; k++) {
    for (let t = 0; t < 30; t++) {
      const { cm } = pick(cams), [gw, gh] = pick([[2, 2], [3, 1], [1, 3], [2, 1]]);
      const c0 = ri(cm.c0 + 1, cm.c1 - gw - 1), r0 = ri(cm.r0 + 1, cm.r1 - gh - 1);
      let ok = true;
      for (let r = r0; r < r0 + gh && ok; r++) for (let c = c0; c < c0 + gw; c++) if (!livreCel(c, r) || usado.has(r * NAV.c + c)) { ok = false; break; }
      const x = ROOM.x + (c0 + gw / 2) * CEL, y = ROOM.y + (r0 + gh / 2) * CEL;
      if (!ok || !longe(x, y)) continue;
      const fase = Math.random() * 3, grupo = [];
      for (let r = r0; r < r0 + gh; r++) for (let c = c0; c < c0 + gw; c++) { usado.add(r * NAV.c + c); grupo.push({ x: ROOM.x + c * CEL, y: ROOM.y + r * CEL }); }
      espinhos.push({ placas: grupo, t: fase, estado: 'baixo', x, y });
      break;
    }
  }
  // serras: trilho reto numa fileira (ou coluna) livre de pelo menos 6 células
  for (let k = 0; k < nSer; k++) {
    for (let t = 0; t < 30; t++) {
      const { cm } = pick(cams), horiz = Math.random() < 0.6;
      if (horiz) {
        const r = ri(cm.r0 + 1, cm.r1 - 2); let c = ri(cm.c0 + 1, cm.c1 - 2);
        if (!livreCel(c, r)) continue;
        let a = c, b = c; while (livreCel(a - 1, r) && a - 1 > cm.c0) a--; while (livreCel(b + 1, r) && b + 1 < cm.c1 - 1) b++;
        if (b - a < 5) continue;
        const y = ROOM.y + (r + 0.5) * CEL, x0 = ROOM.x + (a + 0.5) * CEL, x1 = ROOM.x + (b + 0.5) * CEL;
        if (!longe((x0 + x1) / 2, y) || serras.some(s => Math.abs(s.y0 - y) < 64 && s.horiz)) continue;
        serras.push({ horiz, x0, y0: y, x1, y1: y, k: Math.random(), dir: 1, vel: 150 + n * 8, giro: 0, x: x0, y });
      } else {
        const c = ri(cm.c0 + 1, cm.c1 - 2); let r = ri(cm.r0 + 1, cm.r1 - 2);
        if (!livreCel(c, r)) continue;
        let a = r, b = r; while (livreCel(c, a - 1) && a - 1 > cm.r0) a--; while (livreCel(c, b + 1) && b + 1 < cm.r1 - 1) b++;
        if (b - a < 4) continue;
        const x = ROOM.x + (c + 0.5) * CEL, y0 = ROOM.y + (a + 0.5) * CEL, y1 = ROOM.y + (b + 0.5) * CEL;
        if (!longe(x, (y0 + y1) / 2) || serras.some(s => Math.abs(s.x0 - x) < 64 && !s.horiz)) continue;
        serras.push({ horiz, x0: x, y0, x1: x, y1, k: Math.random(), dir: 1, vel: 130 + n * 7, giro: 0, x, y: y0 });
      }
      break;
    }
  }
}

function updateArmadilhas(dt) {
  const vulneravel = player.hp > 0 && !player.invuln;
  for (const e of espinhos) {
    e.t += dt;
    const ant = e.estado, tot = AR_CICLO.baixo + AR_CICLO.aviso + AR_CICLO.cima, m = e.t % tot;
    e.estado = m < AR_CICLO.baixo ? 'baixo' : m < AR_CICLO.baixo + AR_CICLO.aviso ? 'aviso' : 'cima';
    e.m = m;
    const d = Math.hypot(player.x - e.x, player.y - e.y), vol = Math.max(0, 1 - d / 700);
    if (ant !== e.estado && vol > 0.05) { if (e.estado === 'aviso') sfx('espinho-aviso', vol); else if (e.estado === 'cima') sfx('espinho', vol); }
    if (e.estado === 'cima' && vulneravel) for (const p of e.placas) if (player.x > p.x + 2 && player.x < p.x + CEL - 2 && player.y > p.y + 2 && player.y < p.y + CEL + 4) { hurtPlayer({ x: p.x + CEL / 2, y: p.y + CEL / 2 }, 1); break; }
  }
  for (const s of serras) {
    const len = Math.hypot(s.x1 - s.x0, s.y1 - s.y0) || 1;
    s.k += s.dir * s.vel * dt / len;
    if (s.k > 1) { s.k = 1; s.dir = -1; } else if (s.k < 0) { s.k = 0; s.dir = 1; }
    s.x = s.x0 + (s.x1 - s.x0) * s.k; s.y = s.y0 + (s.y1 - s.y0) * s.k; s.giro += dt * 18 * s.dir;
    if (Math.random() < dt * 10) puffs.push({ x: s.x + (Math.random() - .5) * 10, y: s.y, vx: -s.dir * (s.horiz ? 120 : 0) + (Math.random() - .5) * 60, vy: -40 - Math.random() * 60, t: 0, life: 0.18, star: true });
    if (vulneravel && Math.hypot(player.x - s.x, (player.y - s.y) * 1.4) < 34) { hurtPlayer(s, 1); sfx('serra', 1); }
  }
}

// ---------- desenho ----------
function armadilhasDrawItems() {
  const it = [], CHAO = -1e9;
  for (const e of espinhos) {
    it.push({ y: CHAO + e.y, f: () => { for (const p of e.placas) placaEspinho(p, e); } });
    if (e.estado !== 'baixo') it.push({ y: e.y, f: () => { for (const p of e.placas) pontasEspinho(p, e); } });
  }
  for (const s of serras) {
    it.push({ y: CHAO + s.y0, f: () => trilhoSerra(s) });
    it.push({ y: s.y + 8, f: () => laminaSerra(s) });
  }
  return it;
}
function placaEspinho(p, e) {
  g.fillStyle = '#4a4440'; g.fillRect(p.x + 2, p.y + 2, CEL - 4, CEL - 4);
  g.strokeStyle = '#0d0907'; g.lineWidth = 2.5; g.strokeRect(p.x + 2, p.y + 2, CEL - 4, CEL - 4);
  g.fillStyle = e.estado === 'aviso' ? '#7a2018' : '#1c1816';
  for (const [a, b] of [[9, 9], [23, 9], [16, 16], [9, 23], [23, 23]]) { g.beginPath(); g.arc(p.x + a, p.y + b, 3, 0, 7); g.fill(); }
  g.fillStyle = '#7a726a'; for (const [a, b] of [[4, 4], [28, 4], [4, 28], [28, 28]]) { g.beginPath(); g.arc(p.x + a, p.y + b, 1.6, 0, 7); g.fill(); }   // parafusos
}
function pontasEspinho(p, e) {
  const subida = e.estado === 'aviso' ? 3 + Math.sin(e.m * 60) * 2 : Math.min(1, (e.m - AR_CICLO.baixo - AR_CICLO.aviso) / 0.06) * 26 * Math.min(1, (AR_CICLO.baixo + AR_CICLO.aviso + AR_CICLO.cima - e.m) / 0.12);
  g.fillStyle = '#c9c2b6'; g.strokeStyle = '#0d0907'; g.lineWidth = 2;
  for (const [a, b] of [[9, 9], [23, 9], [16, 16], [9, 23], [23, 23]]) {
    const bx = p.x + a, by = p.y + b;
    g.beginPath(); g.moveTo(bx - 4, by); g.lineTo(bx, by - subida - 4); g.lineTo(bx + 4, by); g.closePath(); g.fill(); g.stroke();
    if (e.estado === 'cima') { g.fillStyle = '#efe8dc'; g.beginPath(); g.moveTo(bx - 1.5, by - 2); g.lineTo(bx, by - subida - 2); g.lineTo(bx, by - 2); g.fill(); g.fillStyle = '#c9c2b6'; }
  }
}
function trilhoSerra(s) {
  g.strokeStyle = '#0d0907'; g.lineWidth = 12; g.lineCap = 'round';
  g.beginPath(); g.moveTo(s.x0, s.y0); g.lineTo(s.x1, s.y1); g.stroke();
  g.strokeStyle = '#3a332e'; g.lineWidth = 6; g.stroke();
  g.fillStyle = '#5a524a'; g.strokeStyle = '#0d0907'; g.lineWidth = 2.5;
  for (const [x, y] of [[s.x0, s.y0], [s.x1, s.y1]]) { g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.stroke(); }
  g.lineCap = 'butt';
}
function laminaSerra(s) {
  const r = 26, cy = s.y - 18;
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(s.x, s.y + 2, 24, 7, 0, 0, 7); g.fill();
  g.save(); g.translate(s.x, cy);
  g.scale(s.horiz ? 1 : 0.35, 1);                                   // no trilho vertical a lâmina fica de lado
  g.rotate(s.giro);
  g.fillStyle = '#b9b3aa'; g.strokeStyle = '#0d0907'; g.lineWidth = 3;
  g.beginPath();
  for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a + 0.22) * (r - 7), Math.sin(a + 0.22) * (r - 7)); }
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#8a837a'; g.beginPath(); g.arc(0, 0, r - 12, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r - 16, 0.2, 1.4); g.stroke();
  g.fillStyle = '#3a332e'; g.strokeStyle = '#0d0907'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); g.stroke();
  g.restore();
}
