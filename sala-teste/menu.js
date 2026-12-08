// DEADLY ROUTINE — menu de pausa (ESC ou P; no celular, o botão II no canto).
// Um anel grande de madeira e latão, no estilo de cartaz dos anos 30:
//   em cima, o nome da fase numa faixa; no meio, a imagem conceito da fase num medalhão;
//   à direita, no anel, as 7 silhuetas de diamante (os pegos aparecem coloridos, girando);
//   à esquerda, velinhas, granadas e inimigos derrotados; embaixo, as opções, com uma luva apontando.
'use strict';

const MENU = { aberto: false, k: 0, t: 0, sel: 0, confirmar: false, hover: -1, img: null, imgSrc: '' };
window.MENU = MENU;

const MENU_OPCOES = [
  { txt: () => 'CONTINUAR', f: () => fecharMenu() },
  { txt: () => 'MÚSICA: ' + (musicaLigada ? 'LIGADA' : 'DESLIGADA'), f: () => {
      musicaLigada = !musicaLigada; if (musicaLigada) MUSICA.play().catch(() => {}); else MUSICA.pause(); } },
  { txt: () => document.fullscreenElement ? 'SAIR DA TELA CHEIA' : 'TELA CHEIA', f: () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else { const el = document.documentElement; (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el); } } },
  { txt: () => MENU.confirmar ? 'RECOMEÇAR? (DE NOVO P/ CONFIRMAR)' : 'RECOMEÇAR', f: () => { if (MENU.confirmar) location.reload(); else MENU.confirmar = true; } },
];

function imagemConceito() {
  const f = dadosFase(Math.max(0, DIAM.fase));
  if (MENU.imgSrc !== f.conceito) { MENU.imgSrc = f.conceito; MENU.img = new Image(); MENU.img.src = f.conceito; }
  return MENU.img;
}

function abrirMenu() {
  if (MENU.aberto || document.getElementById('load')) return;
  MENU.aberto = true; MENU.k = 0; MENU.sel = 0; MENU.confirmar = false;
  imagemConceito();
  sfx('menu-abrir');
  if (typeof MUSICA !== 'undefined') MUSICA.volume = 0.07;            // música abafada na pausa
}
function fecharMenu() {
  MENU.aberto = false;
  for (const k in keys) keys[k] = false;
  mouse.left = mouse.right = mouse.leftPressed = false; player.rollBuffer = 0;
  if (window.TOQUE) { TOQUE.esq = TOQUE.dir = null; TOQUE.mx = TOQUE.my = 0; TOQUE.mirando = false; }
  sfx('menu-fechar');
  if (typeof MUSICA !== 'undefined') MUSICA.volume = 0.18;
}
function escolher(i) {
  if (i < 0) return;
  if (i !== 3) MENU.confirmar = false;
  MENU.sel = i; sfx('menu-ok'); MENU_OPCOES[i].f();
}
function moverSel(d) { MENU.sel = (MENU.sel + d + MENU_OPCOES.length) % MENU_OPCOES.length; MENU.confirmar = false; sfx('menu-passo'); }

// teclado: com o menu aberto, nenhuma tecla chega no jogo
addEventListener('keydown', e => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { MENU.aberto ? fecharMenu() : abrirMenu(); e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (!MENU.aberto) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (e.repeat && !/Arrow|Key[WS]/.test(e.code)) return;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') moverSel(-1);
  else if (e.code === 'ArrowDown' || e.code === 'KeyS') moverSel(1);
  else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') escolher(MENU.sel);
  else if (e.code === 'KeyM') escolher(1);
}, true);

