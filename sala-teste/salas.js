// DEADLY ROUTINE — salas (mini-dungeons) e portas.
// Cada sala é uma pequena dungeon sorteada na hora: várias câmaras ligadas por corredores, com cores,
// piso, obstáculos (caixas, barris, caixões, lápides, pilares, candelabros), quadros e inimigos
// espalhados (dormindo até verem o jogador). Nada se repete de uma jogada para outra.
// Quando todos os inimigos morrem, a porta da câmara mais distante se abre. O jogador entra, a tela
// escurece e ele chega na dungeon seguinte pela porta de baixo, que bate atrás dele.
'use strict';

const CEL = 32;                                       // grade das salas (px)
const DOOR = { x: W / 2, y: 150, w: 92, h: 98 };             // porta de saída, na parede do fundo
const sala = {
  n: 1, spawned: 0, kills: 0, fila: [], spawnT: 0,         // fila: quem ainda vai aparecer ('g' Grinner, 'b' Pavio)
  saida: 'fechada', saidaK: 0,                       // fechada → abrindo → aberta
  entrada: null, entradaK: 0, entX: W / 2, entY: 700, lugarCam: null,           // (sala 2 em diante) aberta → fechando → fechada
  fase: 'jogo', fade: 0, entT: 0,                    // jogo | saindo | entrando
  inicio: { x: W / 2, y: ROOM.y + ROOM.h - 60 },     // onde o jogador volta se a vela apagar
};
let obst = [];                                        // obstáculos da sala: { x0, y0, x1, y1, h, tipo, ... }
let quadros = [];                                     // quadros pendurados na parede do fundo

// paletas: cada sala sorteia uma (nunca a mesma da sala anterior) e um tipo de piso
const LOOKS = [
  { wall: '#3a2a1f', stripe: '#2b1e16', base: '#5a4330', floor: [122, 96, 70], seam: '#3d2c20' },   // madeira velha
  { wall: '#3a1d20', stripe: '#28120f', base: '#5c2f2c', floor: [112, 86, 72], seam: '#3a2420' },   // papel de parede vinho
  { wall: '#1f2b26', stripe: '#141d19', base: '#33483e', floor: [104, 98, 78], seam: '#34301f' },   // verde de cemitério
  { wall: '#2b2735', stripe: '#1c1924', base: '#463f5c', floor: [98, 88, 92], seam: '#2e282c' },    // roxo de velório
  { wall: '#2c2a22', stripe: '#1d1b15', base: '#4a4434', floor: [116, 108, 88], seam: '#3a3428' },  // mostarda de porão
  { wall: '#1d2433', stripe: '#121826', base: '#34405a', floor: [92, 90, 100], seam: '#2a2830' },   // azul de necrotério
];
const PISOS = ['tabuas', 'xadrez', 'pedra'];
let lookAnterior = -1;

const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// obstáculos: tamanho em células (c×r), pegada dentro delas [dx, dy, largura, profundidade] e altura
const PROPS = {
  caixa:      { c: 2, r: 1, fp: [2, 4, 60, 26], h: 46 },
  caixote:    { c: 1, r: 1, fp: [2, 4, 28, 26], h: 38, tipo: 'caixa' },
  barril:     { c: 1, r: 1, fp: [3, 6, 26, 22], h: 50 },
  caixaoH:    { c: 3, r: 1, fp: [2, 3, 92, 28], h: 22, tipo: 'caixao' },
  caixaoV:    { c: 1, r: 3, fp: [2, 2, 28, 92], h: 22, tipo: 'caixao' },
  lapide:     { c: 2, r: 1, fp: [7, 12, 50, 16], h: 60 },
  pilar:      { c: 1, r: 1, fp: [1, 2, 30, 28], h: 116 },
  candelabro: { c: 1, r: 1, fp: [8, 10, 16, 12], h: 84 },
};
const TEMAS = {
  deposito:  ['caixa', 'caixa', 'caixote', 'caixote', 'barril', 'barril'],
  cemiterio: ['lapide', 'lapide', 'lapide', 'caixaoH', 'caixaoV', 'candelabro'],
  salao:     ['pilar', 'pilar', 'candelabro', 'candelabro', 'caixaoH', 'barril'],
};

// ---------- grade de navegação ----------
const NAV = { c: 0, r: 0, bloq: null, dist: null, pc: -1 };
function celula(x, y) {
  const c = Math.max(0, Math.min(NAV.c - 1, Math.floor((x - ROOM.x) / CEL)));
  const r = Math.max(0, Math.min(NAV.r - 1, Math.floor((y - ROOM.y) / CEL)));
  return r * NAV.c + c;
}
const centro = i => ({ x: ROOM.x + (i % NAV.c + 0.5) * CEL, y: ROOM.y + (Math.floor(i / NAV.c) + 0.5) * CEL });
function montarGrade() {
  NAV.c = ROOM.w / CEL; NAV.r = ROOM.h / CEL;
  NAV.bloq = new Uint8Array(NAV.c * NAV.r); NAV.pc = -1;
  for (let i = 0; i < NAV.bloq.length; i++) {
    const p = centro(i), c = i % NAV.c;
    // 1ª fileira e colunas das pontas: o corpo não chega no centro delas (limite da sala), não servem de passagem
    if (i < NAV.c || c === 0 || c === NAV.c - 1) { NAV.bloq[i] = 1; continue; }
    for (const b of obst) if (p.x > b.x0 - 12 && p.x < b.x1 + 12 && p.y > b.y0 - 10 && p.y < b.y1 + 10) { NAV.bloq[i] = 1; break; }
  }
}
// distância (em passos) de cada célula até a célula de partida; -1 = não alcança
function bfs(ini) {
  const d = new Int16Array(NAV.c * NAV.r).fill(-1), q = [ini]; d[ini] = 0;
  for (let k = 0; k < q.length; k++) {
    const i = q[k], c = i % NAV.c, r = (i - c) / NAV.c;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nc = c + dc, nr = r + dr; if (nc < 0 || nr < 0 || nc >= NAV.c || nr >= NAV.r) continue;
      const j = nr * NAV.c + nc; if (d[j] >= 0 || NAV.bloq[j]) continue;
      if (dr && dc && (NAV.bloq[r * NAV.c + nc] || NAV.bloq[nr * NAV.c + c])) continue;   // não corta quina
      d[j] = d[i] + 1; q.push(j);
    }
  }
  return d;
}

// linha livre entre dois pontos do chão (folga = largura do corpo)
function linhaLivre(ax, ay, bx, by, folga = 4) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 10);
  for (let k = 1; k < n; k++) {
    const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n;
    for (const b of obst) if (x > b.x0 - folga && x < b.x1 + folga && y > b.y0 - folga * 0.6 && y < b.y1 + folga * 0.6) return false;
  }
  return true;
}

// para onde o Grinner anda: reto se enxerga o jogador, senão segue o caminho da grade
function rumo(e) {
  const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (!obst.length || linhaLivre(e.x, e.y, player.x, player.y, 18)) return { x: dx / d, y: dy / d };
  const pc = celula(player.x, player.y);
  if (pc !== NAV.pc) { NAV.pc = pc; NAV.dist = bfs(pc); }
  const i = celula(e.x, e.y), c = i % NAV.c, r = (i - c) / NAV.c;
  let best = -1, bd = NAV.dist[i] >= 0 && !NAV.bloq[i] ? NAV.dist[i] : 1e9;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const nc = c + dc, nr = r + dr; if ((!dr && !dc) || nc < 0 || nr < 0 || nc >= NAV.c || nr >= NAV.r) continue;
    const j = nr * NAV.c + nc; if (NAV.dist[j] < 0) continue;
    if (dr && dc && (NAV.bloq[r * NAV.c + nc] || NAV.bloq[nr * NAV.c + c])) continue;
    if (NAV.dist[j] < bd) { bd = NAV.dist[j]; best = j; }
  }
  if (best < 0) return { x: dx / d, y: dy / d };
  const p = centro(best); empurrar(p, 17, 10);           // alvo sempre num ponto que o corpo alcança
  const px = p.x - e.x, py = p.y - e.y, pd = Math.hypot(px, py) || 1;
  return { x: px / pd, y: py / pd };
}

// empurra um corpo (pés em o.x, o.y; meia-largura rx, meia-profundidade ry) para fora dos obstáculos
function empurrar(o, rx = 14, ry = 8) {
  for (const b of obst) {
    const x0 = b.x0 - rx, x1 = b.x1 + rx, y0 = b.y0 - ry, y1 = b.y1 + ry;
    if (o.x > x0 && o.x < x1 && o.y > y0 && o.y < y1) {
      const m = Math.min(o.x - x0, x1 - o.x, o.y - y0, y1 - o.y);
      if (m === o.x - x0) o.x = x0; else if (m === x1 - o.x) o.x = x1; else if (m === o.y - y0) o.y = y0; else o.y = y1;
    }
  }
}

