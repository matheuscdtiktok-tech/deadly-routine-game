// DEADLY ROUTINE — controles de toque (celular na horizontal).
// Liga sozinho no primeiro toque na tela. Dois analógicos que aparecem onde o dedo encosta:
//   esquerda: andar · direita: mirar (empurrando até o fim, atira sem parar)
// Botões: ROLAR, GRANADA, ABRIR (só aparece perto de baú/porta), e tocar no tambor do revólver recarrega.
// Em pé (retrato) aparece um aviso para girar o celular; o jogo tenta entrar em tela cheia e travar na horizontal.
'use strict';

const TOQUE = { ativo: false, mirando: false, mx: 0, my: 0, ultima: { x: 0, y: -1 }, esq: null, dir: null, botoes: {}, pediuTela: false };
window.TOQUE = TOQUE;
const TQ_RAIO = 78;                       // quanto o polegar anda até o analógico chegar no fim

const TQ_BOTOES = {
  rolar:   { x: W - 250, y: H - 112, r: 54, txt: 'ROLAR' },
  granada: { x: W - 104, y: H - 200, r: 42, txt: 'GRANADA' },
  recarga: { x: W - 90,  y: H - 70,  r: 46, txt: '' },        // o próprio tambor do revólver
  pausa:   { x: 58,      y: 58,      r: 32, txt: 'II' },      // abre o menu (menu.js)
  usar:    { x: W - 250, y: H - 250, r: 46, txt: 'ABRIR' },   // baús e porta de diamante (baus.js)
};

function tqPonto(t) {
  const r = canvas.getBoundingClientRect();
  return { x: (t.clientX - r.left) * W / r.width, y: (t.clientY - r.top) * H / r.height };
}
function tqBotao(p) {
  for (const [nome, b] of Object.entries(TQ_BOTOES)) if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + 8 && (nome !== 'usar' || tqPodeUsar())) return nome;
  return null;
}
const tqPodeUsar = () => !!(window.usavelPerto && usavelPerto());
function tqApertar(nome) {
  if (nome === 'usar') { if (window.usar) usar(); return; }
  if (nome === 'rolar') player.rollBuffer = 0.15;
  else if (nome === 'granada') { if (window.lancarGranada) lancarGranada(); }
  else if (nome === 'recarga') reload();
  else if (nome === 'pausa' && window.abrirMenu) abrirMenu();
}
function tqTelaCheia() {
  if (TOQUE.pediuTela) return; TOQUE.pediuTela = true;
  const el = document.documentElement, fs = el.requestFullscreen || el.webkitRequestFullscreen;
  try {
    const p = fs && fs.call(el, { navigationUI: 'hide' });
    const trava = () => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} };
    if (p && p.then) p.then(trava).catch(() => {}); else trava();
  } catch (e) {}
}

function tqInicio(ev) {
  ev.preventDefault();
  if (window.MENU && MENU.aberto) return;             // o menu cuida dos toques (pointerdown)
  if (!TOQUE.ativo) { TOQUE.ativo = true; document.body.classList.add('toque'); }
  tqTelaCheia();
  for (const t of ev.changedTouches) {
    const p = tqPonto(t), b = tqBotao(p);
    if (b) { TOQUE.botoes[t.identifier] = b; tqApertar(b); continue; }
    const base = { id: t.identifier, bx: Math.max(TQ_RAIO, Math.min(W - TQ_RAIO, p.x)), by: Math.max(TQ_RAIO, Math.min(H - TQ_RAIO, p.y)), x: p.x, y: p.y };
    if (p.x < W * 0.5) { if (!TOQUE.esq) TOQUE.esq = base; }
    else if (!TOQUE.dir) TOQUE.dir = base;
  }
  tqAtualizar();
}
function tqMover(ev) {
  ev.preventDefault();
  for (const t of ev.changedTouches) {
    const p = tqPonto(t);
    for (const s of [TOQUE.esq, TOQUE.dir]) if (s && s.id === t.identifier) { s.x = p.x; s.y = p.y; }
  }
  tqAtualizar();
}
function tqFim(ev) {
  ev.preventDefault();
  for (const t of ev.changedTouches) {
    delete TOQUE.botoes[t.identifier];
    if (TOQUE.esq && TOQUE.esq.id === t.identifier) TOQUE.esq = null;
    if (TOQUE.dir && TOQUE.dir.id === t.identifier) TOQUE.dir = null;
  }
  tqAtualizar();
}
// quanto cada analógico está empurrado (0..1) e para onde
function tqVetor(s) {
  if (!s) return { x: 0, y: 0, k: 0 };
  let dx = s.x - s.bx, dy = s.y - s.by; const d = Math.hypot(dx, dy);
  if (d > TQ_RAIO) { s.bx = s.x - dx / d * TQ_RAIO; s.by = s.y - dy / d * TQ_RAIO; dx = s.x - s.bx; dy = s.y - s.by; }   // a base vem atrás do dedo
  const k = Math.min(1, d / TQ_RAIO);
  return d < 1 ? { x: 0, y: 0, k: 0 } : { x: dx / d, y: dy / d, k };
}
function tqAtualizar() {
  const a = tqVetor(TOQUE.esq);
  const zona = 0.18;                                    // zona morta
  TOQUE.mx = a.k > zona ? a.x * Math.min(1, (a.k - zona) / 0.6 + 0.35) : 0;
  TOQUE.my = a.k > zona ? a.y * Math.min(1, (a.k - zona) / 0.6 + 0.35) : 0;
  const m = tqVetor(TOQUE.dir);
  TOQUE.mirando = m.k > 0.2;
  TOQUE.mira = m;
  mouse.right = TOQUE.mirando && player.hasGun;
  if (!TOQUE.dir) mouse.right = false;
}
// a cada quadro: a mira acompanha o jogador (a câmera mexe), e empurrando até o fim atira
function updateToque() {
  if (!TOQUE.ativo) return;
  const m = TOQUE.mira;
  if (m && TOQUE.mirando) TOQUE.ultima = { x: m.x, y: m.y };
  else if (TOQUE.mx || TOQUE.my) { const d = Math.hypot(TOQUE.mx, TOQUE.my); TOQUE.ultima = { x: TOQUE.mx / d, y: TOQUE.my / d }; }
  // a mira (e o alvo da granada) fica na última direção usada
  mouse.sx = player.x - cam.x + TOQUE.ultima.x * 240;
  mouse.sy = player.y - 70 - cam.y + TOQUE.ultima.y * 240;
  mouse.x = mouse.sx + cam.x; mouse.y = mouse.sy + cam.y;
  if (m && TOQUE.mirando) {
    if (m.k > 0.55 && player.hasGun) {
      if (player.ammo > 0) mouse.leftPressed = true;
      else if (!player.reloadT) reload();                // tambor vazio: recarrega sozinho
    }
  }
}

