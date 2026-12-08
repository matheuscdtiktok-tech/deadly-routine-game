// DEADLY ROUTINE — fases e diamantes (os colecionáveis).
// Uma fase é uma sequência de salas (mini-dungeons). Cada fase esconde 7 diamantes, um de cada cor,
// espalhados ao acaso pelas salas dela: no máximo UM por sala, e nem toda sala tem (a do chefe nunca tem).
// Eles ficam em cantos e câmaras longe da entrada, brilhando de leve. Quem sai da sala sem pegar, perdeu.
// O menu de pausa (menu.js) mostra as silhuetas dos 7 e vai pintando os que você pegou.
'use strict';

const FASES = [
  { nome: 'O PORÃO DO TEATRO', salas: 10, diamantes: 7, conceito: '../inimigos/grinner/conceito_v2_x4.png', recorte: [68, 0, 400, 400] },
];
// depois da última fase desenhada, as próximas repetem o molde com outro nome (provisório)
function dadosFase(i) {
  return FASES[i] || Object.assign({}, FASES[FASES.length - 1], { nome: 'MAIS FUNDO NO PORÃO', conceito: FASES[0].conceito });
}
// em que fase está a sala n, e qual sala da fase ela é
function faseDaSala(n) {
  let i = 0, ini = 1;
  while (n >= ini + dadosFase(i).salas) { ini += dadosFase(i).salas; i++; }
  return { i, fase: dadosFase(i), k: n - ini, ini };
}

const DIAM_CORES = [
  { nome: 'rubi', cor: '#e0403a' }, { nome: 'âmbar', cor: '#f08a2a' }, { nome: 'topázio', cor: '#f2d24a' },
  { nome: 'esmeralda', cor: '#4cc46a' }, { nome: 'água-marinha', cor: '#3ab4e0' }, { nome: 'safira', cor: '#4a6ae0' }, { nome: 'ametista', cor: '#b05ae0' },
];
const DIAM = { fase: -1, plano: [], pegos: new Set(), noChao: [], avisoT: 0, kills: 0, salaAtual: 1 };
window.DIAM = DIAM;

// começo de fase: sorteia em qual sala fica cada um dos 7 (um por sala, em salas diferentes; a última é a do chefe)
function iniciarFase(fi) {
  const f = dadosFase(fi);
  DIAM.fase = fi; DIAM.pegos = new Set();
  DIAM.plano = Array.from({ length: f.salas }, () => []);
  const ordem = Array.from({ length: Math.max(1, f.salas - 1) }, (_, i) => i).sort(() => Math.random() - .5);
  for (let c = 0; c < f.diamantes; c++) DIAM.plano[ordem[c % ordem.length]].push(c % DIAM_CORES.length);
}

// chamado pelo gerador (salas.js) toda vez que uma sala nova fica pronta
function sortearDiamantes(n) {
  if (n > DIAM.salaAtual) DIAM.kills += sala.kills;          // conta os inimigos da sala que ficou para trás
  DIAM.salaAtual = n;
  const { i, k } = faseDaSala(n);
  if (i !== DIAM.fase) iniciarFase(i);
  DIAM.noChao = [];
  const quer = (DIAM.plano[k] || []).filter(c => !DIAM.pegos.has(c));
  if (!quer.length || !MAPA.ok) return;
  // lugares bons: chão alcançável, longe da chegada, encostado numa parede ou atrás de algo (escondidinho)
  const d = bfs(celula(sala.inicio.x, sala.inicio.y)), cand = [];
  for (let j = 0; j < d.length; j++) {
    if (d[j] < 0 || NAV.bloq[j]) continue;
    const c = j % NAV.c, r = (j - c) / NAV.c, p = centro(j);
    if (camaraDe(p.x, p.y) === MAPA.ent) continue;
    if (Math.hypot(p.x - sala.inicio.x, p.y - sala.inicio.y) < 420) continue;
    if (Math.hypot(p.x - DOOR.x, p.y - DOOR.y) < 120) continue;
    if (window.itens && itens.some(it => Math.hypot(it.x - p.x, it.y - p.y) < 120)) continue;
    let vizBloq = 0;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (NAV.bloq[(r + dr) * NAV.c + c + dc]) vizBloq++;
    cand.push({ p, peso: 1 + vizBloq * 3 + d[j] / 20 });
  }
  for (const cor of quer) {
    if (!cand.length) break;
    let tot = cand.reduce((a, b) => a + b.peso, 0), x = Math.random() * tot, pi = 0;
    while (pi < cand.length - 1 && (x -= cand[pi].peso) > 0) pi++;
    const { p } = cand.splice(pi, 1)[0];
    for (let q = cand.length - 1; q >= 0; q--) if (Math.hypot(cand[q].p.x - p.x, cand[q].p.y - p.y) < 300) cand.splice(q, 1);
    DIAM.noChao.push({ cor, x: p.x, y: p.y + 4, t: Math.random() * 6, brilhoT: Math.random() });
  }
}