// a bala bateu em algo? usa o ponto do chão embaixo dela (b.y + altura do voo)
function balaBateu(b, dt) {
  if (b.h == null) b.h = 70;
  if (b.dh) b.h = Math.max(20, b.h + b.dh * Math.hypot(b.vx, b.vy) * dt);
  const gx = b.x, gy = b.y + b.h;
  if (gx < ROOM.x - 6 || gx > ROOM.x + ROOM.w + 6 || gy < ROOM.y - 4 || gy > ROOM.y + ROOM.h + 60 || b.y < -200 || b.y > WORLD.h) return true;
  for (const o of obst) if (gx > o.x0 && gx < o.x1 && gy > o.y0 && gy < o.y1) {
    if (o.explosivo && o.hp > 0) { o.hp--; sfx('clang', 0.7); if (o.hp <= 0) o.pavioT = 0.05; }
    return true;
  }
  return false;
}
// barril explosivo estoura: sai da sala (a grade de caminhos é refeita) e explode
function explodirBarril(o) {
  const i = obst.indexOf(o); if (i < 0) return;
  obst.splice(i, 1); montarGrade();
  if (window.explosao) explosao((o.x0 + o.x1) / 2, o.y1 - 4, { raio: 145, dano: 2, fonte: o, texto: 'BUUUM!' });
}
function updateBarris(dt) {
  for (const o of obst.slice()) {
    if (!o.explosivo) continue;
    if (o.hp === 1 && Math.random() < dt * 6) puffs.push({ x: (o.x0 + o.x1) / 2 + rnd(-6, 6), y: o.y0 - o.h, vx: rnd(-20, 20), vy: -50, t: 0, life: 0.8, dust: true });   // furado, soltando fumaça
    if (o.pavioT != null) { o.pavioT -= dt; if (o.pavioT <= 0) explodirBarril(o); }
  }
}

// um lugar livre no chão, alcançável e longe do jogador (para Grinners nascerem)
function lugarLivre(longe = 300) {
  const d = bfs(celula(player.x, player.y));
  const ok = [], perto = [];
  for (let i = 0; i < d.length; i++) {
    if (d[i] < 0 || NAV.bloq[i]) continue;
    const c = i % NAV.c, r = (i - c) / NAV.c;
    if (c < 1 || c > NAV.c - 2 || r < 1 || r > NAV.r - 2) continue;   // não grudado na parede
    const cm = sala.lugarCam != null && MAPA.ok ? MAPA.camaras[sala.lugarCam] : null;
    if (cm && (c < cm.c0 + 1 || c >= cm.c1 - 1 || r < cm.r0 + 1 || r >= cm.r1 - 1)) continue;   // na câmara sorteada
    const p = centro(i), dist = Math.hypot(p.x - player.x, p.y - player.y);
    if (todosInimigos().some(e => !isDown(e) && !e.dead && !e.morto && Math.hypot(e.x - p.x, e.y - p.y) < 80)) continue;
    (dist >= longe ? ok : perto).push({ p, dist });
  }
  let s;
  if (ok.length) s = pick(ok); else if (perto.length) { perto.sort((a, b) => b.dist - a.dist); s = perto[0]; }
  if (!s) return { x: ROOM.x + ROOM.w / 2, y: ROOM.y + ROOM.h / 2 };
  return { x: s.p.x + rnd(-6, 6), y: s.p.y + rnd(-6, 6) };
}
function pontoInicial() { return { x: sala.inicio.x, y: sala.inicio.y }; }

// ---------- inimigos da sala ----------
// cada mini-dungeon tem inimigos espalhados pelas câmaras (menos a da chegada); eles ficam
// "dormindo" até verem o jogador. fila: { t: 'g' Grinner | 'b' Pavio | 'r' Rádio, c: câmara }
function sortearInimigos(n) { return ri(1, Math.min(4, 1 + Math.ceil(n / 2))); }
function inimigosIniciais() { sala.fila = montarFila(1); sala.spawnT = 0; }
function montarFila(n) {
  if (window.CH_SALA && n === CH_SALA) return [];          // chefe.js: na arena só tem o chefe
  const f = [], cams = MAPA.camaras.map((_, i) => i).filter(i => i !== MAPA.ent && i !== MAPA.semInimigos);
  for (const c of cams) {
    const k = n === 1 ? 1 : sortearInimigos(n);
    for (let j = 0; j < k; j++) {
      let t = 'g';
      if (n === 1) t = f.length === 1 ? 'b' : 'g';
      else { const s = Math.random(); t = s < 0.3 ? 'b' : s < 0.55 ? 'r' : 'g'; }
      f.push({ t, c });
    }
  }
  if (n >= 2 && f.length >= 3) {                       // sempre pelo menos um de cada
    for (const t of ['r', 'b']) if (!f.some(q => q.t === t)) { const q = f.find(q => q.t === 'g' && f.filter(z => z.t === 'g').length > 1); if (q) q.t = t; }
  }
  return f;
}
const todosInimigos = () => [...grinners, ...(window.bombas || []), ...(window.radios || []), ...(window.mimicos || [])];
const vivos = () => (window.chefeVivo && chefeVivo()) || grinners.some(e => !isDown(e)) || (window.bombas && bombas.length > 0) || (window.radios && radios.some(r => !r.morto)) || (window.mimicoVivo && mimicoVivo());
// em qual câmara está um ponto (-1 = corredor)
function camaraDe(x, y) {
  return MAPA.camaras.findIndex(c => x >= c.x0 && x < c.x1 && y >= c.y0 && y < c.y1);
}
// um inimigo dormindo acorda quando vê o jogador (ou ele chega bem perto)
function acorda(e) {
  if (!e.dorme) return true;
  const d = Math.hypot(player.x - e.x, player.y - e.y);
  if (player.hp > 0 && (d < 260 || (d < 620 && linhaLivre(e.x, e.y, player.x, player.y, 4)))) { e.dorme = false; return true; }
  return false;
}
// o jogador morreu: quem estava vivo some e volta para a fila, na mesma câmara (a porta continua fechada)
function aoReviver() {
  const volta = (t, e) => { const c = camaraDe(e.x, e.y); sala.fila.push({ t, c: c >= 0 && c !== MAPA.ent ? c : pick(MAPA.camaras.map((_, i) => i).filter(i => i !== MAPA.ent)) }); sala.spawned--; };
  for (const e of grinners) if (!isDown(e)) { e.dead = true; volta('g', e); }
  remove(grinners); enemyBullets.length = 0;
  if (window.bombas) { for (const b of bombas) volta('b', b); bombas.length = 0; }
  if (window.radios) { for (const r of radios) if (!r.morto) { r.dead = true; volta('r', r); } remove(radios); }
  if (window.chefeReviver) chefeReviver();          // chefe.js
  if (window.bausReviver) bausReviver();            // baus.js: emboscada e mímicos
  sala.spawnT = 1;
}

// ---------- geração: mini-dungeon ----------
// O mapa é uma grade de "quadras"; cada quadra tem uma câmara de tamanho sorteado e as câmaras se ligam
// por corredores largos (uma árvore aleatória + às vezes um laço). O resto é parede maciça.
// A chegada é na câmara mais de baixo; a porta de saída fica na câmara mais longe dela.
const MAPA = { ok: false, cols: 0, rows: 0, sol: null, camaras: [], ent: 0, sai: 0, mini: null };
window.MAPA = MAPA;
const MW = 22, MH = 16;                                // tamanho de cada quadra (células)