// mouse e dedo: passar por cima destaca, clicar/tocar escolhe
function menuPonto(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
function opcaoEm(p) {
  for (let i = 0; i < MENU_OPCOES.length; i++) { const o = menuLayout().opc[i]; if (Math.abs(p.x - o.x) < o.w / 2 + 20 && Math.abs(p.y - o.y) < 16) return i; }
  return -1;
}
addEventListener('pointermove', e => { if (!MENU.aberto) return; const i = opcaoEm(menuPonto(e)); if (i >= 0 && i !== MENU.sel) { MENU.sel = i; MENU.confirmar = false; } }, true);
addEventListener('pointerdown', e => {
  if (!MENU.aberto) return;
  e.stopImmediatePropagation();
  const p = menuPonto(e), L = menuLayout();
  if (Math.hypot(p.x - L.voltar.x, p.y - L.voltar.y) < 60) return fecharMenu();
  escolher(opcaoEm(p));
}, true);
addEventListener('mousedown', e => { if (MENU.aberto) e.stopImmediatePropagation(); }, true);
// trocou de aba ou de aplicativo: pausa sozinho
document.addEventListener('visibilitychange', () => { if (document.hidden && player.hasGun) abrirMenu(); });

function updateMenu(dt) {
  MENU.t += dt; MENU.k = Math.min(1, MENU.k + dt / 0.32);
}

// ---------- desenho ----------
const MC = { cont: '#0d0907', anel: '#6b1d1a', anelEsc: '#4a1210', latao: '#c9a44c', creme: '#ecdfc2', cremeEsc: '#d4c29c', ouro: '#ffd36a' };
const CX = W / 2, CY = 392, RX = 520, RY = 332, BANDA = 70;

function menuLayout() {
  const opc = [], y0 = CY + 122;
  g.save(); g.font = 'bold 25px Georgia';
  MENU_OPCOES.forEach((o, i) => opc.push({ x: CX, y: y0 + i * 32, w: g.measureText(o.txt()).width }));
  g.restore();
  return { opc, voltar: { x: W - 92, y: H - 46 } };
}
const pontoAnel = (a, dr = 0) => ({ x: CX + (RX - BANDA / 2 + dr) * Math.cos(a), y: CY + (RY - BANDA / 2 + dr) * Math.sin(a) });
const contornoTexto = (txt, x, y, cor, larg = 6) => { g.lineWidth = larg; g.strokeStyle = MC.cont; g.strokeText(txt, x, y); g.fillStyle = cor; g.fillText(txt, x, y); };

function drawMenu() {
  if (!MENU.aberto) return;
  const k = MENU.k, e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);     // entra com um pulinho (ease out back)
  const t = MENU.t, L = menuLayout();
  g.save();
  g.fillStyle = `rgba(10,6,4,${0.66 * k})`; g.fillRect(0, 0, W, H);
  g.translate(CX, CY); g.rotate(Math.sin(t * 1.3) * 0.008 - 0.03 * (1 - k)); g.scale(e * (1 + Math.sin(t * 2) * 0.004), e); g.translate(-CX, -CY);
  g.lineJoin = 'round'; g.lineCap = 'round';

  // anel: sombra, banda vermelha com frisos de latão, miolo creme com raios art déco
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.ellipse(CX + 10, CY + 14, RX, RY, 0, 0, 7); g.fill();
  g.fillStyle = MC.anel; g.beginPath(); g.ellipse(CX, CY, RX, RY, 0, 0, 7); g.fill();
  g.strokeStyle = MC.anelEsc; g.lineWidth = 14; g.beginPath(); g.ellipse(CX, CY, RX - 22, RY - 22, 0, 0, 7); g.stroke();
  for (let i = 0; i < 48; i++) {                                    // rebites
    const a = i / 48 * 6.283, p = pontoAnel(a, BANDA / 2 - 9);
    g.fillStyle = MC.latao; g.beginPath(); g.arc(p.x, p.y, 2.6, 0, 7); g.fill();
  }
  g.lineWidth = 7; g.strokeStyle = MC.cont; g.beginPath(); g.ellipse(CX, CY, RX, RY, 0, 0, 7); g.stroke();
  g.lineWidth = 5; g.strokeStyle = MC.latao; g.beginPath(); g.ellipse(CX, CY, RX - BANDA + 4, RY - BANDA + 4, 0, 0, 7); g.stroke();
  g.save(); g.beginPath(); g.ellipse(CX, CY, RX - BANDA, RY - BANDA, 0, 0, 7); g.clip();
  g.fillStyle = MC.creme; g.fillRect(CX - RX, CY - RY, RX * 2, RY * 2);
  g.fillStyle = MC.cremeEsc;                                         // raios de sol girando devagar
  for (let i = 0; i < 24; i += 2) {
    const a0 = i / 24 * 6.283 + t * 0.05, a1 = a0 + 6.283 / 24;
    g.beginPath(); g.moveTo(CX, CY - 40); g.lineTo(CX + Math.cos(a0) * 900, CY - 40 + Math.sin(a0) * 900); g.lineTo(CX + Math.cos(a1) * 900, CY - 40 + Math.sin(a1) * 900); g.closePath(); g.fill();
  }
  const vg = g.createRadialGradient(CX, CY, 120, CX, CY, RX);
  vg.addColorStop(0, 'rgba(90,60,30,0)'); vg.addColorStop(1, 'rgba(90,60,30,0.45)'); g.fillStyle = vg; g.fillRect(CX - RX, CY - RY, RX * 2, RY * 2);
  g.restore();
  g.lineWidth = 4; g.strokeStyle = MC.cont; g.beginPath(); g.ellipse(CX, CY, RX - BANDA, RY - BANDA, 0, 0, 7); g.stroke();

  // direita: 7 encaixes com as silhuetas dos diamantes
  const fase = dadosFase(Math.max(0, DIAM.fase)), tot = fase.diamantes;
  for (let c = 0; c < tot; c++) {
    const a = (-0.85 + 1.7 * c / (tot - 1)), p = pontoAnel(a), pego = DIAM.pegos.has(c);
    g.fillStyle = MC.cont; g.beginPath(); g.arc(p.x + 2, p.y + 3, 29, 0, 7); g.fill();
    g.fillStyle = pego ? '#fff6dc' : MC.cremeEsc; g.strokeStyle = MC.cont; g.lineWidth = 4;
    g.beginPath(); g.arc(p.x, p.y, 27, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = MC.latao; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, 21, 0, 7); g.stroke();
    if (pego) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const lg = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, 34); lg.addColorStop(0, DIAM_CORES[c].cor + '77'); lg.addColorStop(1, DIAM_CORES[c].cor + '00');
      g.fillStyle = lg; g.fillRect(p.x - 34, p.y - 34, 68, 68); g.restore();
    }
    desenharDiamante(g, p.x, p.y + 1, 1.05, pego ? DIAM_CORES[c].cor : null, pego ? Math.cos(t * 2.2 + c * 0.7) : 1);
  }
  g.font = 'bold 18px Georgia'; g.textAlign = 'center';
  const pd = pontoAnel(1.12, 2);
  contornoTexto(`${DIAM.pegos.size}/${tot}`, pd.x, pd.y + 6, DIAM.pegos.size === tot ? MC.ouro : MC.creme, 5);

  // esquerda: velas, granadas, inimigos
  const icones = [
    { a: Math.PI + 0.5, txt: `${Math.max(0, player.hp)}/${PLAYER_HP}`, d: (x, y) => iconeVela(x, y) },
    { a: Math.PI, txt: `×${player.granadas || 0}`, d: (x, y) => iconeGranada(x, y) },
    { a: Math.PI - 0.5, txt: `${DIAM.kills + sala.kills}`, d: (x, y) => iconeCaveira(x, y) },
  ];
  g.textAlign = 'left'; g.font = 'bold 24px Georgia';
  for (const ic of icones) {
    const p = pontoAnel(ic.a), bob = Math.sin(t * 3 + ic.a * 4) * 2;
    g.fillStyle = MC.cremeEsc; g.strokeStyle = MC.cont; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, 26, 0, 7); g.fill(); g.stroke();
    ic.d(p.x, p.y + bob);
    contornoTexto(ic.txt, p.x + 40, p.y + 9, MC.creme, 5);
  }

  // medalhão com a imagem conceito da fase
  const mx = CX, my = CY - 44, mr = 124, img = imagemConceito();
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(mx + 6, my + 8, mr + 14, 0, 7); g.fill();
  g.fillStyle = MC.latao; g.strokeStyle = MC.cont; g.lineWidth = 5; g.beginPath(); g.arc(mx, my, mr + 12, 0, 7); g.fill(); g.stroke();
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; g.fillStyle = '#8a6a2a'; g.beginPath(); g.arc(mx + Math.cos(a) * (mr + 6), my + Math.sin(a) * (mr + 6), 2.4, 0, 7); g.fill(); }
  g.save(); g.beginPath(); g.arc(mx, my, mr, 0, 7); g.clip();
  g.fillStyle = '#1a120c'; g.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  if (img && img.complete && img.naturalWidth) {
    const [sx, sy, sw, sh] = fase.recorte;
    g.imageSmoothingEnabled = false; g.drawImage(img, sx, sy, sw, sh, mx - mr, my - mr, mr * 2, mr * 2); g.imageSmoothingEnabled = true;
  }
  const sg = g.createRadialGradient(mx, my, mr * 0.55, mx, my, mr); sg.addColorStop(0, 'rgba(20,10,5,0)'); sg.addColorStop(1, 'rgba(20,10,5,0.55)');
  g.fillStyle = sg; g.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  g.restore();
  g.lineWidth = 4; g.strokeStyle = MC.cont; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.stroke();

  // nome da fase numa faixa (fita de cartaz) por cima do medalhão
  const fy = CY - 196, fw = 250, ond = Math.sin(t * 2.4) * 2;
  g.fillStyle = MC.anelEsc; g.strokeStyle = MC.cont; g.lineWidth = 4;
  for (const s of [-1, 1]) {                                          // pontas dobradas
    g.beginPath(); g.moveTo(CX + s * (fw - 10), fy - 14 + ond); g.lineTo(CX + s * (fw + 46), fy - 10 - ond); g.lineTo(CX + s * (fw + 28), fy + 12); g.lineTo(CX + s * (fw + 46), fy + 34 + ond); g.lineTo(CX + s * (fw - 10), fy + 30 - ond); g.closePath(); g.fill(); g.stroke();
  }
  g.fillStyle = MC.anel;
  g.beginPath(); g.moveTo(CX - fw, fy - 24); g.quadraticCurveTo(CX, fy - 38 + ond, CX + fw, fy - 24); g.lineTo(CX + fw, fy + 22); g.quadraticCurveTo(CX, fy + 8 + ond, CX - fw, fy + 22); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = MC.latao; g.lineWidth = 2;
  g.beginPath(); g.moveTo(CX - fw + 10, fy - 18); g.quadraticCurveTo(CX, fy - 31 + ond, CX + fw - 10, fy - 18); g.moveTo(CX - fw + 10, fy + 16); g.quadraticCurveTo(CX, fy + 2 + ond, CX + fw - 10, fy + 16); g.stroke();
  g.textAlign = 'center';
  let tam = 34; g.font = `bold ${tam}px Georgia`; while (g.measureText(fase.nome).width > fw * 2 - 50 && tam > 18) g.font = `bold ${--tam}px Georgia`;
  contornoTexto(fase.nome, CX, fy + 6 + ond * 0.5, MC.creme, 7);
  g.font = 'bold 20px Georgia';
  const { k: sk } = faseDaSala(sala.n);
  contornoTexto(`FASE ${Math.max(0, DIAM.fase) + 1}  ·  SALA ${sk + 1}/${fase.salas}`, CX, fy - 44, MC.ouro, 5);

  // opções
  g.font = 'bold 25px Georgia';
  MENU_OPCOES.forEach((o, i) => {
    const p = L.opc[i], sel = i === MENU.sel, pul = sel ? Math.abs(Math.sin(t * 6)) * 3 : 0;
    contornoTexto(o.txt(), p.x, p.y + 9 - pul, sel ? (i === 3 && MENU.confirmar ? '#ff8a6a' : MC.ouro) : MC.creme, 6);
    if (sel) luvaApontando(p.x - p.w / 2 - 34 + Math.sin(t * 7) * 5, p.y);
  });
  g.restore();

  // canto: voltar
  g.save(); g.globalAlpha = k; g.textAlign = 'center';
  const v = L.voltar;
  g.fillStyle = MC.anel; g.strokeStyle = MC.cont; g.lineWidth = 4; g.beginPath(); g.arc(v.x - 46, v.y, 22, 0, 7); g.fill(); g.stroke();
  g.font = 'bold 13px Georgia'; contornoTexto(window.TOQUE && TOQUE.ativo ? '✕' : 'ESC', v.x - 46, v.y + 5, MC.creme, 3);
  g.font = 'bold 22px Georgia'; g.textAlign = 'left'; contornoTexto('VOLTAR', v.x - 16, v.y + 8, MC.creme, 5);
  g.restore();
}

