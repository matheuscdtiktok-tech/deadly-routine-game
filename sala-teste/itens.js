// DEADLY ROUTINE — itens das salas (provisórios, desenhados no código; depois viram arte do PixelLab).
// · Vela (vida): devolve 2 velinhas de vida.
// · Granada de abacaxi: +2 granadas. Tecla Q lança uma onde está a mira: voa em arco, quica,
//   o pavio queima ~1,4 s e explode (machuca Grinners, detona Pavios e barris; perto demais, você também).
// · Barril explosivo (vermelho, com caveira): é um obstáculo da sala (salas.js); 2 tiros e BUUUM.
'use strict';

const ITEM_VIDA = 2, ITEM_GRANADAS = 2, MAX_GRANADAS = 6;
const GN_PAVIO = 1.4, GN_RAIO = 135, GN_DANO = 1, GN_GRAV = 1500;
const itens = [], granadasVoando = [];
let granadaCd = 0;

// sorteia os itens da sala (salas.js chama depois de montar a sala)
function sortearItens(n) {
  itens.length = 0; granadasVoando.length = 0;
  const quer = [];
  if (n === 1) quer.push('granada');                         // a 1ª sala sempre ensina a granada
  else {
    if (Math.random() < 0.65) quer.push('vida');               // dungeons maiores: mais coisas pelo caminho
    if (Math.random() < 0.7) quer.push('granada');
    if (Math.random() < 0.35) quer.push(pick(['vida', 'granada']));
  }
  const d = bfs(celula(sala.inicio.x, sala.inicio.y)), cand = [];
  for (let i = 0; i < d.length; i++) {
    if (d[i] < 0 || NAV.bloq[i]) continue;
    const c = i % NAV.c, r = (i - c) / NAV.c; if (c < 2 || c > NAV.c - 3 || r < 2 || r > NAV.r - 2) continue;
    const p = centro(i);
    if (Math.hypot(p.x - sala.inicio.x, p.y - sala.inicio.y) < 160) continue;
    if (n === 1 && Math.hypot(p.x - pickup.x, p.y - pickup.y) < 120) continue;
    cand.push(p);
  }
  for (const tipo of quer) {
    if (!cand.length) break;
    const k = Math.floor(Math.random() * cand.length), p = cand.splice(k, 1)[0];
    for (let j = cand.length - 1; j >= 0; j--) if (Math.hypot(cand[j].x - p.x, cand[j].y - p.y) < 140) cand.splice(j, 1);
    itens.push({ tipo, x: p.x, y: p.y + 8, t: Math.random() * 6, avisoT: 0 });
  }
}

// ---------- lançar granada (Q) ----------
addEventListener('keydown', e => { if (e.code === 'KeyQ' && !e.repeat) lancarGranada(); });
function lancarGranada() {
  if (!player.granadas || granadaCd > 0 || player.state === 'roll' || player.hp <= 0) {
    if (!player.granadas && player.hp > 0) popups.push({ x: player.x, y: player.y - 150, t: 0, text: 'sem granadas' });
    return;
  }
  player.granadas--; granadaCd = 0.45;
  // alvo: o ponto do chão sob a mira (no máximo a 400 px)
  let dx = mouse.x - player.x, dy = mouse.y - player.y, d = Math.hypot(dx, dy) || 1;
  if (d > 400) { dx *= 400 / d; dy *= 400 / d; d = 400; }
  const T = 0.42 + d / 1500, z0 = 70;
  granadasVoando.push({ x: player.x, y: player.y + 2, z: z0, vx: dx / T, vy: dy / T, vz: (0.5 * GN_GRAV * T * T - z0) / T,
    fuse: GN_PAVIO, rot: 0, vr: (dx >= 0 ? 1 : -1) * 14, t: 0 });
  sfx('lancar');
  if (player.hasGun) player.dir = dirIndex(dx, dy);
}