function gerarSala(n) {
  const segredo = window.planoSegredo ? planoSegredo(n) : null;   // baus.js: cor do diamante da porta secreta (ou null)
  let li; do { li = Math.floor(Math.random() * LOOKS.length); } while (li === lookAnterior);
  lookAnterior = li;
  window.ROOM_LOOK = Object.assign({}, LOOKS[li], { piso: pick(PISOS) });

  for (let tent = 0; tent < 80; tent++) {
    // sala do chefe (chefe.js define CH_SALA): antessala embaixo + arena grande em cima
    const chefe = !!(window.CH_SALA && n === CH_SALA), mw = chefe ? 38 : MW, mh = chefe ? 25 : MH;
    const formas = chefe ? [[1, 2]] : n === 1 ? [[2, 1], [1, 2], [2, 2]] : n < 3 ? [[2, 2], [3, 2], [2, 2]] : [[2, 2], [3, 2], [2, 3], [3, 2]];
    const [mx, my] = pick(formas);
    const seg0 = segredo != null && tent < 60, OFF = seg0 ? 9 : 0;     // espaço em cima para a salinha da porta de diamante
    const cols = mx * mw + 2, rows = my * mh + 2 + OFF;
    ROOM.x = 64; ROOM.y = 64; ROOM.w = cols * CEL; ROOM.h = rows * CEL;
    WORLD.w = ROOM.w + 128; WORLD.h = ROOM.h + 128;
    const sol = new Uint8Array(cols * rows).fill(1);
    const cava = (c0, r0, c1, r1) => { for (let r = Math.max(1, r0); r < Math.min(rows - 1, r1); r++) for (let c = Math.max(1, c0); c < Math.min(cols - 1, c1); c++) sol[r * cols + c] = 0; };

    // quadras (nas maiores, às vezes some uma do canto: o mapa fica em L)
    let quadras = [];
    for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) quadras.push({ i, j });
    if (quadras.length >= 6 && Math.random() < 0.5) {
      const cantos = quadras.filter(q => (q.i === 0 || q.i === mx - 1) && (q.j === 0 || q.j === my - 1));
      const tira = pick(cantos); quadras = quadras.filter(q => q !== tira);
    }
    const cams = quadras.map(q => {
      const w = chefe ? (q.j === 0 ? 32 : ri(10, 13)) : ri(10, MW - 5), h = chefe ? (q.j === 0 ? 18 : ri(6, 8)) : ri(7, MH - 6);
      const c0 = 1 + q.i * mw + ri(2, mw - w - 3), r0 = 1 + OFF + q.j * mh + ri(3, mh - h - 3);
      return { i: q.i, j: q.j, c0, r0, c1: c0 + w, r1: r0 + h, viz: [] };
    });
    const achar = (i, j) => cams.find(c => c.i === i && c.j === j);
    // ligações: árvore aleatória (busca em profundidade) + às vezes um laço
    const ligs = [], visto = new Set();
    const dfs = (c) => {
      visto.add(c);
      const vs = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([di, dj]) => achar(c.i + di, c.j + dj)).filter(v => v && !visto.has(v)).sort(() => Math.random() - .5);
      for (const v of vs) if (!visto.has(v)) { ligs.push([c, v]); dfs(v); }
    };
    dfs(pick(cams));
    if (Math.random() < 0.5) {
      const extras = [];
      for (const a of cams) for (const b of cams) if (a !== b && Math.abs(a.i - b.i) + Math.abs(a.j - b.j) === 1 && !ligs.some(([x, y]) => (x === a && y === b) || (x === b && y === a)) && (a.i < b.i || a.j < b.j)) extras.push([a, b]);
      if (extras.length) ligs.push(pick(extras));
    }
    for (const c of cams) cava(c.c0, c.r0, c.c1, c.r1);
    const corredores = [];
    const cavaC = (c0, r0, c1, r1) => { cava(c0, r0, c1, r1); corredores.push([c0, r0, c1, r1]); };
    for (let [a, b] of ligs) {
      a.viz.push(b); b.viz.push(a);
      if (a.j === b.j) {                                         // lado a lado: corredor horizontal (3 de altura)
        if (a.i > b.i) [a, b] = [b, a];
        const ra = ri(a.r0, a.r1 - 3), rb = ri(b.r0, b.r1 - 3), cm = ri(a.c1, b.c0 - 4);
        cavaC(a.c1 - 1, ra, cm + 4, ra + 3); cavaC(cm, Math.min(ra, rb), cm + 4, Math.max(ra, rb) + 3); cavaC(cm, rb, b.c0 + 1, rb + 3);
      } else {                                                   // um em cima do outro: corredor vertical (4 de largura)
        if (a.j > b.j) [a, b] = [b, a];
        const ca = ri(a.c0, a.c1 - 4), cb = ri(b.c0, b.c1 - 4), rm = ri(a.r1, b.r0 - 3);
        cavaC(ca, a.r1 - 1, ca + 4, rm + 3); cavaC(Math.min(ca, cb), rm, Math.max(ca, cb) + 4, rm + 3); cavaC(cb, rm, cb + 4, b.r0 + 1);
      }
    }
    // chegada: câmara mais de baixo; saída: a mais longe dela (em número de corredores)
    const ent = cams.reduce((m, c) => c.r1 > m.r1 || (c.r1 === m.r1 && Math.random() < .5) ? c : m, cams[0]);
    const dist = new Map([[ent, 0]]), fila = [ent];
    while (fila.length) { const c = fila.shift(); for (const v of c.viz) if (!dist.has(v)) { dist.set(v, dist.get(c) + 1); fila.push(v); } }
    const maxD = Math.max(...dist.values());
    const sai = pick(cams.filter(c => dist.get(c) === maxD && c !== ent));
    if (!sai) continue;
    const S = (c, r) => c < 0 || r < 0 || c >= cols || r >= rows ? 1 : sol[r * cols + c];
    // porta de saída na parede de cima da câmara (parede maciça atrás dela)
    let dc = -1;
    for (let t = 0; t < 20 && dc < 0; t++) { const c = ri(sai.c0 + 2, sai.c1 - 3); if (S(c - 1, sai.r0 - 1) && S(c, sai.r0 - 1) && S(c + 1, sai.r0 - 1) && S(c, sai.r0 - 2)) dc = c; }
    if (dc < 0) continue;
    let ec = -1;
    for (let t = 0; t < 20 && ec < 0; t++) { const c = ri(ent.c0 + 2, ent.c1 - 3); if (S(c - 1, ent.r1) && S(c, ent.r1) && S(c + 1, ent.r1)) ec = c; }
    if (ec < 0) continue;
    DOOR.x = ROOM.x + (dc + 0.5) * CEL; DOOR.y = ROOM.y + sai.r0 * CEL;
    sala.entX = ROOM.x + (ec + 0.5) * CEL; sala.entY = ROOM.y + ent.r1 * CEL;
    // porta de diamante: na parede de cima de uma câmara do alto (nem a da chegada, nem a da saída),
    // um corredor curto sobe até uma salinha secreta, pequena e sem inimigos (baus.js põe o baú lá)
    let seg = null;
    if (seg0) {
      const hosts = cams.filter(c => c.j === 0 && c !== ent && c !== sai).sort(() => Math.random() - .5);
      for (const h of hosts) {
        for (let t = 0; t < 12 && !seg; t++) {
          const cc = ri(h.c0 + 1, h.c1 - 4);
          let ok = true;
          for (let c = cc - 1; c <= cc + 3 && ok; c++) for (let r = 1; r < h.r0; r++) if (!S(c, r)) { ok = false; break; }
          if (!ok) continue;
          const w = ri(8, 10), sr1 = h.r0 - 4, sr0 = sr1 - 5;
          const sc0 = Math.max(2, Math.min(cols - w - 2, cc + 1 - Math.floor(w / 2) + ri(-2, 2)));
          if (sc0 > cc || sc0 + w < cc + 3 || sr0 < 2) continue;
          for (let c = sc0 - 1; c <= sc0 + w && ok; c++) for (let r = sr0 - 1; r <= sr1; r++) if (!S(c, r)) { ok = false; break; }
          if (!ok) continue;
          cava(sc0, sr0, sc0 + w, sr1); cava(cc, sr1 - 1, cc + 3, h.r0 + 1);
          seg = { cc, hr0: h.r0, sc0, sr0, sc1: sc0 + w, sr1 };
        }
        if (seg) break;
      }
      if (!seg) continue;
    }

    // paredes maciças viram obstáculos (retângulos juntados)
    obst = [];
    const usado = new Uint8Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (!sol[r * cols + c] || usado[r * cols + c]) continue;
      let w = 1; while (c + w < cols && sol[r * cols + c + w] && !usado[r * cols + c + w]) w++;
      let h = 1; for (;;) { if (r + h >= rows) break; let ok = true; for (let k = 0; k < w; k++) if (!sol[(r + h) * cols + c + k] || usado[(r + h) * cols + c + k]) { ok = false; break; } if (!ok) break; h++; }
      for (let rr = r; rr < r + h; rr++) for (let k = 0; k < w; k++) usado[rr * cols + c + k] = 1;
      obst.push({ x0: ROOM.x + c * CEL, y0: ROOM.y + r * CEL, x1: ROOM.x + (c + w) * CEL, y1: ROOM.y + (r + h) * CEL, tipo: 'solido', h: 0 });
    }

    // obstáculos dentro das câmaras (longe das paredes, dos corredores e das portas)
    const ocup = Uint8Array.from(sol), reserva = new Uint8Array(cols * rows);
    const marca = (arr, c0, r0, c1, r1) => { for (let r = Math.max(0, r0); r < Math.min(rows, r1); r++) for (let c = Math.max(0, c0); c < Math.min(cols, c1); c++) arr[r * cols + c] = 1; };
    const livre = (c0, r0, c1, r1) => {
      if (c0 < 0 || r0 < 0 || c1 > cols || r1 > rows) return false;
      for (let r = Math.max(0, r0 - 1); r < Math.min(rows, r1 + 1); r++) for (let c = Math.max(0, c0 - 1); c < Math.min(cols, c1 + 1); c++) if (ocup[r * cols + c]) return false;
      for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (reserva[r * cols + c]) return false;
      return true;
    };
    for (const [c0, r0, c1, r1] of corredores) marca(reserva, c0 - 1, r0 - 1, c1 + 1, r1 + 1);
    marca(reserva, dc - 2, sai.r0, dc + 3, sai.r0 + 4);
    marca(reserva, ec - 2, ent.r1 - 4, ec + 3, ent.r1);
    if (seg) marca(reserva, seg.cc - 2, seg.hr0, seg.cc + 5, seg.hr0 + 4);
    let pc = -1, pr = -1;
    if (n === 1) { pc = ri(ent.c0 + 2, ent.c1 - 3); pr = ri(ent.r0 + 1, Math.max(ent.r0 + 1, ent.r1 - 6)); marca(reserva, pc - 1, pr - 1, pc + 2, pr + 2); }
    const por = (c0, r0, c, r, tipo, h, fp) => {
      marca(ocup, c0, r0, c0 + c, r0 + r);
      const x = ROOM.x + c0 * CEL, y = ROOM.y + r0 * CEL;
      obst.push(Object.assign({ x0: x + fp[0], y0: y + fp[1], x1: x + fp[0] + fp[2], y1: y + fp[1] + fp[3] }, { tipo, h }));
    };
    for (const cm of cams) {
      const tema = pick(Object.keys(TEMAS)), area = (cm.c1 - cm.c0) * (cm.r1 - cm.r0), arena = chefe && cm === sai;
      const total = arena ? 4 : ri(2, 3 + Math.round(area / 45));
      for (let k = 0; k < total; k++) {
        const nome = arena ? 'pilar' : Math.random() < 0.75 ? pick(TEMAS[tema]) : pick(Object.keys(PROPS));   // arena: só pilares
        const P = PROPS[nome];
        const fileira = nome === 'lapide' && Math.random() < 0.6 ? ri(2, 3) : 1;
        for (let t = 0; t < 20; t++) {
          const c0 = ri(cm.c0 + 1, cm.c1 - (P.c + 1) * fileira), r0 = ri(cm.r0 + 1, cm.r1 - P.r - 1);
          let cabe = true;
          for (let f = 0; f < fileira; f++) if (!livre(c0 + f * (P.c + 1), r0, c0 + f * (P.c + 1) + P.c, r0 + P.r)) cabe = false;
          if (!cabe) continue;
          for (let f = 0; f < fileira; f++) por(c0 + f * (P.c + 1), r0, P.c, P.r, P.tipo || nome, P.h, P.fp);
          break;
        }
      }
      if (Math.random() < 0.45) for (let k = ri(1, 2); k > 0; k--) {          // barris explosivos
        for (let t = 0; t < 20; t++) {
          const c0 = ri(cm.c0 + 1, cm.c1 - 2), r0 = ri(cm.r0 + 1, cm.r1 - 2);
          if (!livre(c0, r0, c0 + 1, r0 + 1)) continue;
          por(c0, r0, 1, 1, 'barrilx', PROPS.barril.h, PROPS.barril.fp); Object.assign(obst[obst.length - 1], { explosivo: true, hp: 2 });
          break;
        }
      }
    }

    // tudo alcançável a partir da chegada
    montarGrade();
    const iniX = sala.entX, iniY = sala.entY - 40;
    const d = bfs(celula(iniX, iniY));
    let livres = 0, alcanca = 0;
    for (let i = 0; i < d.length; i++) if (!NAV.bloq[i]) { livres++; if (d[i] >= 0) alcanca++; }
    if (d[celula(DOOR.x, DOOR.y + 48)] < 0) continue;
    if (n === 1 && d[pc + pr * cols] < 0) continue;
    if (alcanca < livres * 0.97) continue;
    // a porta de diamante entra depois do teste (fechada, a salinha fica fora de alcance)
    let segInfo = null;
    if (seg) {
      const px0 = ROOM.x + seg.cc * CEL, py1 = ROOM.y + seg.hr0 * CEL;
      const porta = { x0: px0, y0: py1 - 3 * CEL, x1: px0 + 3 * CEL, y1: py1 + 4, tipo: 'portaD', h: 0, semImg: true };
      obst.push(porta); montarGrade();
      segInfo = Object.assign({}, seg, { cor: segredo, porta, x: px0 + 1.5 * CEL, y: py1, aberto: false, k: 0, nevoa: 1,
        sala: { x0: ROOM.x + seg.sc0 * CEL, y0: ROOM.y + seg.sr0 * CEL, x1: ROOM.x + seg.sc1 * CEL, y1: ROOM.y + seg.sr1 * CEL } });
    }

    // deu certo
    Object.assign(MAPA, { ok: true, cols, rows, sol, ent: cams.indexOf(ent), sai: cams.indexOf(sai), arena: chefe ? cams.indexOf(sai) : -1, segredo: segInfo, semInimigos: -1,
      camaras: cams.map(c => ({ c0: c.c0, r0: c.r0, c1: c.c1, r1: c.r1, x0: ROOM.x + c.c0 * CEL, y0: ROOM.y + c.r0 * CEL, x1: ROOM.x + c.c1 * CEL, y1: ROOM.y + c.r1 * CEL })) });
    sala.inicio = { x: iniX, y: iniY };
    if (n === 1) { pickup.x = ROOM.x + (pc + 0.5) * CEL; pickup.y = ROOM.y + (pr + 0.5) * CEL + 10; }
    for (const o of obst) prepararObstaculo(o);
    sortearQuadros();
    montarMinimapa();
    if (window.prepararChefe) prepararChefe(n);           // chefe.js
    if (window.sortearArmadilhas) sortearArmadilhas(n);   // armadilhas.js: espinhos e serras
    if (window.sortearItens) sortearItens(n);
    if (window.sortearDiamantes) sortearDiamantes(n);   // diamantes.js: os colecionáveis desta sala (se houver)
    if (window.sortearBaus) sortearBaus(n);             // baus.js: baú, emboscada, mímico, salinha do diamante
    cam.snap = true;
    return;
  }
  console.warn('gerarSala: nenhuma tentativa serviu');
}