// luva branca de desenho animado apontando (o cursor do menu)
function luvaApontando(x, y) {
  g.save(); g.translate(x, y); g.lineJoin = 'round';
  g.fillStyle = '#efe6cf'; g.strokeStyle = MC.cont; g.lineWidth = 3;
  g.beginPath(); g.ellipse(-6, 2, 13, 11, 0, 0, 7); g.fill(); g.stroke();                       // mão
  g.beginPath(); g.ellipse(12, -3, 12, 4.5, 0, 0, 7); g.fill(); g.stroke();                      // dedo apontando
  g.beginPath(); g.ellipse(-2, 12, 8, 4, 0.2, 0, 7); g.fill(); g.stroke();                       // dedos dobrados
  g.beginPath(); g.rect(-26, -6, 9, 16); g.fill(); g.stroke();                                   // punho
  g.strokeStyle = 'rgba(13,9,7,0.6)'; g.lineWidth = 2; for (const d of [-5, 1]) { g.beginPath(); g.moveTo(d, -6); g.lineTo(d, 2); g.stroke(); }
  g.restore();
}
function iconeVela(x, y) {
  g.save(); g.translate(x, y); g.lineJoin = 'round';
  g.fillStyle = '#f3ead2'; g.strokeStyle = MC.cont; g.lineWidth = 3; g.fillRect(-6, -8, 12, 20); g.strokeRect(-6, -8, 12, 20);
  g.beginPath(); g.moveTo(-6, -8); g.quadraticCurveTo(-3, -3, 0, -8); g.stroke();
  g.fillStyle = '#ffd36a'; g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(7, -13, 0, -11); g.quadraticCurveTo(-7, -13, 0, -24); g.fill(); g.stroke();
  g.restore();
}
function iconeGranada(x, y) {
  g.save(); g.translate(x, y + 2);
  g.fillStyle = '#4f6a2c'; g.strokeStyle = MC.cont; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 11, 13, 0, 0, 7); g.fill(); g.stroke();
  g.strokeStyle = '#2e3f18'; g.lineWidth = 2; g.beginPath(); g.moveTo(-10, -4); g.lineTo(10, -4); g.moveTo(-10, 4); g.lineTo(10, 4); g.moveTo(0, -13); g.lineTo(0, 13); g.stroke();
  g.fillStyle = '#8a8580'; g.strokeStyle = MC.cont; g.lineWidth = 2.5; g.fillRect(-5, -19, 10, 7); g.strokeRect(-5, -19, 10, 7);
  g.beginPath(); g.arc(9, -16, 5, 0, 7); g.stroke();
  g.restore();
}
function iconeCaveira(x, y) {
  g.save(); g.translate(x, y);
  g.fillStyle = '#f3ead2'; g.strokeStyle = MC.cont; g.lineWidth = 3;
  g.beginPath(); g.arc(0, -3, 12, 0, 7); g.fill(); g.stroke(); g.fillRect(-7, 6, 14, 8); g.strokeRect(-7, 6, 14, 8);
  g.fillStyle = MC.cont; g.beginPath(); g.ellipse(-5, -3, 3.5, 4.5, 0, 0, 7); g.ellipse(5, -3, 3.5, 4.5, 0, 0, 7); g.fill();
  g.beginPath(); g.moveTo(-3, 10); g.lineTo(-3, 14); g.moveTo(0, 10); g.lineTo(0, 14); g.moveTo(3, 10); g.lineTo(3, 14); g.lineWidth = 1.5; g.stroke();
  g.restore();
}
