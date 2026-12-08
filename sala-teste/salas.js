// DEADLY ROUTINE — salas e portas.
// Cada sala é sorteada na hora: tamanho, cores, piso, paredes internas, cantos fechados, obstáculos
// (caixas, barris, caixões, lápides, pilares, candelabros), quadros na parede, posição das portas e
// quantos Grinners aparecem. Nada se repete de uma jogada para outra.
// Quando todos os Grinners da sala morrem, a porta do fundo se abre. O jogador entra, a tela escurece
// e ele chega na sala seguinte pela porta de baixo, que bate atrás dele; então os Grinners aparecem.
'use strict';

const CEL = 32;                                       // grade das salas (px)
const DOOR = { x: W / 2, w: 92, h: 98 };             // porta de saída, na parede do fundo
const sala = {
  n: 1, spawned: 0, kills: 0, fila: [], spawnT: 0,         // fila: quem ainda vai aparecer ('g' Grinner, 'b' Pavio)
  saida: 'fechada', saidaK: 0,                       // fechada → abrindo → aberta
  entrada: null, entradaK: 0, entX: W / 2,           // (sala 2 em diante) aberta → fechando → fechada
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
  if (gx < ROOM.x - 6 || gx > ROOM.x + ROOM.w + 6 || gy < ROOM.y - 4 || gy > ROOM.y + ROOM.h + 60 || b.y < 20 || b.y > H - 10) return true;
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
    const p = centro(i), dist = Math.hypot(p.x - player.x, p.y - player.y);
    if (grinners.some(e => !isDown(e) && Math.hypot(e.x - p.x, e.y - p.y) < 70)) continue;
    (dist >= longe ? ok : perto).push({ p, dist });
  }
  let s;
  if (ok.length) s = pick(ok); else if (perto.length) { perto.sort((a, b) => b.dist - a.dist); s = perto[0]; }
  if (!s) return { x: ROOM.x + ROOM.w / 2, y: ROOM.y + ROOM.h / 2 };
  return { x: s.p.x + rnd(-6, 6), y: s.p.y + rnd(-6, 6) };
}
function pontoInicial() { return { x: sala.inicio.x, y: sala.inicio.y }; }

// quantos Grinners: cresce com a sala, limitado pelo tamanho dela
function sortearInimigos(n) {
  const cap = Math.max(2, Math.min(8, Math.round(ROOM.w * ROOM.h / 70000)));
  if (n === 1) return ri(1, 2);
  const lo = Math.min(cap, 1 + Math.floor(n / 2)), hi = Math.min(cap, 2 + n);
  return ri(lo, hi);
}
// sala 1: os Grinners chegam logo depois de pegar o revólver
function inimigosIniciais() { sala.fila = montarFila(1); sala.spawnT = 0; }
// mistura Grinners e Pavios (bombas): da sala 2 em diante cerca de 1 em cada 3 é bomba, sempre pelo menos uma
function montarFila(n) {
  const k = sortearInimigos(n);
  if (n === 1) return k === 2 ? ['g', 'b'] : ['g'];
  const f = Array.from({ length: k }, () => Math.random() < 0.35 ? 'b' : 'g');
  if (k >= 2 && !f.includes('b')) f[ri(0, k - 1)] = 'b';
  if (!f.includes('g')) f[0] = 'g';
  return f.sort(() => Math.random() - .5);
}
const vivos = () => grinners.some(e => !isDown(e)) || (window.bombas && bombas.length > 0);
// o jogador morreu: quem estava vivo some e volta para a fila (a porta continua fechada)
function aoReviver() {
  for (const e of grinners) if (!isDown(e)) { e.dead = true; sala.fila.push('g'); sala.spawned--; }
  remove(grinners); enemyBullets.length = 0;
  if (window.bombas) { for (const b of bombas) { sala.fila.push('b'); sala.spawned--; } bombas.length = 0; }
  sala.spawnT = 1;
}