// quadros pendurados nas paredes de cima das câmaras
function sortearQuadros() {
  quadros = [];
  const S = (c, r) => c < 0 || r < 0 || c >= MAPA.cols || r >= MAPA.rows ? 1 : MAPA.sol[r * MAPA.cols + c];
  for (const cm of MAPA.camaras) {
    for (let k = ri(0, 2), t = 0; k > 0 && t < 20; t++) {
      const c = ri(cm.c0 + 1, cm.c1 - 2), w = ri(34, 48), h = Math.round(w * rnd(1.1, 1.3));
      if (!(S(c - 1, cm.r0 - 1) && S(c, cm.r0 - 1) && S(c + 1, cm.r0 - 1) && S(c, cm.r0 - 2) && S(c, cm.r0 - 3))) continue;
      const x = ROOM.x + (c + 0.5) * CEL;
      if (Math.abs(x - DOOR.x) < DOOR.w / 2 + w / 2 + 14 && Math.abs(DOOR.y - cm.y0) < 4) continue;
      if (MAPA.segredo && Math.abs(x - MAPA.segredo.x) < 48 + w / 2 + 16 && Math.abs(MAPA.segredo.y - cm.y0) < 4) continue;
      if (quadros.some(q => Math.abs(q.x - x) < (q.w + w) / 2 + 20 && q.y0 === cm.y0)) continue;
      quadros.push({ x, y: cm.y0 - 52, y0: cm.y0, w, h, oval: Math.random() < 0.5, tipo: ri(0, 2) }); k--;
    }
  }
}

// minimapa: chão em miniatura (3 px por célula), desenhado uma vez por sala
function montarMinimapa() {
  const s = 3, cv = document.createElement('canvas'); cv.width = MAPA.cols * s; cv.height = MAPA.rows * s;
  const m = cv.getContext('2d'); m.fillStyle = 'rgba(214,190,150,0.55)';
  const sg = MAPA.segredo, oculto = (c, r) => sg && !sg.aberto && ((r <= sg.hr0 - 4 && c >= sg.sc0 - 1 && c <= sg.sc1) || (r < sg.hr0 && c >= sg.cc && c < sg.cc + 3));
  for (let r = 0; r < MAPA.rows; r++) for (let c = 0; c < MAPA.cols; c++) if (!MAPA.sol[r * MAPA.cols + c] && !oculto(c, r)) m.fillRect(c * s, r * s, s, s);
  MAPA.mini = cv;
}