canvas.addEventListener('touchstart', tqInicio, { passive: false });
canvas.addEventListener('touchmove', tqMover, { passive: false });
canvas.addEventListener('touchend', tqFim, { passive: false });
canvas.addEventListener('touchcancel', tqFim, { passive: false });
// toques fora do canvas (nas faixas pretas dos lados) também valem
for (const [ev, fn] of [['touchstart', tqInicio], ['touchmove', tqMover], ['touchend', tqFim], ['touchcancel', tqFim]])
  document.addEventListener(ev, e => { if (e.target !== canvas) fn(e); }, { passive: false });

// ---------- desenho (na tela, por cima de tudo) ----------
function drawToque() {
  if (!TOQUE.ativo) return;
  updateToque();
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  const analogico = (s, cor, padrao) => {
    const bx = s ? s.bx : padrao.x, by = s ? s.by : padrao.y, kx = s ? s.x : bx, ky = s ? s.y : by;
    const d = Math.hypot(kx - bx, ky - by), px = d > TQ_RAIO ? bx + (kx - bx) / d * TQ_RAIO : kx, py = d > TQ_RAIO ? by + (ky - by) / d * TQ_RAIO : ky;
    g.globalAlpha = s ? 0.55 : 0.22;
    g.fillStyle = 'rgba(13,9,7,0.5)'; g.strokeStyle = '#f3e7c8'; g.lineWidth = 3;
    g.beginPath(); g.arc(bx, by, TQ_RAIO, 0, 7); g.fill(); g.stroke();
    g.globalAlpha = s ? 0.85 : 0.3;
    g.fillStyle = cor; g.strokeStyle = '#0d0907'; g.lineWidth = 4;
    g.beginPath(); g.arc(px, py, 34, 0, 7); g.fill(); g.stroke();
  };
  analogico(TOQUE.esq, '#efe6cf', { x: 170, y: H - 170 });
  analogico(TOQUE.dir, TOQUE.mira && TOQUE.mira.k > 0.55 ? '#e8443a' : '#d9b46a', { x: W - 420, y: H - 210 });
  // botões
  for (const [nome, b] of Object.entries(TQ_BOTOES)) {
    const apertado = Object.values(TOQUE.botoes).includes(nome);
    if (nome === 'recarga') {                       // só um anel em volta do tambor
      if (!player.hasGun) continue;
      g.globalAlpha = apertado ? 0.9 : 0.45; g.strokeStyle = '#f3e7c8'; g.lineWidth = 3; g.setLineDash([6, 6]);
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.stroke(); g.setLineDash([]);
      continue;
    }
    if (nome === 'usar' && !tqPodeUsar()) continue;
    if (nome === 'granada' && !player.granadas) g.globalAlpha = 0.25; else g.globalAlpha = apertado ? 0.95 : 0.6;
    g.fillStyle = apertado ? '#c9a44c' : 'rgba(43,36,32,0.85)'; g.strokeStyle = '#0d0907'; g.lineWidth = 4;
    g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = '#c9a44c'; g.lineWidth = 2; g.beginPath(); g.arc(b.x, b.y, b.r - 6, 0, 7); g.stroke();
    g.fillStyle = '#f3e7c8'; g.font = `bold ${nome === 'rolar' || nome === 'usar' ? 17 : nome === 'pausa' ? 22 : 13}px Georgia`; g.fillText(b.txt, b.x, b.y);
    if (nome === 'granada') { g.font = 'bold 15px Georgia'; g.fillText('×' + (player.granadas || 0), b.x, b.y + 17); }
  }
  g.restore();
  // celular em pé: pede para girar
  if (innerHeight > innerWidth) {
    g.save(); g.fillStyle = 'rgba(13,9,7,0.92)'; g.fillRect(0, 0, W, H);
    g.textAlign = 'center'; g.fillStyle = '#f3e7c8'; g.font = 'bold 64px Georgia';
    g.fillText('↻', W / 2, H / 2 - 60);
    g.font = 'bold 44px Georgia'; g.fillText('gire o celular', W / 2, H / 2 + 20);
    g.font = '26px Georgia'; g.fillText('DEADLY ROUTINE se joga na horizontal', W / 2, H / 2 + 70);
    g.restore();
  }
}