// ---------- atualização ----------
function updateItens(dt) {
  granadaCd = Math.max(0, granadaCd - dt);
  if (player.granadas == null) player.granadas = 0;
  // pegar itens
  for (const it of itens) {
    it.t += dt; it.avisoT = Math.max(0, it.avisoT - dt);
    if (player.hp <= 0 || Math.hypot(player.x - it.x, player.y - it.y) > 44) continue;
    if (it.tipo === 'vida') {
      if (player.hp >= PLAYER_HP) { if (!it.avisoT) { popups.push({ x: it.x, y: it.y - 70, t: 0, text: 'vida cheia' }); it.avisoT = 2; } continue; }
      player.hp = Math.min(PLAYER_HP, player.hp + ITEM_VIDA); it.dead = true; sfx('vida');
      popups.push({ x: it.x, y: it.y - 80, t: 0, text: '+' + ITEM_VIDA + ' velas!', big: true });
    } else {
      if (player.granadas >= MAX_GRANADAS) { if (!it.avisoT) { popups.push({ x: it.x, y: it.y - 70, t: 0, text: 'bolso cheio' }); it.avisoT = 2; } continue; }
      player.granadas = Math.min(MAX_GRANADAS, player.granadas + ITEM_GRANADAS); it.dead = true; sfx('engatilhar');
      popups.push({ x: it.x, y: it.y - 80, t: 0, text: '+' + ITEM_GRANADAS + ' granadas (Q)', big: true });
    }
    for (let i = 0; i < 12; i++) puffs.push({ x: it.x, y: it.y - 20, vx: Math.cos(i / 12 * 6.28) * 110, vy: Math.sin(i / 12 * 6.28) * 110, t: 0, life: 0.4, star: true });
  }
  remove(itens);
  // granadas em voo: arco, quique nas paredes/obstáculos, pavio
  for (const n of granadasVoando) {
    n.t += dt; n.fuse -= dt; n.rot += n.vr * dt;
    n.vz -= GN_GRAV * dt;
    const bate = (x, y) => x < ROOM.x + 8 || x > ROOM.x + ROOM.w - 8 || y < ROOM.y + 6 || y > ROOM.y + ROOM.h - 4 ||
      obst.some(o => x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1 && n.z < o.h);
    const nx = n.x + n.vx * dt; if (bate(nx, n.y)) { n.vx = -n.vx * 0.45; n.vr = -n.vr; } else n.x = nx;
    const ny = n.y + n.vy * dt; if (bate(n.x, ny)) { n.vy = -n.vy * 0.45; } else n.y = ny;
    n.z += n.vz * dt;
    if (n.z <= 0) {
      n.z = 0;
      if (n.vz < -140) { n.vz = -n.vz * 0.35; n.vx *= 0.55; n.vy *= 0.55; n.vr *= 0.6; sfx('quique', Math.min(1, -n.vz / 300 + 0.3)); dust(n.x, n.y, 1); }
      else { n.vz = 0; n.vx *= Math.exp(-dt * 9); n.vy *= Math.exp(-dt * 9); n.vr *= Math.exp(-dt * 9); }
    }
    if (n.fuse <= 0) { n.dead = true; explosao(n.x, n.y, { raio: GN_RAIO, dano: GN_DANO, fonte: n, texto: 'BUM!' }); }
  }
  remove(granadasVoando);
}

// outra explosão por perto: barris explosivos estouram em cadeia, granadas no chão detonam
function aoExplodir(x, y, raio, fonte) {
  for (const o of obst) {
    if (!o.explosivo || o === fonte || o.pavioT != null) continue;
    if (Math.hypot((o.x0 + o.x1) / 2 - x, (o.y1 - y) * 1.3) < raio + 20) o.pavioT = 0.12 + Math.random() * 0.12;
  }
  for (const n of granadasVoando) if (n !== fonte && Math.hypot(n.x - x, n.y - y) < raio) n.fuse = Math.min(n.fuse, 0.1);
}