// ---------- desenho dos obstáculos ----------
// cada obstáculo é desenhado uma vez numa imagem própria; no jogo ela é cortada em fatias de 32 px
// de profundidade, e cada fatia entra na ordem de profundidade junto com os personagens
const CONT = '#0d0907';
function prepararObstaculo(o) {
  if (o.tipo === 'solido' || o.semImg) return;       // parede maciça da dungeon: vai pintada no chão (desenharMapa)
  const P = 8, fw = o.x1 - o.x0, fd = o.y1 - o.y0;
  const cv = document.createElement('canvas'); cv.width = fw + 2 * P; cv.height = fd + o.h + 2 * P;
  const f = cv.getContext('2d'); f.lineJoin = 'round';
  desenharObstaculo(f, o.tipo, P, P + o.h, fw, fd, o.h, window.ROOM_LOOK, o);
  o.img = cv; o.ix = o.x0 - P; o.iy = o.y0 - o.h - P;
  o.fatias = [];                                     // [a, b) em y de tela + profundidade
  const m = Math.max(1, Math.ceil(fd / CEL));
  for (let k = 0; k < m; k++) {
    const a = k === 0 ? o.iy : o.y0 - o.h + k * CEL;
    const b = k === m - 1 ? o.iy + cv.height : o.y0 - o.h + (k + 1) * CEL;
    o.fatias.push({ a, b, y: k === m - 1 ? o.y1 : o.y0 + (k + 1) * CEL });
  }
}

// prisma: o mesmo contorno empilhado de 0 até h (vista 3/4), com contorno preto por fora
function prisma(f, caminho, h, lado, topo) {
  f.lineWidth = 6; f.strokeStyle = CONT;
  for (let o = 0; o <= h; o += 2) { caminho(-o); f.stroke(); }
  f.fillStyle = lado;
  for (let o = 0; o <= h; o++) { caminho(-o); f.fill(); }
  caminho(-h); f.fillStyle = topo; f.fill(); f.lineWidth = 3; f.stroke();
}
function caixa3d(f, x, y, w, d, h, topo, frente) {
  f.fillStyle = frente; f.fillRect(x, y + d - h, w, h);
  f.fillStyle = topo; f.fillRect(x, y - h, w, d);
  f.lineWidth = 3; f.strokeStyle = CONT; f.strokeRect(x, y - h, w, d + h);
  f.beginPath(); f.moveTo(x, y + d - h); f.lineTo(x + w, y + d - h); f.stroke();
}
// x, y = canto de trás-esquerdo da pegada (no chão); w × d = pegada; h = altura
function desenharObstaculo(f, tipo, x, y, w, d, h, L, o) {
  if (tipo === 'parede') {
    caixa3d(f, x, y, w, d, h, '#22170f', L.wall);
    const fy = y + d - h;
    f.fillStyle = L.stripe; for (let sx = x + 10; sx < x + w - 4; sx += 16) f.fillRect(sx, fy + 8, 4, h - 22);
    f.fillStyle = L.base; f.fillRect(x + 2, y + d - 14, w - 4, 12);
    f.fillStyle = 'rgba(255,230,190,0.10)'; f.fillRect(x + 4, y - h + 4, w - 8, 3);
    f.fillStyle = 'rgba(0,0,0,0.25)'; f.fillRect(x + 2, fy + 2, w - 4, 6);           // sombra do beiral
    f.lineWidth = 3; f.strokeStyle = CONT; f.strokeRect(x, y - h, w, d + h);
    f.beginPath(); f.moveTo(x, fy); f.lineTo(x + w, fy); f.moveTo(x, y + d - 14); f.lineTo(x + w, y + d - 14); f.stroke();
  } else if (tipo === 'pilar') {
    caixa3d(f, x + 3, y, w - 6, d, h - 8, '#7a736c', '#5d5650');
    f.fillStyle = '#433d38'; for (let yy = y + d - 18; yy > y + d - h + 10; yy -= 18) f.fillRect(x + 5, yy, w - 10, 2);
    caixa3d(f, x - 2, y + 4, w + 4, d - 4, 10, '#6a635c', '#4a443e');                // base
    caixa3d(f, x - 3, y - h + 14, w + 6, d, 8, '#8a837b', '#57504a');                  // capitel
  } else if (tipo === 'caixa') {
    caixa3d(f, x, y, w, d, h, '#8d6538', '#6e4a2a');
    f.strokeStyle = '#5a3b20'; f.lineWidth = 2;
    for (let yy = y - h + 8; yy < y + d - h - 2; yy += 8) { f.beginPath(); f.moveTo(x + 3, yy); f.lineTo(x + w - 3, yy); f.stroke(); }
    const fy = y + d - h;
    f.strokeStyle = '#4a3019'; f.lineWidth = 4; f.strokeRect(x + 4, fy + 4, w - 8, h - 8);
    f.beginPath(); f.moveTo(x + 6, fy + 6); f.lineTo(x + w - 6, y + d - 6); f.moveTo(x + w - 6, fy + 6); f.lineTo(x + 6, y + d - 6); f.stroke();
    f.lineWidth = 3; f.strokeStyle = CONT; f.strokeRect(x, y - h, w, d + h);
  } else if (tipo === 'barril' || tipo === 'barrilx') {
    const cx = x + w / 2, cy = y + d / 2, rx = w / 2, ry = d / 2, x2 = tipo === 'barrilx';
    prisma(f, o2 => { f.beginPath(); f.ellipse(cx, cy + o2, rx, ry, 0, 0, 7); }, h, x2 ? '#a3291d' : '#7a4e2c', x2 ? '#c23a2b' : '#94643a');
    if (x2) {                                         // caveira de perigo no barril vermelho
      const sy = cy - h * 0.5 + 2;
      f.fillStyle = '#f3ead2'; f.strokeStyle = CONT; f.lineWidth = 1.5;
      f.beginPath(); f.arc(cx, sy - 2, 6, 0, 7); f.fill(); f.stroke(); f.fillRect(cx - 3.5, sy + 2, 7, 4); f.strokeRect(cx - 3.5, sy + 2, 7, 4);
      f.fillStyle = CONT; f.beginPath(); f.arc(cx - 2.3, sy - 2.5, 1.6, 0, 7); f.arc(cx + 2.3, sy - 2.5, 1.6, 0, 7); f.fill();
      f.strokeStyle = '#f3ead2'; f.lineWidth = 2; f.beginPath(); f.moveTo(cx - 10, sy + 9); f.lineTo(cx + 10, sy - 9); f.moveTo(cx - 10, sy - 9); f.lineTo(cx + 10, sy + 9); f.stroke();
      f.fillStyle = '#f3ead2'; f.font = 'bold 7px Georgia'; f.textAlign = 'center'; f.fillText('PERIGO', cx, cy - h + 16);
    }
    f.strokeStyle = '#2e2a28'; f.lineWidth = 4;
    for (const k of [0.22, 0.78]) { f.beginPath(); f.ellipse(cx, cy - h * k, rx, ry, 0, 0.15, Math.PI - 0.15); f.stroke(); }
    f.strokeStyle = '#6a4226'; f.lineWidth = 2; f.beginPath(); f.ellipse(cx, cy - h, rx * 0.6, ry * 0.6, 0, 0, 7); f.stroke();
    f.fillStyle = 'rgba(255,230,190,0.15)'; f.fillRect(cx - rx + 4, cy - h + 4, 3, h - 8);
  } else if (tipo === 'caixao') {
    const deitado = w > d;
    const pts = deitado
      ? [[0, .5], [.26, 0], [1, .14], [1, .86], [.26, 1]]
      : [[.5, 0], [1, .26], [.86, 1], [.14, 1], [0, .26]];
    const caminho = o2 => { f.beginPath(); pts.forEach(([a, b], i) => f[i ? 'lineTo' : 'moveTo'](x + a * w, y + b * d + o2)); f.closePath(); };
    prisma(f, caminho, h, '#3a221c', '#5a3428');
    // tampa: friso e cruz de latão
    f.save(); f.translate(x + w / 2, y + d / 2 - h); f.scale(0.78, 0.7); f.translate(-(x + w / 2), -(y + d / 2));
    caminho(0); f.strokeStyle = '#3a1f18'; f.lineWidth = 3; f.stroke(); f.restore();
    const kx = deitado ? x + w * 0.3 : x + w / 2, ky = (deitado ? y + d / 2 : y + d * 0.3) - h;
    f.fillStyle = '#c9a44c'; f.strokeStyle = CONT; f.lineWidth = 2;
    f.beginPath(); f.rect(kx - 2, ky - 7, 4, 14); f.rect(kx - 6, ky - 3, 12, 4); f.fill(); f.stroke();
  } else if (tipo === 'lapide') {
    // monte de terra, depois a pedra (de frente, com espessura)
    f.fillStyle = '#3b2c20';
    f.beginPath(); f.ellipse(x + w / 2, y + d + 2, w / 2 + 6, 6, 0, 0, 7); f.fill();
    const forma = o2 => { const r = w / 2 - 4, bx = x + 4, by = y + d + o2; f.beginPath(); f.moveTo(bx, by); f.lineTo(bx, by - h + r); f.arc(bx + r, by - h + r, r, Math.PI, 0); f.lineTo(bx + 2 * r, by); f.closePath(); };
    f.lineWidth = 6; f.strokeStyle = CONT; for (let k = -d; k <= 0; k += 2) { forma(k); f.stroke(); }
    f.fillStyle = '#5f5a55'; for (let k = -d; k < 0; k++) { forma(k); f.fill(); }
    forma(0); f.fillStyle = '#8d8882'; f.fill(); f.lineWidth = 3; f.stroke();
    f.fillStyle = '#4a4540'; f.font = 'bold 11px Georgia'; f.textAlign = 'center';
    f.fillText(pick(['R.I.P.', 'R.I.P.', 'HA HA', '† † †', 'SORRIA']), x + w / 2, y + d - h + 30);
    f.strokeStyle = '#4a4540'; f.lineWidth = 2; f.beginPath();                       // rachadura
    const rx0 = x + rnd(10, w - 10); f.moveTo(rx0, y + d - h + 8); f.lineTo(rx0 + 5, y + d - h + 18); f.lineTo(rx0 - 2, y + d - h + 24); f.stroke();
    f.fillStyle = 'rgba(255,255,255,0.12)'; f.fillRect(x + 8, y + d - h + 14, 3, h - 22);
  } else if (tipo === 'candelabro') {
    const cx = x + w / 2, by = y + d / 2;
    f.fillStyle = '#1e1814'; f.strokeStyle = CONT; f.lineWidth = 3;
    f.beginPath(); f.ellipse(cx, by, w / 2 + 2, d / 2 + 1, 0, 0, 7); f.fill(); f.stroke();      // pé
    f.fillStyle = '#2d2620'; f.fillRect(cx - 3, by - h + 26, 6, h - 26); f.strokeRect(cx - 3, by - h + 26, 6, h - 26);
    f.lineWidth = 5; f.strokeStyle = CONT; f.beginPath(); f.moveTo(cx - 20, by - h + 22); f.quadraticCurveTo(cx, by - h + 40, cx + 20, by - h + 22); f.stroke();
    f.lineWidth = 3; f.strokeStyle = '#3a312a'; f.stroke();
    o.chamas = [];
    for (const dx of [-20, 0, 20]) {
      const top = by - h + (dx ? 10 : 2), alt = dx ? 14 : 24;
      f.fillStyle = '#efe3c4'; f.strokeStyle = CONT; f.lineWidth = 2;
      f.fillRect(cx + dx - 3, top, 6, alt); f.strokeRect(cx + dx - 3, top, 6, alt);
      o.chamas.push({ lx: cx + dx, ly: top - 1 });                                     // na imagem do obstáculo
    }
  }
}