// ---------- geração ----------
function gerarSala(n) {
  // paleta e piso
  let li; do { li = Math.floor(Math.random() * LOOKS.length); } while (li === lookAnterior);
  lookAnterior = li;
  window.ROOM_LOOK = Object.assign({}, LOOKS[li], { piso: pick(PISOS) });

  for (let tent = 0; tent < 80; tent++) {
    // tamanho (múltiplos da grade), centralizada na tela
    const cols = ri(18, 34), rows = ri(11, 17);
    ROOM.w = cols * CEL; ROOM.h = rows * CEL;
    ROOM.x = Math.round((W - ROOM.w) / 2); ROOM.y = 150 + Math.round((568 - ROOM.h) / 2);
    const dc = ri(2, cols - 3), ec = ri(2, cols - 3);
    DOOR.x = ROOM.x + (dc + 0.5) * CEL; sala.entX = ROOM.x + (ec + 0.5) * CEL;

    const ocup = new Uint8Array(cols * rows), reserva = new Uint8Array(cols * rows);
    const marca = (arr, c0, r0, c1, r1) => { for (let r = Math.max(0, r0); r < Math.min(rows, r1); r++) for (let c = Math.max(0, c0); c < Math.min(cols, c1); c++) arr[r * cols + c] = 1; };
    const livre = (c0, r0, c1, r1) => {
      if (c0 < 0 || r0 < 0 || c1 > cols || r1 > rows) return false;
      for (let r = Math.max(0, r0 - 1); r < Math.min(rows, r1 + 1); r++) for (let c = Math.max(0, c0 - 1); c < Math.min(cols, c1 + 1); c++) if (ocup[r * cols + c]) return false;
      for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (reserva[r * cols + c]) return false;
      return true;
    };
    marca(reserva, dc - 2, 0, dc + 3, 4);                    // corredor da porta de saída
    marca(reserva, ec - 2, rows - 4, ec + 3, rows);          // chegada pela porta de baixo
    let pc = -1, pr = -1;
    if (n === 1) {                                           // sala 1: lugar do revólver
      pc = ri(3, cols - 4); pr = ri(2, Math.max(2, rows - 7));
      marca(reserva, pc - 1, pr - 1, pc + 2, pr + 2);
    }
    obst = [];
    const por = (c0, r0, c, r, tipo, h, fp) => {
      marca(ocup, c0, r0, c0 + c, r0 + r);
      const x = ROOM.x + c0 * CEL, y = ROOM.y + r0 * CEL;
      const o = fp ? { x0: x + fp[0], y0: y + fp[1], x1: x + fp[0] + fp[2], y1: y + fp[1] + fp[3] }
                   : { x0: x, y0: y, x1: x + c * CEL, y1: y + r * CEL };
      obst.push(Object.assign(o, { tipo, h }));
    };

    // cantos fechados (a sala fica em L, T ou cruz)
    const cantos = ['TL', 'TR', 'BL', 'BR'].sort(() => Math.random() - .5).slice(0, ri(0, 2));
    for (const k of cantos) {
      const cw = ri(3, Math.min(7, Math.floor(cols / 3))), ch = ri(2, Math.min(4, Math.floor(rows / 3)));
      const c0 = k[1] === 'L' ? 0 : cols - cw, r0 = k[0] === 'T' ? 0 : rows - ch;
      let bate = false;
      for (let r = r0; r < r0 + ch; r++) for (let c = c0; c < c0 + cw; c++) if (reserva[r * cols + c]) bate = true;
      if (!bate) por(c0, r0, cw, ch, 'parede', 96);
    }
    // paredes internas: grudadas numa parede da sala ou soltas no meio
    for (let k = ri(0, 3); k > 0; k--) {
      for (let t = 0; t < 20; t++) {
        let c0, r0, c, r;
        if (Math.random() < 0.55) {                          // horizontal
          c = ri(3, Math.min(9, cols - 8)); r = 1;
          c0 = Math.random() < 0.6 ? (Math.random() < .5 ? 0 : cols - c) : ri(3, cols - c - 3);
          r0 = ri(3, rows - 5);
        } else {                                             // vertical
          c = 1; r = ri(3, Math.min(6, rows - 6));
          r0 = Math.random() < 0.6 ? (Math.random() < .5 ? 0 : rows - r) : ri(3, rows - r - 3);
          c0 = ri(3, cols - 4);
        }
        if (livre(c0, r0, c0 + c, r0 + r)) { por(c0, r0, c, r, 'parede', 96); break; }
      }
    }
    // obstáculos: um tema por sala, com um pouco de mistura
    const tema = pick(Object.keys(TEMAS));
    const total = ri(3, 4 + Math.round(cols * rows / 70));
    for (let k = 0; k < total; k++) {
      const nome = Math.random() < 0.75 ? pick(TEMAS[tema]) : pick(Object.keys(PROPS));
      const P = PROPS[nome];
      const fileira = nome === 'lapide' && Math.random() < 0.6 ? ri(2, 4) : 1;     // lápides vêm em fileira
      for (let t = 0; t < 25; t++) {
        const c0 = ri(1, cols - (P.c + 1) * fileira), r0 = ri(1, rows - P.r - 1);
        let cabe = true;
        for (let f = 0; f < fileira; f++) if (!livre(c0 + f * (P.c + 1), r0, c0 + f * (P.c + 1) + P.c, r0 + P.r)) cabe = false;
        if (!cabe) continue;
        for (let f = 0; f < fileira; f++) por(c0 + f * (P.c + 1), r0, P.c, P.r, P.tipo || nome, P.h, P.fp);
        break;
      }
    }
    // barris explosivos (metade das salas): 2 tiros e BUUUM
    if (Math.random() < 0.5) for (let k = ri(1, 3); k > 0; k--) {
      const P = PROPS.barril;
      for (let t = 0; t < 25; t++) {
        const c0 = ri(1, cols - 2), r0 = ri(1, rows - 2);
        if (!livre(c0, r0, c0 + 1, r0 + 1)) continue;
        por(c0, r0, 1, 1, 'barrilx', P.h, P.fp); Object.assign(obst[obst.length - 1], { explosivo: true, hp: 2 });
        break;
      }
    }

    // tudo precisa ser alcançável a partir da chegada
    montarGrade();
    const iniX = sala.entX, iniY = ROOM.y + ROOM.h - 40;
    const d = bfs(celula(iniX, iniY));
    let livres = 0, alcanca = 0;
    for (let i = 0; i < d.length; i++) if (!NAV.bloq[i]) { livres++; if (d[i] >= 0) alcanca++; }
    if (d[celula(DOOR.x, ROOM.y + 48)] < 0) continue;
    if (n === 1 && d[pc + pr * cols] < 0) continue;
    if (alcanca < livres * 0.97) continue;

    // deu certo: posiciona jogador, revólver e quadros
    sala.inicio = { x: iniX, y: iniY };
    if (n === 1) { pickup.x = ROOM.x + (pc + 0.5) * CEL; pickup.y = ROOM.y + (pr + 0.5) * CEL + 10; }
    for (const o of obst) prepararObstaculo(o);
    sortearQuadros();
    if (window.sortearItens) sortearItens(n);
    return;
  }
  // (muito raro) nenhuma tentativa serviu: sala sem obstáculos
  obst = []; montarGrade(); quadros = [];
  sala.inicio = { x: sala.entX, y: ROOM.y + ROOM.h - 40 };
  if (n === 1) { pickup.x = ROOM.x + ROOM.w / 2; pickup.y = ROOM.y + 140; }
}

