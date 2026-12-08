// DEADLY ROUTINE — salas e portas.
// Quando todos os Grinners da sala morrem, a porta do fundo se abre. O jogador entra, a tela escurece
// e ele chega na sala seguinte pela porta de baixo, que bate atrás dele; então os Grinners da sala
// aparecem: 2 na sala 2, 3 na sala 3… (até 5).
'use strict';

const DOOR = { x: W / 2, w: 92, h: 98 };             // porta de saída, na parede do fundo
const sala = {
  n: 1, spawned: 0, kills: 0, pend: 0, spawnT: 0,
  saida: 'fechada', saidaK: 0,                       // fechada → abrindo → aberta
  entrada: null, entradaK: 0,                        // (sala 2 em diante) aberta → fechando → fechada
  fase: 'jogo', fade: 0, entT: 0,                    // jogo | saindo | entrando
};
// cada sala nova tem outra cara (a sala 1 usa as cores padrão do game.js)
const LOOKS = [
  { wall: '#3a1d20', stripe: '#28120f', base: '#5c2f2c', floor: [112, 86, 72], seam: '#3a2420' },   // papel de parede vinho
  { wall: '#1f2b26', stripe: '#141d19', base: '#33483e', floor: [104, 98, 78], seam: '#34301f' },   // verde de cemitério
  { wall: '#2b2735', stripe: '#1c1924', base: '#463f5c', floor: [98, 88, 92], seam: '#2e282c' },    // roxo de velório
];
const GR_MAX_SALA = 5;

// conta quem nasceu e quem morreu nesta sala (embrulha as funções do grinner.js)
const _spawnGrinner = spawnGrinner;
spawnGrinner = function () { const ok = G.ok; _spawnGrinner(); if (ok) sala.spawned++; };
const _killGrinner = killGrinner;
killGrinner = function (e, a, h) { sala.kills++; return _killGrinner(e, a, h); };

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
  window.ROOM_LOOK = LOOKS[(sala.n - 2) % LOOKS.length];
  buildRoom();                                         // chão novo: as manchas de tinta ficam na sala de trás
  for (const arr of [grinners, flyingArms, inkDrops, enemyBullets, bullets, casings, puffs, popups, flashes]) arr.length = 0;
  player.x = W / 2; player.y = ROOM.y + ROOM.h - 40; player.vx = 0; player.vy = 0; player.dir = 8;   // entrando, de costas
  Object.assign(sala, { spawned: 0, kills: 0, pend: Math.min(GR_MAX_SALA, sala.n), spawnT: 99,
    saida: 'fechada', saidaK: 0, entrada: 'aberta', entradaK: 0, fase: 'entrando', entT: 0 });
}

function baterPorta() {
  sala.entrada = 'fechada'; sala.spawnT = 0.8;
  sfx('porta-bater'); shake = 12;
  const y = ROOM.y + ROOM.h;
  for (let i = 0; i < 14; i++) puffs.push({ x: DOOR.x + (Math.random() - .5) * 110, y: y - 6, vx: (Math.random() - .5) * 160, vy: -Math.random() * 70, t: 0, life: 0.5, dust: true });
  popups.push({ x: DOOR.x, y: y - 70, t: 0, text: 'BLAM!', big: true });
}

function updateRooms(dt) {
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
  if (sala.pend > 0 && G.ok) { sala.spawnT -= dt; if (sala.spawnT <= 0) { spawnGrinner(); sala.pend--; sala.spawnT = 0.45; } }

  // sala limpa? (todos que nasceram aqui morreram)
  if (sala.saida === 'fechada' && sala.pend === 0 && sala.spawned > 0 && !grinners.some(e => !isDown(e))) {
    if (sala.kills >= sala.spawned) abrirPorta();
    else if (player.hp > 0) { sala.pend = sala.spawned - sala.kills; sala.spawned = sala.kills; sala.spawnT = 1; }  // o jogador morreu e eles sumiram: voltam
  }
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
  const yB = ROOM.y + ROOM.h + 4, x0 = DOOR.x - DOOR.w / 2;
  g.fillStyle = '#060403'; g.fillRect(x0, yB - 4, DOOR.w, H - yB + 4);                // vão na parede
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