// itens para o desenho em ordem de profundidade (game.js junta com jogador e Grinners)
function obstacleDrawItems() {
  const it = [];
  for (const o of obst) {
    if (!o.img) continue;
    for (let k = 0; k < o.fatias.length; k++) {
      const s = o.fatias[k], last = k === o.fatias.length - 1;
      it.push({ y: s.y, f: () => {
        g.drawImage(o.img, 0, s.a - o.iy, o.img.width, s.b - s.a, o.ix, s.a, o.img.width, s.b - s.a);
        if (last && o.chamas) desenharChamas(o);
      } });
    }
  }
  return it;
}
function desenharChamas(o) {
  const t = performance.now() / 1000;
  for (const c of o.chamas) {
    const x = o.ix + c.lx, y = o.iy + c.ly, fl = 1 + Math.sin(t * 13 + c.lx) * 0.15 + Math.sin(t * 7.3 + c.lx * 2) * 0.1;
    g.save(); g.globalCompositeOperation = 'lighter';
    const lg = g.createRadialGradient(x, y, 2, x, y, 70 * fl);
    lg.addColorStop(0, 'rgba(255,190,100,0.22)'); lg.addColorStop(1, 'rgba(255,190,100,0)');
    g.fillStyle = lg; g.fillRect(x - 70, y - 70, 140, 140); g.restore();
    g.fillStyle = '#ffd36a'; g.strokeStyle = CONT; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y - 12 * fl); g.quadraticCurveTo(x + 6, y - 2, x, y + 2); g.quadraticCurveTo(x - 6, y - 2, x, y - 12 * fl); g.fill(); g.stroke();
  }
}

// no chão (floorCanvas): sombras dos obstáculos
function drawObstacleShadows(f) {
  f.fillStyle = 'rgba(0,0,0,0.32)';
  for (const o of obst) {
    if (o.tipo === 'solido' || o.semImg) continue;
    if (o.tipo === 'parede') { f.fillRect(o.x0 - 4, o.y1, o.x1 - o.x0 + 14, 12); f.fillRect(o.x1, o.y0 + 6, 10, o.y1 - o.y0); continue; }
    f.beginPath(); f.ellipse((o.x0 + o.x1) / 2 + 4, o.y1 - 2, (o.x1 - o.x0) / 2 + 8, Math.max(7, (o.y1 - o.y0) / 2), 0, 0, 7); f.fill();
  }
}
// na parede do fundo: quadros tortos com retratos sorridentes
function drawBackWallDeco(f) {
  for (const q of quadros) {
    const cy = q.y != null ? q.y : ROOM.y - 62, x = q.x - q.w / 2, y = cy - q.h / 2;
    f.save(); f.translate(q.x, cy); f.rotate((q.tipo - 1) * 0.05); f.translate(-q.x, -cy);
    f.fillStyle = 'rgba(0,0,0,0.35)'; f.fillRect(x + 4, y + 5, q.w, q.h);
    f.lineWidth = 3; f.strokeStyle = CONT;
    f.fillStyle = '#8a6a2a';
    if (q.oval) { f.beginPath(); f.ellipse(q.x, cy, q.w / 2, q.h / 2, 0, 0, 7); f.fill(); f.stroke(); }
    else { f.fillRect(x, y, q.w, q.h); f.strokeRect(x, y, q.w, q.h); }
    f.fillStyle = '#1b1310';
    if (q.oval) { f.beginPath(); f.ellipse(q.x, cy, q.w / 2 - 6, q.h / 2 - 6, 0, 0, 7); f.fill(); }
    else f.fillRect(x + 6, y + 6, q.w - 12, q.h - 12);
    // retrato: cabeça pálida, olhos vazios, sorriso enorme
    const r = q.w * 0.22;
    f.fillStyle = '#0b0807'; f.fillRect(q.x - r * 0.9, cy + r * 0.8, r * 1.8, q.h / 2 - r - 4);      // terno
    f.fillStyle = '#e8dcc0'; f.beginPath(); f.arc(q.x, cy - 2, r, 0, 7); f.fill();
    f.fillStyle = '#0b0807'; f.beginPath(); f.arc(q.x - r * 0.4, cy - r * 0.3, r * 0.28, 0, 7); f.arc(q.x + r * 0.4, cy - r * 0.3, r * 0.28, 0, 7); f.fill();
    f.strokeStyle = '#0b0807'; f.lineWidth = 2; f.beginPath(); f.arc(q.x, cy + r * 0.05, r * 0.6, 0.25, Math.PI - 0.25); f.stroke();
    f.restore();
  }
}

// conta quem nasceu e quem morreu nesta sala (embrulha as funções do grinner.js)
const _spawnGrinner = spawnGrinner;
spawnGrinner = function () { const ok = G.ok; _spawnGrinner(); if (ok) sala.spawned++; };
const _killGrinner = killGrinner;
killGrinner = function (e, a, h) { sala.kills++; return _killGrinner(e, a, h); };
if (window.spawnRadio) {               // radio.js: o Rádio conta igual
  const _spawnRadio = spawnRadio; spawnRadio = function () { _spawnRadio(); sala.spawned++; };
  const _matarRadio = matarRadio; matarRadio = function (e, a) { sala.kills++; return _matarRadio(e, a); };
}
if (window.spawnBomba) {               // bomba.js: o Pavio conta igual (explodir = morrer)
  const _spawnBomba = spawnBomba; spawnBomba = function () { _spawnBomba(); sala.spawned++; };
  const _explodirBomba = explodirBomba; explodirBomba = function (e) { sala.kills++; return _explodirBomba(e); };
}

// com a porta aberta, o jogador pode entrar no vão
function roomMinY(x) {
  return ROOM.y + 30;                                  // as paredes da dungeon são obstáculos (empurrar)
}

function abrirPorta() {
  sala.saida = 'abrindo'; sala.saidaK = 0;
  sfx('porta-abrir');
  popups.push({ x: DOOR.x, y: DOOR.y - 20, t: 0, text: 'a porta se abriu…' });
  popups.push({ x: player.x, y: player.y - 190, t: 0, text: 'a saída se abriu!' });
  for (let i = 0; i < 10; i++) puffs.push({ x: DOOR.x + (Math.random() - .5) * DOOR.w, y: DOOR.y + 4, vx: (Math.random() - .5) * 80, vy: 20 + Math.random() * 40, t: 0, life: 0.6, dust: true });
}