function updateDiamantes(dt) {
  if (!(window.FIM && FIM.on)) DIAM.tempo = (DIAM.tempo || 0) + dt;   // relógio da jogada (tela de vitória)
  DIAM.avisoT = Math.max(0, DIAM.avisoT - dt);
  for (const dm of DIAM.noChao) {
    dm.t += dt; dm.brilhoT -= dt;
    if (dm.brilhoT <= 0) { dm.brilhoT = 0.4 + Math.random() * 0.9; puffs.push({ x: dm.x + (Math.random() - .5) * 26, y: dm.y - 40 - Math.random() * 20, vx: 0, vy: -20, t: 0, life: 0.35, star: true }); }
    if (player.hp > 0 && Math.hypot(player.x - dm.x, (player.y - dm.y) * 1.4) < 42) {
      dm.dead = true; DIAM.pegos.add(dm.cor); DIAM.avisoT = 3;
      const tot = dadosFase(DIAM.fase).diamantes;
      sfx('diamante');
      popups.push({ x: dm.x, y: dm.y - 120, t: 0, text: `DIAMANTE! ${DIAM.pegos.size}/${tot}`, big: true });
      for (let k = 0; k < 16; k++) { const a = k / 16 * 6.28; puffs.push({ x: dm.x, y: dm.y - 40, vx: Math.cos(a) * 200, vy: Math.sin(a) * 140, t: 0, life: 0.45, star: true }); }
      flashes.push({ x: dm.x, y: dm.y - 40, a: 0, t: 0, life: 0.18, seed: Math.random() * 6.28 });
    }
  }
  remove(DIAM.noChao);
}

// ---------- desenho ----------
// diamante lapidado visto de frente; giro (-1..1) achata na horizontal para parecer que gira.
// cor = null desenha só a silhueta (o menu usa para os que faltam)
function desenharDiamante(c, x, y, s, cor, giro = 1) {
  const w = 17 * s * Math.max(0.18, Math.abs(giro)), top = -13 * s, mid = -5 * s, bot = 15 * s;
  const contorno = () => { c.beginPath(); c.moveTo(x - w, y + mid); c.lineTo(x - w * 0.55, y + top); c.lineTo(x + w * 0.55, y + top); c.lineTo(x + w, y + mid); c.lineTo(x, y + bot); c.closePath(); };
  c.save(); c.lineJoin = 'round';
  if (!cor) {
    contorno(); c.fillStyle = '#2a201a'; c.fill();
    c.strokeStyle = 'rgba(243,231,200,0.35)'; c.lineWidth = 2 * s; c.stroke();
    c.beginPath(); c.moveTo(x - w, y + mid); c.lineTo(x + w, y + mid); c.strokeStyle = 'rgba(243,231,200,0.18)'; c.lineWidth = 1.5 * s; c.stroke();
    c.restore(); return;
  }
  contorno(); c.fillStyle = cor; c.fill();
  // facetas: coroa clara, pavilhão com um lado escuro
  c.fillStyle = 'rgba(255,255,255,0.45)';
  c.beginPath(); c.moveTo(x - w * 0.55, y + top); c.lineTo(x + w * 0.1 * Math.sign(giro || 1), y + top); c.lineTo(x - w * 0.25, y + mid); c.lineTo(x - w, y + mid); c.closePath(); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.beginPath(); c.moveTo(x + w * 0.2, y + mid); c.lineTo(x + w, y + mid); c.lineTo(x, y + bot); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.2)';
  c.beginPath(); c.moveTo(x - w, y + mid); c.lineTo(x - w * 0.2, y + mid); c.lineTo(x, y + bot); c.closePath(); c.fill();
  contorno(); c.strokeStyle = '#0d0907'; c.lineWidth = 2.5 * s; c.stroke();
  c.beginPath(); c.moveTo(x - w, y + mid); c.lineTo(x + w, y + mid);
  c.moveTo(x - w * 0.25, y + mid); c.lineTo(x, y + bot); c.moveTo(x + w * 0.2, y + mid); c.lineTo(x, y + bot);
  c.strokeStyle = 'rgba(13,9,7,0.55)'; c.lineWidth = 1.4 * s; c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(x - w * 0.45, y + top + 4 * s, 1.8 * s, 0, 7); c.fill();       // brilho
  c.restore();
}

function diamantesDrawItems() {
  return DIAM.noChao.map(dm => ({ y: dm.y, f: () => {
    const fl = Math.sin(dm.t * 2.4) * 6, giro = Math.cos(dm.t * 2.2), cy = dm.y - 44 + fl;
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(dm.x, dm.y, 16 - fl * 0.6, 5, 0, 0, 7); g.fill();
    g.save(); g.globalCompositeOperation = 'lighter';
    const lg = g.createRadialGradient(dm.x, cy, 2, dm.x, cy, 60);
    lg.addColorStop(0, DIAM_CORES[dm.cor].cor + '88'); lg.addColorStop(1, DIAM_CORES[dm.cor].cor + '00');
    g.fillStyle = lg; g.fillRect(dm.x - 60, cy - 60, 120, 120); g.restore();
    desenharDiamante(g, dm.x, cy, 1.25, DIAM_CORES[dm.cor].cor, giro);
  } }));
}

// faixa no alto da tela quando pega um: os 7 da fase, com os pegos coloridos
function drawDiamantesHud() {
  if (DIAM.avisoT <= 0 || DIAM.fase < 0 || (window.MENU && MENU.aberto)) return;
  const tot = dadosFase(DIAM.fase).diamantes, a = Math.min(1, DIAM.avisoT / 0.4), y = 40 - (1 - a) * 30;
  g.save(); g.globalAlpha = a;
  const w = tot * 40 + 20;
  g.fillStyle = 'rgba(13,9,7,0.7)'; g.strokeStyle = '#c9a44c'; g.lineWidth = 2;
  g.beginPath(); g.roundRect ? g.roundRect(W / 2 - w / 2, y - 26, w, 52, 14) : g.rect(W / 2 - w / 2, y - 26, w, 52); g.fill(); g.stroke();
  for (let c = 0; c < tot; c++) {
    const pego = DIAM.pegos.has(c), x = W / 2 - w / 2 + 30 + c * 40;
    desenharDiamante(g, x, y, 0.95, pego ? DIAM_CORES[c].cor : null, pego ? Math.cos(performance.now() / 300 + c) : 1);
  }
  g.restore();
}