// ---------- desenho ----------
const IT_CONT = '#0d0907';
function desenharGranada(x, y, rot, s = 1, pisca = false) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.lineJoin = 'round';
  g.fillStyle = '#7d7a72'; g.strokeStyle = IT_CONT; g.lineWidth = 2.5;          // espoleta e alavanca
  g.fillRect(-4, -15, 8, 6); g.strokeRect(-4, -15, 8, 6);
  g.beginPath(); g.moveTo(3, -14); g.quadraticCurveTo(10, -12, 8, 2); g.lineWidth = 3; g.stroke(); g.strokeStyle = '#9b978d'; g.lineWidth = 1.5; g.stroke();
  g.strokeStyle = '#c9a44c'; g.lineWidth = 2; g.beginPath(); g.arc(-7, -14, 4, 0, 7); g.stroke();   // argola
  g.fillStyle = pisca ? '#b8281e' : '#4f5b2c'; g.strokeStyle = IT_CONT; g.lineWidth = 3;          // corpo de abacaxi
  g.beginPath(); g.ellipse(0, 0, 9, 11, 0, 0, 7); g.fill(); g.stroke();
  g.save(); g.clip(); g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.5;
  for (let k = -8; k <= 8; k += 4) { g.beginPath(); g.moveTo(-10, k); g.lineTo(10, k); g.stroke(); }
  for (let k = -6; k <= 6; k += 4) { g.beginPath(); g.moveTo(k, -12); g.lineTo(k, 12); g.stroke(); }
  g.restore();
  g.fillStyle = 'rgba(255,250,220,0.35)'; g.beginPath(); g.ellipse(-3.5, -4, 2.2, 3.5, -0.4, 0, 7); g.fill();
  g.restore();
}
function desenharVela(x, y, t) {
  const fl = 1 + Math.sin(t * 11) * 0.12 + Math.sin(t * 6.7) * 0.08;
  g.fillStyle = '#b38a3a'; g.strokeStyle = IT_CONT; g.lineWidth = 3;            // pires de latão
  g.beginPath(); g.ellipse(x, y, 16, 6, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.arc(x + 17, y - 2, 4, 0, 7); g.stroke();                       // alça
  g.fillStyle = '#efe3c4'; g.fillRect(x - 6, y - 30, 12, 28); g.strokeRect(x - 6, y - 30, 12, 28);   // vela
  g.fillStyle = '#efe3c4'; g.beginPath(); g.ellipse(x + 3, y - 22, 2.5, 5, 0, 0, 7); g.fill();          // cera escorrendo
  g.save(); g.globalCompositeOperation = 'lighter';
  const lg = g.createRadialGradient(x, y - 40, 2, x, y - 40, 55 * fl); lg.addColorStop(0, 'rgba(255,190,100,0.35)'); lg.addColorStop(1, 'rgba(255,190,100,0)');
  g.fillStyle = lg; g.fillRect(x - 60, y - 100, 120, 120); g.restore();
  g.fillStyle = '#ffb347'; g.strokeStyle = IT_CONT; g.lineWidth = 2;
  g.beginPath(); g.moveTo(x, y - 33 - 14 * fl); g.quadraticCurveTo(x + 7, y - 36, x, y - 31); g.quadraticCurveTo(x - 7, y - 36, x, y - 33 - 14 * fl); g.fill(); g.stroke();
  g.fillStyle = '#fff3c0'; g.beginPath(); g.ellipse(x, y - 37, 2, 4, 0, 0, 7); g.fill();
}
function drawItem(it) {
  const bob = Math.sin(it.t * 3) * 4;
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(it.x, it.y, 18 - bob, 6, 0, 0, 7); g.fill();
  if (it.tipo === 'vida') desenharVela(it.x, it.y - 6 - bob, it.t);
  else {
    const glow = g.createRadialGradient(it.x, it.y - 22 - bob, 3, it.x, it.y - 22 - bob, 40);
    glow.addColorStop(0, 'rgba(255,220,140,0.3)'); glow.addColorStop(1, 'rgba(255,220,140,0)');
    g.fillStyle = glow; g.fillRect(it.x - 40, it.y - 62 - bob, 80, 80);
    desenharGranada(it.x - 9, it.y - 20 - bob, -0.25, 1.25); desenharGranada(it.x + 10, it.y - 18 - bob, 0.3, 1.25);
  }
}
function drawGranadaVoando(n) {
  const zs = Math.max(0.35, 1 - n.z / 260);
  g.fillStyle = `rgba(0,0,0,${0.35 * zs})`; g.beginPath(); g.ellipse(n.x, n.y, 10 * zs, 4 * zs, 0, 0, 7); g.fill();
  const pisca = n.fuse < 0.6 && Math.sin(n.t * 40) > 0;
  desenharGranada(n.x, n.y - n.z - 11, n.rot, 1.2, pisca);
  if (Math.random() < 0.5) puffs.push({ x: n.x + (Math.random() - .5) * 6, y: n.y - n.z - 26, vx: (Math.random() - .5) * 60, vy: -40, t: 0, life: 0.15, star: true });
}
function itensDrawItems() {
  return [...itens.map(it => ({ y: it.y, f: () => drawItem(it) })),
          ...granadasVoando.map(n => ({ y: n.y, f: () => drawGranadaVoando(n) }))];
}
// HUD: granadas no bolso (ao lado do tambor do revólver)
function drawItensHud() {
  const n = player.granadas || 0, x = W - 170, y = H - 66;
  g.globalAlpha = n ? 1 : 0.45;
  desenharGranada(x, y, -0.2, 1.4);
  g.font = 'bold 20px Georgia'; g.textAlign = 'left'; g.lineWidth = 5; g.strokeStyle = IT_CONT; g.fillStyle = '#f3e7c8';
  g.strokeText('x' + n, x + 16, y + 8); g.fillText('x' + n, x + 16, y + 8);
  g.font = '13px Georgia'; g.strokeText('Q', x - 4, y + 36); g.fillText('Q', x - 4, y + 36);
  g.globalAlpha = 1;
}