function novaSala() {
  sala.n++;
  gerarSala(sala.n);
  buildRoom();                                         // chão novo: as manchas de tinta ficam na sala de trás
  for (const arr of [grinners, ...(window.bombas ? [bombas, explosoes] : []), ...(window.radios ? [radios] : []), flyingArms, inkDrops, enemyBullets, bullets, casings, puffs, popups, flashes]) arr.length = 0;
  player.x = sala.inicio.x; player.y = sala.inicio.y; player.vx = 0; player.vy = 0; player.dir = 8;   // entrando, de costas
  Object.assign(sala, { spawned: 0, kills: 0, fila: montarFila(sala.n), spawnT: 99,
    saida: 'fechada', saidaK: 0, entrada: 'aberta', entradaK: 0, fase: 'entrando', entT: 0 });
}

function baterPorta() {
  sala.entrada = 'fechada'; sala.spawnT = 0.8;
  sfx('porta-bater'); shake = 12;
  const y = sala.entY;
  for (let i = 0; i < 14; i++) puffs.push({ x: sala.entX + (Math.random() - .5) * 110, y: y - 6, vx: (Math.random() - .5) * 160, vy: -Math.random() * 70, t: 0, life: 0.5, dust: true });
  popups.push({ x: sala.entX, y: y - 70, t: 0, text: 'BLAM!', big: true });
}

function updateRooms(dt) {
  updateBarris(dt);
  if (sala.n > 1 && sala.entT < 3) sala.entT += dt;           // relógio da chegada (título, porta batendo)
  if (sala.saida === 'abrindo') { sala.saidaK = Math.min(1, sala.saidaK + dt / 0.8); if (sala.saidaK >= 1) sala.saida = 'aberta'; }
  if (sala.entrada === 'fechando') { sala.entradaK = Math.min(1, sala.entradaK + dt / 0.16); if (sala.entradaK >= 1) baterPorta(); }

  if (sala.fase === 'saindo') { sala.fade = Math.min(1, sala.fade + dt / 0.35); if (sala.fade >= 1) novaSala(); return; }
  if (sala.fase === 'entrando') {
    sala.fade = Math.max(0, sala.fade - dt / 0.4);
    if (sala.entT > 0.6 && sala.entrada === 'aberta') sala.entrada = 'fechando';
    if (sala.fade <= 0 && sala.entrada === 'fechada') sala.fase = 'jogo';
  }
  // os Grinners da sala surgem um a um depois que a porta bate
  // os inimigos de cada câmara aparecem logo (dormindo) depois que a porta bate
  while (sala.fila.length && G.ok && (sala.spawnT -= dt) <= 0) {
    const q = sala.fila.shift();
    const arr = q.t === 'b' && window.spawnBomba ? bombas : q.t === 'r' && window.spawnRadio ? radios : grinners, n0 = arr.length;
    sala.lugarCam = q.c;
    if (arr === bombas) spawnBomba(); else if (arr === grinners) spawnGrinner(); else spawnRadio();
    sala.lugarCam = null;
    if (arr.length > n0) arr[arr.length - 1].dorme = true;
    sala.spawnT = 0.08; dt = 0;
  }

  // sala limpa? (todos que nasceram aqui morreram)
  if (sala.saida === 'fechada' && !(window.CH_SALA && sala.n === CH_SALA) && sala.fila.length === 0 && sala.spawned > 0 && !vivos() && sala.kills >= sala.spawned) abrirPorta();
  // atravessou a porta aberta
  if (sala.saida === 'aberta' && sala.fase === 'jogo' && player.y < DOOR.y + 14 && player.y > DOOR.y - 40 && Math.abs(player.x - DOOR.x) < DOOR.w / 2 - 6) sala.fase = 'saindo';
}

// ---------- desenho ----------
function drawDoors() {
  drawExitDoor();
  if (sala.entrada) drawEntryDoor();
}

// porta do fundo, vista de frente na parede: batente, folha de tábuas, dobradiças de ferro e maçaneta
function drawExitDoor() {
  const x0 = DOOR.x - DOOR.w / 2, yB = DOOR.y - 4, yT = yB - DOOR.h, k = sala.saidaK;
  const arco = () => { g.beginPath(); g.moveTo(x0, yB); g.lineTo(x0, yT + DOOR.w / 2); g.arc(DOOR.x, yT + DOOR.w / 2, DOOR.w / 2, Math.PI, 0); g.lineTo(x0 + DOOR.w, yB); g.closePath(); };
  // vão (escuro, com uma luz fraca lá dentro quando abre)
  arco(); g.fillStyle = '#050302'; g.fill();
  if (k > 0) {
    g.save(); arco(); g.clip();
    const lg = g.createRadialGradient(DOOR.x, yB, 4, DOOR.x, yB, DOOR.h);
    lg.addColorStop(0, `rgba(255,196,120,${0.45 * k})`); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lg; g.fillRect(x0, yT, DOOR.w, DOOR.h); g.restore();
    // a luz que vaza no chão
    const fg = g.createLinearGradient(0, yB, 0, yB + 170);
    fg.addColorStop(0, `rgba(255,190,110,${0.22 * k})`); fg.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = fg; g.beginPath(); g.moveTo(x0 + 6, yB); g.lineTo(x0 + DOOR.w - 6, yB); g.lineTo(x0 + DOOR.w + 50, yB + 170); g.lineTo(x0 - 50, yB + 170); g.closePath(); g.fill();
  }
  // folha da porta, girando na dobradiça da esquerda (fica fina e escura conforme abre)
  const sx = 1 - 0.82 * (1 - Math.pow(1 - k, 2));
  g.save(); g.translate(x0, 0); g.scale(sx, 1);
  g.save(); g.beginPath(); g.moveTo(0, yB); g.lineTo(0, yT + DOOR.w / 2); g.arc(DOOR.w / 2, yT + DOOR.w / 2, DOOR.w / 2, Math.PI, 0); g.lineTo(DOOR.w, yB); g.closePath();
  g.fillStyle = '#6a4a30'; g.fill(); g.clip();
  g.fillStyle = '#563a25'; for (let i = 1; i < 4; i++) g.fillRect(i * DOOR.w / 4 - 2, yT, 4, DOOR.h);                   // tábuas
  g.fillStyle = '#2a1d14'; g.fillRect(0, yT + 34, DOOR.w, 7); g.fillRect(0, yB - 30, DOOR.w, 7);                       // travessas de ferro
  g.fillStyle = '#9c8a6a'; for (const yy of [yT + 37, yB - 27]) for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(10 + i * 24, yy, 2.5, 0, 7); g.fill(); }
  g.fillStyle = `rgba(0,0,0,${0.55 * k})`; g.fillRect(0, yT, DOOR.w, DOOR.h);                                          // sombra ao girar
  g.restore();
  g.lineWidth = 4 / sx; g.strokeStyle = '#0d0907'; g.beginPath(); g.moveTo(0, yB); g.lineTo(0, yT + DOOR.w / 2); g.arc(DOOR.w / 2, yT + DOOR.w / 2, DOOR.w / 2, Math.PI, 0); g.lineTo(DOOR.w, yB); g.stroke();
  g.fillStyle = '#c9a44c'; g.strokeStyle = '#0d0907'; g.lineWidth = 2.5 / sx;                                          // maçaneta de latão
  g.beginPath(); g.ellipse(DOOR.w - 14, yB - 46, 5, 5 * sx, 0, 0, 7); g.fill(); g.stroke();
  g.restore();
  // batente (por cima de tudo)
  g.lineWidth = 9; g.strokeStyle = '#2a1c12'; arco(); g.stroke();
  g.lineWidth = 3; g.strokeStyle = '#0d0907';
  g.beginPath(); g.moveTo(x0 - 5, yB); g.lineTo(x0 - 5, yT + DOOR.w / 2); g.arc(DOOR.x, yT + DOOR.w / 2, DOOR.w / 2 + 5, Math.PI, 0); g.lineTo(x0 + DOOR.w + 5, yB); g.stroke();
}

// porta de entrada, na borda de baixo, vista de cima: a folha gira na dobradiça e bate fechando
function drawEntryDoor() {
  const yB = sala.entY + 4, x0 = sala.entX - DOOR.w / 2;
  g.fillStyle = '#060403'; g.fillRect(x0, yB - 4, DOOR.w, 60);   // vão na parede
  g.fillStyle = '#2a1c12'; g.strokeStyle = '#0d0907'; g.lineWidth = 3;                // batentes
  for (const bx of [x0 - 10, x0 + DOOR.w]) { g.fillRect(bx, yB - 10, 10, 24); g.strokeRect(bx, yB - 10, 10, 24); }
  const k = sala.entrada === 'fechada' ? 1 : sala.entradaK;
  const ang = (1 - k * k) * Math.PI / 2;                                               // acelera até bater
  g.save(); g.translate(x0, yB); g.rotate(ang);
  g.fillStyle = '#6a4a30'; g.fillRect(0, -7, DOOR.w, 14);
  g.fillStyle = '#2a1d14'; g.fillRect(18, -7, 6, 14); g.fillRect(DOOR.w - 24, -7, 6, 14);
  g.lineWidth = 3; g.strokeStyle = '#0d0907'; g.strokeRect(0, -7, DOOR.w, 14);
  g.restore();
}