function sortearQuadros() {
  quadros = [];
  const k = ri(0, 3);
  for (let t = 0; t < 30 && quadros.length < k; t++) {
    const x = rnd(ROOM.x + 40, ROOM.x + ROOM.w - 40), w = ri(34, 52), h = Math.round(w * rnd(1.15, 1.4));
    if (Math.abs(x - DOOR.x) < DOOR.w / 2 + w / 2 + 14) continue;
    if (quadros.some(q => Math.abs(q.x - x) < (q.w + w) / 2 + 20)) continue;
    if (obst.some(o => o.tipo === 'parede' && o.y0 <= ROOM.y + 1 && x > o.x0 - w && x < o.x1 + w)) continue;   // parede na frente
    quadros.push({ x, w, h, oval: Math.random() < 0.5, tipo: ri(0, 2) });
  }
}

// ---------- desenho dos obstáculos ----------
// cada obstáculo é desenhado uma vez numa imagem própria; no jogo ela é cortada em fatias de 32 px
// de profundidade, e cada fatia entra na ordem de profundidade junto com os personagens
const CONT = '#0d0907';
function prepararObstaculo(o) {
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
    if (o.tipo === 'parede') { f.fillRect(o.x0 - 4, o.y1, o.x1 - o.x0 + 14, 12); f.fillRect(o.x1, o.y0 + 6, 10, o.y1 - o.y0); continue; }
    f.beginPath(); f.ellipse((o.x0 + o.x1) / 2 + 4, o.y1 - 2, (o.x1 - o.x0) / 2 + 8, Math.max(7, (o.y1 - o.y0) / 2), 0, 0, 7); f.fill();
  }
}
// na parede do fundo: quadros tortos com retratos sorridentes
function drawBackWallDeco(f) {
  for (const q of quadros) {
    const cy = ROOM.y - 62, x = q.x - q.w / 2, y = cy - q.h / 2;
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
if (window.spawnBomba) {               // bomba.js: o Pavio conta igual (explodir = morrer)
  const _spawnBomba = spawnBomba; spawnBomba = function () { _spawnBomba(); sala.spawned++; };
  const _explodirBomba = explodirBomba; explodirBomba = function (e) { sala.kills++; return _explodirBomba(e); };
}

// com a porta aberta, o jogador pode entrar no vão
function roomMinY(x) {
  return sala.saidaK > 0.6 && Math.abs(x - DOOR.x) < DOOR.w / 2 - 16 ? ROOM.y - 40 : ROOM.y + 30;
}

function abrirPorta() {
  sala.saida = 'abrindo'; sala.saidaK = 0;
  sfx('porta-abrir');
  popups.push({ x: DOOR.x, y: ROOM.y - 20, t: 0, text: 'a porta se abriu…' });
  for (let i = 0; i < 10; i++) puffs.push({ x: DOOR.x + (Math.random() - .5) * DOOR.w, y: ROOM.y + 4, vx: (Math.random() - .5) * 80, vy: 20 + Math.random() * 40, t: 0, life: 0.6, dust: true });
}

function novaSala() {
  sala.n++;
  gerarSala(sala.n);
  buildRoom();                                         // chão novo: as manchas de tinta ficam na sala de trás
  for (const arr of [grinners, ...(window.bombas ? [bombas, explosoes] : []), flyingArms, inkDrops, enemyBullets, bullets, casings, puffs, popups, flashes]) arr.length = 0;
  player.x = sala.inicio.x; player.y = sala.inicio.y; player.vx = 0; player.vy = 0; player.dir = 8;   // entrando, de costas
  Object.assign(sala, { spawned: 0, kills: 0, fila: montarFila(sala.n), spawnT: 99,
    saida: 'fechada', saidaK: 0, entrada: 'aberta', entradaK: 0, fase: 'entrando', entT: 0 });
}

function baterPorta() {
  sala.entrada = 'fechada'; sala.spawnT = 0.8;
  sfx('porta-bater'); shake = 12;
  const y = ROOM.y + ROOM.h;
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
  if (sala.fila.length && G.ok) { sala.spawnT -= dt; if (sala.spawnT <= 0) { const q = sala.fila.shift(); if (q === 'b' && window.spawnBomba) spawnBomba(); else spawnGrinner(); sala.spawnT = 0.45; } }

  // sala limpa? (todos que nasceram aqui morreram)
  if (sala.saida === 'fechada' && sala.fila.length === 0 && sala.spawned > 0 && !vivos() && sala.kills >= sala.spawned) abrirPorta();
  // atravessou a porta aberta
  if (sala.saida === 'aberta' && sala.fase === 'jogo' && player.y < ROOM.y + 4 && Math.abs(player.x - DOOR.x) < DOOR.w / 2) sala.fase = 'saindo';
}

// ---------- desenho ----------
function drawDoors() {
  drawExitDoor();
  if (sala.entrada) drawEntryDoor();
}

// porta do fundo, vista de frente na parede: batente, folha de tábuas, dobradiças de ferro e maçaneta
function drawExitDoor() {
  const x0 = DOOR.x - DOOR.w / 2, yB = ROOM.y - 4, yT = yB - DOOR.h, k = sala.saidaK;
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
  const yB = ROOM.y + ROOM.h + 4, x0 = sala.entX - DOOR.w / 2;
  g.fillStyle = '#060403'; g.fillRect(x0, yB - 4, DOOR.w, Math.min(60, H - yB + 4));   // vão na parede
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
      g.fillStyle = '#f3e7c8'; g.fillText('SALA ' + sala.n, W / 2, H / 2 - 40); g.restore();
    }
  }
}

// a primeira sala também é sorteada (o jogo chama buildRoom depois de carregar)
gerarSala(1);
player.x = sala.inicio.x; player.y = sala.inicio.y; player.dir = 8;