// tela preta na troca de sala + o nome da sala
function drawRoomOverlay() {
  if (sala.fade > 0) { g.fillStyle = `rgba(0,0,0,${sala.fade})`; g.fillRect(0, 0, W, H); }
  if (sala.n > 1 && sala.entT < 2.2) {
    const t = sala.entT, a = t < 0.3 ? t / 0.3 : t > 1.6 ? Math.max(0, 1 - (t - 1.6) / 0.6) : 1;
    if (a > 0) {
      g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.font = 'bold 54px Georgia';
      g.lineWidth = 8; g.strokeStyle = '#0d0907'; g.strokeText('SALA ' + sala.n, W / 2, H / 2 - 40);
      g.fillStyle = '#f3e7c8'; g.fillText('SALA ' + sala.n, W / 2, H / 2 - 40);
      if (window.faseDaSala) {                       // diamantes.js: nome da fase embaixo
        const fs = faseDaSala(sala.n); g.font = 'bold 24px Georgia'; g.lineWidth = 6;
        const sub = (fs.k === 0 ? 'FASE ' + (fs.i + 1) + ' — ' : '') + fs.fase.nome + '  ·  ' + (fs.k + 1) + '/' + fs.fase.salas;
        g.strokeText(sub, W / 2, H / 2 + 4); g.fillStyle = '#ffd36a'; g.fillText(sub, W / 2, H / 2 + 4);
      }
      g.restore();
    }
  }
}

// ---------- desenho da dungeon (no chão) ----------
// células maciças: as que têm chão logo abaixo (até 3 células) são a face da parede, com papel de parede,
// rodapé e moldura; o resto é o topo escuro da parede. Contorno preto grosso onde a parede encontra o chão.
function desenharMapa(f, L) {
  const { cols, rows, sol } = MAPA;
  const S = (c, r) => c < 0 || r < 0 || c >= cols || r >= rows ? 1 : sol[r * cols + c];
  const face = (c, r) => { if (!S(c, r)) return 0; for (let k = 1; k <= 3; k++) if (!S(c, r + k)) return k; return 0; };   // 1 = encosta no chão
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!S(c, r)) continue;
    const x = ROOM.x + c * CEL, y = ROOM.y + r * CEL, k = face(c, r);
    if (k) {
      f.fillStyle = L.wall; f.fillRect(x, y, CEL, CEL);
      f.fillStyle = L.stripe; f.fillRect(x + 6, y, 4, CEL); f.fillRect(x + 22, y, 4, CEL);
      if (k === 1) { f.fillStyle = L.base; f.fillRect(x, y + CEL - 14, CEL, 14); f.fillStyle = CONT; f.fillRect(x, y + CEL - 16, CEL, 2); }
      if (!face(c, r - 1)) {                                   // moldura no alto da parede
        f.fillStyle = 'rgba(0,0,0,0.35)'; f.fillRect(x, y, CEL, 8);
        f.fillStyle = L.base; f.fillRect(x, y + 2, CEL, 4);
        f.fillStyle = CONT; f.fillRect(x, y - 2, CEL, 3);
      }
    } else {
      const s = ((c * 7 + r * 13) % 5) * 2;
      f.fillStyle = `rgb(${24 + s},${17 + s},${12 + s})`; f.fillRect(x, y, CEL, CEL);
      f.fillStyle = 'rgba(0,0,0,0.25)'; f.fillRect(x + ((c * 11 + r * 5) % 20), y + ((c * 3 + r * 17) % 22), 8, 5);
    }
  }
  // contornos e sombras: parede encontrando o chão
  f.fillStyle = CONT;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (S(c, r)) continue;
    const x = ROOM.x + c * CEL, y = ROOM.y + r * CEL;
    if (S(c - 1, r)) { f.fillStyle = 'rgba(0,0,0,0.3)'; f.fillRect(x, y, 10, CEL); f.fillStyle = CONT; f.fillRect(x - 3, y, 5, CEL); }
    if (S(c + 1, r)) { f.fillStyle = CONT; f.fillRect(x + CEL - 2, y, 5, CEL); }
    if (S(c, r + 1)) { f.fillStyle = CONT; f.fillRect(x - 2, y + CEL - 2, CEL + 4, 5); }
    if (S(c, r - 1)) { f.fillStyle = 'rgba(0,0,0,0.28)'; f.fillRect(x, y, CEL, 9); }
  }
  // faces: as quinas laterais da parede também têm contorno
  f.fillStyle = CONT;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!face(c, r)) continue;
    const x = ROOM.x + c * CEL, y = ROOM.y + r * CEL;
    if (!S(c - 1, r) || (S(c - 1, r) && !face(c - 1, r))) f.fillRect(x - 2, y, 4, CEL);
    if (!S(c + 1, r) || (S(c + 1, r) && !face(c + 1, r))) f.fillRect(x + CEL - 2, y, 4, CEL);
  }
  drawBackWallDeco(f);
}

// minimapa no canto (tela) + setas para a saída e para os últimos inimigos
function drawMinimapa() {
  if (!MAPA.ok || !MAPA.mini) return;
  const s = 3, mw = MAPA.mini.width, mh = MAPA.mini.height, x0 = W - mw - 18, y0 = 16;
  const P = (x, y) => [x0 + (x - ROOM.x) / CEL * s, y0 + (y - ROOM.y) / CEL * s];
  g.save();
  g.fillStyle = 'rgba(13,9,7,0.62)'; g.fillRect(x0 - 6, y0 - 6, mw + 12, mh + 12);
  g.strokeStyle = '#c9a44c'; g.lineWidth = 2; g.strokeRect(x0 - 6, y0 - 6, mw + 12, mh + 12);
  g.drawImage(MAPA.mini, x0, y0);
  const aberta = sala.saida !== 'fechada';
  let [dx, dy] = P(DOOR.x, DOOR.y);
  g.fillStyle = aberta ? '#ffd36a' : '#6a5a40'; g.fillRect(dx - 4, dy - 2, 8, 5);
  if (window.miniBaus) miniBaus(P);                  // baus.js: baús e porta de diamante
  for (const e of todosInimigos()) {
    if (isDown(e) || e.dead || e.morto) continue;
    const [ex, ey] = P(e.x, e.y); g.fillStyle = e.dorme ? '#8a3a30' : '#e04a3a'; g.fillRect(ex - 1.5, ey - 1.5, 3, 3);
  }
  const [px, py] = P(player.x, player.y);
  g.fillStyle = '#f3e7c8'; g.strokeStyle = CONT; g.lineWidth = 1.5; g.beginPath(); g.arc(px, py, 3, 0, 7); g.fill(); g.stroke();
  g.restore();

  // setas na borda da tela
  const seta = (wx, wy, cor, texto) => {
    const sx = wx - cam.x, sy = wy - cam.y, m = 46;
    if (sx > m && sx < W - m && sy > m && sy < H - m) return;
    const cx = W / 2, cy = H / 2, a = Math.atan2(sy - cy, sx - cx);
    const k = Math.min((W / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
    const ax = cx + Math.cos(a) * k, ay = cy + Math.sin(a) * k, pul = 1 + Math.sin(performance.now() / 160) * 0.12;
    g.save(); g.translate(ax, ay); g.rotate(a); g.scale(pul, pul);
    g.fillStyle = cor; g.strokeStyle = CONT; g.lineWidth = 3;
    g.beginPath(); g.moveTo(18, 0); g.lineTo(-10, -13); g.lineTo(-4, 0); g.lineTo(-10, 13); g.closePath(); g.fill(); g.stroke();
    g.restore();
    if (texto) {
      g.save(); g.font = 'bold 15px Georgia'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = CONT; g.fillStyle = cor;
      const tx = ax - Math.cos(a) * 34, ty = ay - Math.sin(a) * 26 + 5;
      g.strokeText(texto, tx, ty); g.fillText(texto, tx, ty); g.restore();
    }
  };
  if (aberta) seta(DOOR.x, DOOR.y - 40, '#ffd36a', 'SAÍDA');
  else if (sala.fila.length === 0) {
    const vivosAgora = todosInimigos().filter(e => !isDown(e) && !e.dead && !e.morto);
    if (vivosAgora.length && vivosAgora.length <= 2) for (const e of vivosAgora) seta(e.x, e.y - 60, '#e04a3a', '');
  }
}

// a primeira sala também é sorteada (o jogo chama buildRoom depois de carregar)
gerarSala(1);
player.x = sala.inicio.x; player.y = sala.inicio.y; player.dir = 8;
