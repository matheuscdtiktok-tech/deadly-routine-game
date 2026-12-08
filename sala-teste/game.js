// DEADLY ROUTINE — sala de teste de movimentação.
// Spawn sem arma -> pega o ícone do revólver -> anda armado.
// Botão direito: mira (vira para o mouse). Botão esquerdo: atira.
'use strict';

const W = 1280, H = 768;              // resolução lógica
const ROOM = { x: 96, y: 150, w: W - 192, h: H - 210 }; // área andável (chão), em coordenadas do mundo
const WORLD = { w: W, h: H };          // tamanho do mundo (o mapa pode ser maior que a tela)
const cam = { x: 0, y: 0, snap: true }; // câmera: canto da tela no mundo
const SPEED = 230;                    // px/s
const WALK_FPS = 22;                  // 16 quadros por passada
const AIM_FPS = 10;
const SHOT_FPS = 36;                   // 8 quadros de coice ≈ 0,22 s
const SHOT_FRAMES = 8;
const IDLE_FPS = 9;                    // respiração lenta (loop fechado: 1º e último quadro iguais)
const FIRE_CD = 0.2;                    // intervalo mínimo entre tiros
const AIM_HOLD = 0.6;                   // depois de atirar, continua virado para a mira
const ROLL_TIME = 0.56;                // 16 quadros da cambalhota
const ROLL_DIST = 240;                 // px percorridos na rolada
const ROLL_COOLDOWN = 0.12;
const RELOAD_TIME = 1.0;               // 16 quadros da animação de recarga
const BULLET_SPEED = 900;
const MAG = 6;

const DIRS = ['south','south-south-east','south-east','east-south-east','east','east-north-east','north-east','north-north-east',
              'north','north-north-west','north-west','west-north-west','west','west-south-west','south-west','south-south-west'];
const FRAMES = 16;
const BASE = '../coveiro/';

// ---------- carregamento ----------
const canvas = document.getElementById('c');
const g = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = Math.floor(W * s) + 'px';
  canvas.style.height = Math.floor(H * s) + 'px';
  canvas.style.marginTop = Math.floor((innerHeight - H * s) / 2) + 'px';
}
addEventListener('resize', fit); fit();

function loadImg(src) {
  return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
}

// Pés e quadro do clarão vêm de sprites-data.js (gerado por gerar-dados.ps1),
// assim o jogo roda abrindo o index.html direto, sem servidor.
const DATA = window.SPRITE_DATA || {};

// Cada animação vem numa folha só (folha.png, gerada por empacotar.ps1): 16 linhas de direções x n quadros,
// com a borda transparente cortada. Um quadro é { img, sx, sy, ox, oy, width, height } e se desenha com blit().
// Sem folha, cai para os PNGs soltos (um arquivo por quadro).
const SHEETS = window.SHEETS || {};
const sheetCache = {};
function blit(ctx, fr, x, y, w, h) {
  if (!fr.img) { if (w == null) ctx.drawImage(fr, x, y); else ctx.drawImage(fr, x, y, w, h); return; }
  const s = w == null ? 1 : w / fr.width;
  ctx.drawImage(fr.img, fr.sx, fr.sy, fr.cw, fr.ch, x + fr.ox * s, y + fr.oy * s, fr.cw * s, fr.ch * s);
}
async function sheetFrames(pathFor, count) {
  const dir = pathFor(DIRS[0], 0).replace(/\/south(\/0)?\.png$/, '');
  const m = SHEETS[dir]; if (!m || m.n < count) return null;
  const img = await (sheetCache[dir] || (sheetCache[dir] = loadImg(dir + '/folha.png')));
  if (!img) return null;
  const out = {};
  DIRS.forEach((d, r) => out[d] = Array.from({ length: count }, (_, i) =>
    ({ img, sx: i * m.cw, sy: r * m.ch, cw: m.cw, ch: m.ch, ox: m.ox, oy: m.oy, width: m.w, height: m.h })));   // width/height = quadro original: as âncoras ax/ay são nessa tela
  return out;
}

// anim[dir] = { frames: [quadro], ax, ay, flash }
async function loadSet(key, pathFor, count) {
  const out = {};
  const sheet = await sheetFrames(pathFor, count);
  await Promise.all(DIRS.map(async d => {
    const info = DATA[key] && DATA[key][d];
    if (!info) return;
    const frames = sheet ? sheet[d] : await Promise.all(Array.from({ length: count }, (_, i) => loadImg(pathFor(d, i))));
    if (frames.some(f => !f)) return;
    out[d] = { frames, ax: info.ax, ay: info.ay, flash: info.flash || 0, fx: info.fx, fy: info.fy,
      loop: info.loop || [0, count], tint: info.tint || [] };
  }));
  return Object.keys(out).length === 16 ? out : null;
}
const still = p => (d) => BASE + p + "/" + d + ".png";
const anim = p => (d, i) => BASE + p + "/" + d + "/" + i + ".png";

const A = {};
let STD = false;                        // true quando a pose padrão (mira/padrao) carregou
async function loadAll() {
  [A.idle, A.walk, A.gunIdle, A.gunWalk, A.aimIdle, A.aimLoop, A.shot, A.reload, A.roll, A.gunRoll, A.runAim, A.idleLoop, A.gunIdleLoop, A.icon, A.aimStd] = await Promise.all([
    loadSet("idle", still("rotacoes"), 1),
    loadSet("walk", anim("andar"), FRAMES),
    loadSet("gunIdle", still("revolver/rotacoes"), 1),
    loadSet("gunWalk", anim("revolver/andar"), FRAMES),
    loadSet("aimIdle", still("mira/rotacoes"), 1),
    loadSet("aimLoop", anim("mira/parado"), FRAMES),
    loadSet("shot", anim("mira/tiro"), SHOT_FRAMES),
    loadSet("reload", anim("revolver/recarregar"), FRAMES),
    loadSet("roll", anim("rolar"), FRAMES),
    loadSet("gunRoll", anim("revolver/rolar"), FRAMES),
    loadSet("runAim", anim("mira/correr"), FRAMES),
    loadSet("idleLoop", anim("parado"), FRAMES),
    loadSet("gunIdleLoop", anim("revolver/parado"), FRAMES),
    loadImg("../itens/revolver.png"),
    loadSet("aimStd", still("mira/padrao"), 1),
  ]);
  // Pose padrão de mira: a MESMA pose em todas as direções (oeste = leste espelhado).
  // Mirar e atirar usam ela; o tiro é o coice desenhado pelo jogo (recuo + achatamento + clarão).
  if (A.aimStd) { STD = true; A.aimIdle = A.aimStd; }
  // Sem os arquivos de mira, cai para a pose com revólver.
  A.aimIdle = A.aimIdle || A.gunIdle;
  A.aimLoop = A.aimLoop || A.aimIdle;
  A.shot = A.shot || A.aimLoop;
  A.reload = A.reload || A.gunIdle;
  A.roll = A.roll || A.walk;
  A.gunRoll = A.gunRoll || A.roll;
  A.runAim = A.runAim || A.gunWalk;
  A.idleLoop = A.idleLoop || A.idle;
  A.gunIdleLoop = A.gunIdleLoop || A.gunIdle;
}

// ---------- entrada ----------
const keys = {};
// sx/sy: mouse na tela; x/y: o mesmo ponto no mundo (recalculado a cada quadro pela câmera)
const mouse = { x: W / 2, y: H / 2, sx: W / 2, sy: H / 2, left: false, right: false, leftPressed: false };
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'F3') { debug = !debug; e.preventDefault(); }
  if (e.code === 'KeyR') reload();
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) player.rollBuffer = 0.15; // guarda o aperto por um instante
});
addEventListener('keyup', e => keys[e.code] = false);
function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  mouse.sx = (e.clientX - r.left) * W / r.width; mouse.sy = (e.clientY - r.top) * H / r.height;
  mouse.x = mouse.sx + cam.x; mouse.y = mouse.sy + cam.y;
}
addEventListener('mousemove', toLogical);
addEventListener('mousedown', e => {
  toLogical(e);
  if (e.button === 0) { mouse.left = true; mouse.leftPressed = true; }
  if (e.button === 2) mouse.right = true;
});
addEventListener('mouseup', e => {
  if (e.button === 0) mouse.left = false;
  if (e.button === 2) mouse.right = false;
});
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.left = mouse.right = false; });

// ---------- estado ----------
let debug = false;
const player = {
  x: W / 2, y: ROOM.y + ROOM.h - 90, vx: 0, vy: 0,
  dir: 0, hasGun: false, state: 'idle', // idle | walk | aim | shot | reload | roll
  frame: 0, t: 0, shotFired: false, ammo: MAG, reloadT: 0, aimAngle: Math.PI / 2,
  rollBuffer: 0, rollCd: 0, invuln: false,
  aimDir: 0, aimHold: 0, fireCd: 0, recoil: 0, walkT: 0,
};
const pickup = { x: W / 2, y: ROOM.y + 140, taken: false, t: 0 };
const bullets = [], puffs = [], popups = [], flashes = [], casings = [];

function dirIndex(dx, dy) {
  let a = Math.atan2(dx, dy);           // 0 = sul (baixo), +90° = leste
  if (a < 0) a += Math.PI * 2;
  return Math.round(a / (Math.PI * 2 / 16)) % 16;
}
// 16 setores; só troca de setor quando passa um pouco da borda (evita tremer entre dois sprites)
function stickyDir(prev, dx, dy) {
  let a = Math.atan2(dx, dy); if (a < 0) a += Math.PI * 2;
  let d = a - prev * Math.PI / 8; d = Math.atan2(Math.sin(d), Math.cos(d));
  if (Math.abs(d) < Math.PI / 16 + 0.06) return prev;
  return Math.round(a / (Math.PI / 8)) % 16;
}
function aimVec() {
  const hy = player.y - 70;             // mira a partir da altura do peito
  return { dx: mouse.x - player.x, dy: mouse.y - hy };
}
function reload() {
  if (!player.hasGun || player.ammo === MAG || player.reloadT > 0) return;
  player.reloadT = RELOAD_TIME; player.casingsOut = false; player.roundsIn = false;
  sfx('abrir');
}

function setState(s) {
  if (player.state === s) return;
  player.state = s; player.frame = 0; player.t = 0; player.shotFired = false;
}

// câmera segue o jogador (olhando um pouco para onde a mira aponta), presa nas bordas do mundo
function atualizarCamera(dt) {
  let tx = player.x - W / 2 + (mouse.sx - W / 2) * 0.18, ty = player.y - 70 - H / 2 + (mouse.sy - H / 2) * 0.18;
  if (window.chefeVivo && chefeVivo()) { tx += (CHEFE.x - player.x) * 0.35; ty += (CHEFE.y - CHEFE.z - 40 - player.y) * 0.35; }   // chefe.js: enquadra os dois
  tx = WORLD.w <= W ? (WORLD.w - W) / 2 : Math.max(0, Math.min(WORLD.w - W, tx));
  ty = WORLD.h <= H ? (WORLD.h - H) / 2 : Math.max(0, Math.min(WORLD.h - H, ty));
  const k = cam.snap ? 1 : 1 - Math.exp(-dt * 7); cam.snap = false;
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  mouse.x = mouse.sx + cam.x; mouse.y = mouse.sy + cam.y;
}

function update(dt) {
  atualizarCamera(dt);
  pickup.t += dt;
  if (player.reloadT > 0) {
    player.reloadT -= dt;
    // cápsulas vazias caem quando o tambor abre (~30% da animação)
    if (!player.casingsOut && player.reloadT < RELOAD_TIME * 0.7) { player.casingsOut = true; dropCasings(MAG - player.ammo); }
    if (!player.roundsIn && player.reloadT < RELOAD_TIME * 0.5) { player.roundsIn = true; sfx('balas'); }
    if (player.reloadT <= 0) { player.reloadT = 0; player.ammo = MAG; sfx('fechar'); popups.push({ x: player.x, y: player.y - 150, t: 0, text: 'recarregado' }); }
  }

  // --- rolada (Shift) ---
  player.rollCd = Math.max(0, player.rollCd - dt);
  player.rollBuffer = Math.max(0, player.rollBuffer - dt);
  if (player.rollBuffer > 0 && player.state !== 'roll' && player.rollCd <= 0) { player.rollBuffer = 0; startRoll(); }
  if (player.state === 'roll') { updateRoll(dt); mouse.leftPressed = false; return updateWorld(dt); }

  const reloading = player.reloadT > 0;
  const armed = player.hasGun;
  const aiming = armed && mouse.right && !reloading;
  const wantShot = armed && mouse.leftPressed;
  mouse.leftPressed = false;
  player.fireCd = Math.max(0, player.fireCd - dt);
  player.aimHold = Math.max(0, player.aimHold - dt);
  player.recoil *= Math.exp(-dt * 16);

  // --- direção da mira (com folga na borda para o sprite não piscar entre duas direções) ---
  if (armed) {
    const v = aimVec();
    player.aimAngle = Math.atan2(v.dy, v.dx);
    player.aimDir = stickyDir(player.aimDir, v.dx, v.dy);
  }

  // --- movimento: livre até mirando/atirando (corre atirando) ---
  let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  let iy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  if (window.TOQUE && TOQUE.ativo && (TOQUE.mx || TOQUE.my)) { ix = TOQUE.mx; iy = TOQUE.my; }   // toque.js: analógico
  const moving = !!(ix || iy);
  const combat = armed && !reloading && (aiming || player.aimHold > 0 || player.state === 'shot');
  const spd = combat ? SPEED * 0.88 : SPEED;
  const len = Math.max(1, Math.hypot(ix, iy));
  const k = 1 - Math.exp(-dt * 18);     // aceleração suave
  player.vx += (ix / len * spd - player.vx) * k; player.vy += (iy / len * spd - player.vy) * k;
  if (Math.abs(player.vx) < 1) player.vx = 0; if (Math.abs(player.vy) < 1) player.vy = 0;
  player.x = Math.max(ROOM.x + 28, Math.min(ROOM.x + ROOM.w - 28, player.x + player.vx * dt));
  player.y = Math.max(window.roomMinY ? roomMinY(player.x) : ROOM.y + 30, Math.min(ROOM.y + ROOM.h - 6, player.y + player.vy * dt));
  if (window.empurrar) empurrar(player);   // obstáculos da sala

  // --- disparo ---
  if (wantShot) {
    if (reloading) { /* recarregando */ }
    else if (player.ammo <= 0) { popups.push({ x: player.x, y: player.y - 150, t: 0, text: 'click!' }); sfx('vazio'); reload(); }
    else if (player.fireCd <= 0) {
      player.dir = player.aimDir; player.aimHold = AIM_HOLD; player.fireCd = FIRE_CD;
      if (moving) { fire(); }             // correndo: pernas seguem, o tiro sai na hora
      else if (STD) { player.state = 'shot'; player.t = 0; player.frame = 0; fire(); player.shotFired = true; }
      else {
        setState('shot');
        // começa um quadro antes do clarão para o tiro sair na hora do clique
        const fl = A.shot[DIRS[player.dir]].flash;
        player.t = Math.max(0, fl - 1); player.flashFrame = fl;
      }
    }
  }
  // começou a andar no meio do tiro parado: solta o tiro e passa a correr mirando
  if (player.state === 'shot' && moving) {
    if (!player.shotFired) { fire(); player.shotFired = true; }
    player.state = 'runAim';
  }

  // --- estado / quadro ---
  const fighting = armed && !reloading && (aiming || player.aimHold > 0 || player.state === 'shot');
  const wasMoving = player.state === 'walk' || player.state === 'runAim';
  if (moving && !wasMoving) player.walkT = 0;   // começa a passada do início
  if (player.state === 'shot' && STD) {
    // coice desenhado (8 quadros, começa e termina na pose de mira)
    player.t += dt * SHOT_FPS; player.frame = Math.floor(player.t);
    if (player.frame >= A.shot[DIRS[player.dir]].frames.length) setState(aiming || player.aimHold > 0 ? 'aim' : 'idle');
  } else if (player.state === 'shot') {
    player.t += dt * SHOT_FPS;
    player.frame = Math.floor(player.t);
    if (!player.shotFired && player.frame >= player.flashFrame) { fire(); player.shotFired = true; }
    if (player.frame >= FRAMES) setState(aiming || player.aimHold > 0 ? 'aim' : 'idle');
  } else if (fighting && moving) {
    // corre mirando: corpo para a mira, pernas andam (de ré se andar para trás da mira)
    player.dir = player.aimDir; player.state = 'runAim';
    const back = (ix * Math.cos(player.aimAngle) + iy * Math.sin(player.aimAngle)) / len < -0.3;
    player.walkT += dt * WALK_FPS * Math.min(1, Math.hypot(player.vx, player.vy) / spd + 0.25) * (back ? -1 : 1);
  } else if (fighting) {
    player.dir = player.aimDir; setState('aim');
    player.t += dt * AIM_FPS;
  } else if (reloading && !moving) {
    // recarga parada: quadro acompanha o tempo, termina junto com o recarregamento
    if (player.state !== 'reload') { player.state = 'reload'; player.t = 0; }
    player.frame = Math.min(FRAMES - 1, Math.floor((1 - player.reloadT / RELOAD_TIME) * FRAMES));
  } else if (moving) {
    player.dir = dirIndex(ix, iy); player.state = 'walk';
    player.walkT += dt * WALK_FPS * Math.min(1, Math.hypot(player.vx, player.vy) / SPEED + 0.25);
  } else {
    setState('idle');
    player.t += dt * IDLE_FPS;
  }
  updateWorld(dt);
}

// cambalhota: vai na direção das setas (ou para onde está virado), com aceleração suave
function startRoll() {
  let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  let iy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  if (window.TOQUE && TOQUE.ativo && (TOQUE.mx || TOQUE.my)) { ix = TOQUE.mx; iy = TOQUE.my; }
  if (ix || iy) player.dir = dirIndex(ix, iy);
  const a = player.dir * Math.PI / 8;   // direção exata do sprite escolhido
  player.rollDx = Math.sin(a); player.rollDy = Math.cos(a);
  player.rollPrev = 0;
  player.state = 'roll'; player.t = 0; player.frame = 0; player.shotFired = false;
  dust(player.x, player.y, 5);
}
function updateRoll(dt) {
  player.t += dt;
  const u = Math.min(1, player.t / ROLL_TIME);
  // devagar no agachar, rápido no meio, freia ao levantar
  const s = (1 - Math.cos(Math.PI * u)) / 2;
  const step = (s - player.rollPrev) * ROLL_DIST; player.rollPrev = s;
  player.x = Math.max(ROOM.x + 28, Math.min(ROOM.x + ROOM.w - 28, player.x + player.rollDx * step));
  player.y = Math.max(window.roomMinY ? roomMinY(player.x) : ROOM.y + 30, Math.min(ROOM.y + ROOM.h - 6, player.y + player.rollDy * step));
  if (window.empurrar) empurrar(player);
  player.frame = Math.min(FRAMES - 1, Math.floor(u * FRAMES));
  player.invuln = u > 0.1 && u < 0.8;     // janela de invencibilidade (para os inimigos)
  if (Math.random() < 0.5 && u > 0.15 && u < 0.85) dust(player.x, player.y, 1);
  if (u >= 1) {
    player.invuln = false; player.rollCd = ROLL_COOLDOWN; dust(player.x, player.y, 4);
    // sai andando sem tranco
    player.vx = player.rollDx * SPEED * 0.6; player.vy = player.rollDy * SPEED * 0.6;
    setState('idle');
  }
}
function dust(x, y, n) {
  for (let i = 0; i < n; i++) puffs.push({ x: x + (Math.random() - .5) * 30, y: y - 4, vx: (Math.random() - .5) * 90, vy: -Math.random() * 40, t: 0, life: 0.4 + Math.random() * 0.2, dust: true });
}

function updateWorld(dt) {
  if (window.updateEnemies) updateEnemies(dt);   // grinner.js
  if (window.updateBombas) updateBombas(dt);     // bomba.js: o Pavio
  if (window.updateRadios) updateRadios(dt);     // radio.js: o Rádio
  if (window.updateDiamantes) updateDiamantes(dt);   // diamantes.js: colecionáveis
  if (window.updateChefe) updateChefe(dt);           // chefe.js: o Morcegão
  if (window.updateArmadilhas) updateArmadilhas(dt); // armadilhas.js
  if (window.updateBaus) updateBaus(dt);             // baus.js: baús, emboscada, mímicos, porta de diamante
  if (window.updateItens) updateItens(dt);       // itens.js: vida, granadas
  if (window.updateRooms) updateRooms(dt);       // salas.js: portas e troca de sala
  // --- pegar arma ---
  if (!pickup.taken && Math.hypot(player.x - pickup.x, player.y - pickup.y) < 48) {
    pickup.taken = true; player.hasGun = true; player.ammo = MAG; sfx('engatilhar');
    popups.push({ x: pickup.x, y: pickup.y - 60, t: 0, text: 'REVÓLVER!', big: true });
    for (let i = 0; i < 14; i++) puffs.push({ x: pickup.x, y: pickup.y - 10, vx: Math.cos(i / 14 * 6.28) * 120, vy: Math.sin(i / 14 * 6.28) * 120, t: 0, life: 0.45, star: true });
  }

  // --- balas ---
  for (const b of bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt;
    b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > 6) b.trail.shift();
    if (window.balaBateu ? balaBateu(b, dt) : (b.x < 40 || b.x > W - 40 || b.y < 70 || b.y > H - 30)) {
      b.dead = true;   // parede, obstáculo ou fora da sala
      for (let i = 0; i < 6; i++) puffs.push({ x: b.x, y: b.y, vx: (Math.random() - .5) * 160, vy: (Math.random() - .5) * 160, t: 0, life: 0.35 });
    }
  }
  remove(bullets);
  for (const p of puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; if (p.t > p.life) p.dead = true; }
  remove(puffs);
  for (const f of flashes) { f.t += dt; if (f.t > f.life) f.dead = true; }
  remove(flashes);
  for (const c of casings) {
    c.t += dt; c.vz -= 900 * dt; c.z += c.vz * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    if (c.z < 0) { if (c.vz < -60) sfx('capsula', -c.vz); c.z = 0; c.vz = -c.vz * 0.45; c.vx *= 0.6; c.vy *= 0.6; c.vr *= 0.6; }
    if (c.t > 2.2) c.dead = true;
  }
  remove(casings);
  for (const p of popups) { p.t += dt; if (p.t > 1.1) p.dead = true; }
  remove(popups);
}
function remove(arr) { for (let i = arr.length - 1; i >= 0; i--) if (arr[i].dead) arr.splice(i, 1); }

// boca do cano: ponto do clarão no sprite de tiro (sprites-data.js), ou estimativa pela mira
function muzzle() {
  const d = (A.aimStd || A.shot)[DIRS[player.dir]];   // boca do cano na pose padrão de mira
  if (d && d.fx != null) return { x: player.x - d.ax + d.fx, y: player.y - d.ay + d.fy };
  const a = player.aimAngle;
  return { x: player.x + Math.cos(a) * 62, y: player.y - 70 + Math.sin(a) * 62 };
}

function fire() {
  player.ammo--; player.recoil = 1;
  sfx('tiro');
  const m = muzzle();
  // a bala sai do cano em direção ao cursor
  let a = player.aimAngle;
  if (Math.hypot(mouse.x - m.x, mouse.y - m.y) > 40) a = Math.atan2(mouse.y - m.y, mouse.x - m.x);
  bullets.push({ x: m.x, y: m.y, vx: Math.cos(a) * BULLET_SPEED, vy: Math.sin(a) * BULLET_SPEED, t: 0, trail: [], h: player.y - m.y });   // h: altura do voo (para bater nos obstáculos)
  for (let i = 0; i < 5; i++) puffs.push({ x: m.x, y: m.y, vx: Math.cos(a + (Math.random() - .5)) * 140, vy: Math.sin(a + (Math.random() - .5)) * 140, t: 0, life: 0.25 });
  // clarão de luz: ilumina o personagem, o chão e as paredes por um instante
  flashes.push({ x: m.x, y: m.y, a, t: 0, life: 0.16, seed: Math.random() * 6.28 });
  shake = 4;
}

function dropCasings(n) {
  const m = { x: player.x + (player.dir > 8 ? -14 : 14), y: player.y - 60 };
  for (let i = 0; i < n; i++) {
    casings.push({ x: m.x + (Math.random() - .5) * 10, y: player.y - 4 + Math.random() * 10, z: 60 + Math.random() * 10,
      vx: (Math.random() - .5) * 120, vy: (Math.random() - .2) * 50, vz: 120 + Math.random() * 120,
      rot: Math.random() * 6.28, vr: (Math.random() - .5) * 30, t: -i * 0.04 });
  }
}

// ---------- desenho ----------
let shake = 0;
const floorCanvas = document.createElement('canvas');
function buildRoom() {
  floorCanvas.width = WORLD.w; floorCanvas.height = WORLD.h;
  const f = floorCanvas.getContext('2d');
  const MAPA = window.MAPA && window.MAPA.ok;           // salas.js: mini-dungeon (câmaras + corredores)
  const L = window.ROOM_LOOK || { wall: '#3a2a1f', stripe: '#2b1e16', base: '#5a4330', floor: [122, 96, 70], seam: '#3d2c20' };
  f.fillStyle = '#1a120c'; f.fillRect(0, 0, WORLD.w, WORLD.h);
  // parede do fundo (lambri) — só na sala antiga, de um retângulo
  const wt = ROOM.y - 110;               // topo da parede do fundo
  if (!MAPA) {
  f.fillStyle = L.wall; f.fillRect(ROOM.x - 30, wt, ROOM.w + 60, ROOM.y - wt);
  f.fillStyle = L.stripe;
  for (let x = ROOM.x - 30; x < ROOM.x + ROOM.w + 30; x += 64) f.fillRect(x, wt + 20, 6, ROOM.y - wt - 30);
  if (window.drawBackWallDeco) drawBackWallDeco(f);
  f.fillStyle = L.base; f.fillRect(ROOM.x - 30, ROOM.y - 22, ROOM.w + 60, 10);
  }
  // chão: tábuas, ladrilho xadrez ou pedra (sorteado por sala)
  if (L.piso === 'xadrez' || L.piso === 'pedra') drawTileFloor(f, L);
  else for (let y = ROOM.y; y < ROOM.y + ROOM.h; y += 32) {
    const off = ((y - ROOM.y) / 32) % 2 ? 0 : 90;
    for (let x = ROOM.x - off; x < ROOM.x + ROOM.w; x += 180) {
      const shade = 0.85 + ((x * 13 + y * 7) % 17) / 100;
      f.fillStyle = `rgb(${Math.round(L.floor[0] * shade)},${Math.round(L.floor[1] * shade)},${Math.round(L.floor[2] * shade)})`;
      const x0 = Math.max(ROOM.x, x), x1 = Math.min(ROOM.x + ROOM.w, x + 180);
      f.fillRect(x0, y, x1 - x0, 32);
      f.fillStyle = L.seam; f.fillRect(x0, y + 30, x1 - x0, 3); f.fillRect(x1 - 3, y, 3, 32);
    }
  }
  // bordas grossas pretas (estilo cartoon)
  if (MAPA) desenharMapa(f, L);          // paredes, faces com papel de parede e quadros
  else {
    f.lineWidth = 8; f.strokeStyle = '#0d0907';
    f.strokeRect(ROOM.x - 4, ROOM.y - 4, ROOM.w + 8, ROOM.h + 8);
    f.strokeRect(ROOM.x - 34, wt - 4, ROOM.w + 68, ROOM.y - wt + 8);
  }
  if (window.drawObstacleShadows) drawObstacleShadows(f);
}
// vinheta fixa na tela (desenhada por cima do mundo)
const vinheta = document.createElement('canvas'); vinheta.width = W; vinheta.height = H;
{ const v = vinheta.getContext('2d'), vg = v.createRadialGradient(W / 2, H / 2, 240, W / 2, H / 2, 760);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,5,2,0.7)'); v.fillStyle = vg; v.fillRect(0, 0, W, H); }

// piso de ladrilhos (xadrez) ou de pedras irregulares
function drawTileFloor(f, L) {
  const c = L.floor, xad = L.piso === 'xadrez', T = xad ? 48 : 64;
  for (let y = ROOM.y, r = 0; y < ROOM.y + ROOM.h; y += xad ? T : 32, r++) {
    const off = xad ? 0 : (r % 2) * 32;
    for (let x = ROOM.x - off, k = 0; x < ROOM.x + ROOM.w; x += T, k++) {
      const x0 = Math.max(ROOM.x, x), x1 = Math.min(ROOM.x + ROOM.w, x + T), y1 = Math.min(ROOM.y + ROOM.h, y + (xad ? T : 32));
      const s = xad ? ((r + k) % 2 ? 0.62 : 1.02) : 0.78 + ((x * 7 + y * 13) % 23) / 100;
      f.fillStyle = `rgb(${Math.round(c[0] * s)},${Math.round(c[1] * s)},${Math.round(c[2] * s * (xad ? 0.98 : 1.04))})`;
      f.fillRect(x0, y, x1 - x0, y1 - y);
      f.fillStyle = L.seam; f.fillRect(x0, y1 - 2, x1 - x0, 2); f.fillRect(x1 - 2, y, 2, y1 - y);
    }
  }
}

function currentAnim() {
  const st = player.state;
  if (!player.hasGun) return st === 'roll' ? A.roll : st === 'walk' ? A.walk : A.idleLoop;
  if (st === 'walk') return A.gunWalk;
  if (st === 'runAim') return A.runAim;
  if (st === 'aim') return A.aimLoop;
  if (st === 'shot') return A.shot;
  if (st === 'reload') return A.reload;
  if (st === 'roll') return A.gunRoll;
  return A.gunIdleLoop;
}

// vai e volta 0..n-1..0: movimentos sutis (respirar, mirar) sem "emenda" de loop
function pingPong(t, n) {
  if (n < 2) return 0;
  const p = Math.floor(t) % (2 * n - 2);
  return p < n ? p : 2 * n - 2 - p;
}
function frameIndex(d) {
  const n = d.frames.length, st = player.state;
  if (n === 1) return 0;
  if (st === 'walk' || st === 'runAim') {
    // só o trecho que emenda certinho (calculado em gerar-dados.ps1)
    const [s0, L] = d.loop; const i = Math.floor(player.walkT);
    return s0 + ((i % L) + L) % L;
  }
  // loops fechados (1º e último quadro gerados iguais): toca sempre para frente, sem vai-e-volta
  if (st === 'idle' || st === 'aim') return STD ? Math.floor(player.t) % n : pingPong(player.t, n);
  let i = Math.max(0, Math.min(n - 1, player.frame));
  if (st === 'shot' && d.tint.includes(i)) {
    // quadro pintado de laranja pelo clarão: usa o vizinho limpo (a luz é desenhada pelo jogo)
    for (let k = 1; k < n; k++) { if (i - k >= 0 && !d.tint.includes(i - k)) { i -= k; break; } if (i + k < n && !d.tint.includes(i + k)) { i += k; break; } }
  }
  return i;
}

function drawPlayer() {
  const set = currentAnim(); const d = set[DIRS[player.dir]];
  const im = d.frames[frameIndex(d)];
  // sombra
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.ellipse(player.x, player.y, 30, 9, 0, 0, Math.PI * 2); g.fill();
  // coice do revólver: empurra o corpo um pouco para trás da mira
  const rx = -Math.cos(player.aimAngle) * player.recoil * 6, ry = -Math.sin(player.aimAngle) * player.recoil * 4;
  const st = player.state;
  // parado o coice já está desenhado nos quadros do tiro; correndo, o empurrão leve faz o papel dele
  const push = STD && st === 'shot' ? 0.3 : 1;
  if (player.hurtT > 0 && Math.floor(player.hurtT * 14) % 2) g.globalAlpha = 0.35;   // pisca depois de apanhar
  blit(g, im, Math.round(player.x - d.ax + rx * push), Math.round(player.y - d.ay + ry * push));
  g.globalAlpha = 1;
  if (debug) { g.strokeStyle = '#0f0'; g.strokeRect(Math.round(player.x - d.ax), Math.round(player.y - d.ay), im.width, im.height); g.fillStyle = '#f00'; g.fillRect(player.x - 2, player.y - 2, 4, 4); }
}
function drawPickup() {
  if (pickup.taken || !A.icon) return;
  const bob = Math.sin(pickup.t * 3) * 6;
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.ellipse(pickup.x, pickup.y + 4, 24 - bob, 7, 0, 0, Math.PI * 2); g.fill();
  const glow = g.createRadialGradient(pickup.x, pickup.y - 26 + bob, 4, pickup.x, pickup.y - 26 + bob, 60);
  glow.addColorStop(0, 'rgba(255,220,140,0.35)'); glow.addColorStop(1, 'rgba(255,220,140,0)');
  g.fillStyle = glow; g.fillRect(pickup.x - 60, pickup.y - 90 + bob, 120, 120);
  const s = 2; // ícone 48px desenhado em 2x
  g.drawImage(A.icon, Math.round(pickup.x - A.icon.width * s / 2), Math.round(pickup.y - 26 + bob - A.icon.height * s / 2), A.icon.width * s, A.icon.height * s);
}

function drawBullets() {
  for (const b of bullets) {
    for (let i = 0; i < b.trail.length; i++) {
      const p = b.trail[i]; g.fillStyle = `rgba(240,225,190,${i / b.trail.length * 0.5})`;
      g.beginPath(); g.arc(p.x, p.y, 3 + i * 0.6, 0, 7); g.fill();
    }
    g.fillStyle = '#f3e7c8'; g.strokeStyle = '#0d0907'; g.lineWidth = 3;
    g.beginPath(); g.arc(b.x, b.y, 7, 0, 7); g.fill(); g.stroke();
  }
  for (const p of puffs) {
    const k = 1 - p.t / p.life;
    g.fillStyle = p.star ? `rgba(255,225,150,${k})` : p.dust ? `rgba(150,120,90,${k * 0.7})` : `rgba(235,220,190,${k})`;
    g.strokeStyle = `rgba(13,9,7,${k})`; g.lineWidth = 2;
    g.beginPath(); g.arc(p.x, p.y, (p.star ? 5 : 8) * (0.5 + k), 0, 7); g.fill(); g.stroke();
  }
}

function drawHud() {
  if (window.drawEnemyHud) drawEnemyHud();
  if (window.drawItensHud) drawItensHud();
  g.textAlign = 'left';
  if (player.hasGun) {
    // tambor do revólver: 6 câmaras
    const cx = W - 90, cy = H - 70;
    g.fillStyle = '#2b2420'; g.strokeStyle = '#0d0907'; g.lineWidth = 4;
    g.beginPath(); g.arc(cx, cy, 34, 0, 7); g.fill(); g.stroke();
    for (let i = 0; i < MAG; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / MAG;
      g.fillStyle = i < player.ammo ? '#d9b46a' : '#120d0a';
      g.beginPath(); g.arc(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, 8, 0, 7); g.fill(); g.lineWidth = 2; g.stroke();
    }
    if (player.reloadT > 0) { g.fillStyle = '#f3e7c8'; g.font = '16px Georgia'; g.fillText('recarregando…', W - 210, H - 120); }
  }
  // mira (na tela)
  if (window.TOQUE && TOQUE.ativo && !TOQUE.mirando) return drawDebug();
  const aiming = player.hasGun && mouse.right;
  const mx = mouse.sx, my = mouse.sy;
  g.strokeStyle = aiming ? '#e8443a' : '#f3e7c8'; g.lineWidth = 3;
  const r = aiming ? 10 : 14;
  g.beginPath(); g.arc(mx, my, r, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(mx - r - 6, my); g.lineTo(mx - r + 3, my); g.moveTo(mx + r - 3, my); g.lineTo(mx + r + 6, my);
  g.moveTo(mx, my - r - 6); g.lineTo(mx, my - r + 3); g.moveTo(mx, my + r - 3); g.lineTo(mx, my + r + 6); g.stroke();
  drawDebug();
}
function drawPopups() {
  g.textAlign = 'center';
  for (const p of popups) {
    const k = p.t / 1.1;
    g.globalAlpha = 1 - k; g.font = (p.big ? 'bold 30px' : 'bold 18px') + ' Georgia';
    g.lineWidth = 5; g.strokeStyle = '#0d0907'; g.fillStyle = '#f3e7c8';
    g.strokeText(p.text, p.x, p.y - k * 30); g.fillText(p.text, p.x, p.y - k * 30);
  }
  g.globalAlpha = 1; g.textAlign = 'left';
}
function drawDebug() {
  if (debug) {
    g.fillStyle = '#0f0'; g.font = '14px monospace';
    g.fillText(`state=${player.state} dir=${DIRS[player.dir]} frame=${player.frame} gun=${player.hasGun} ammo=${player.ammo}`, 10, 20);
  }
}

function draw() {
  g.save();
  g.fillStyle = '#0d0907'; g.fillRect(0, 0, W, H);
  if (shake > 0) { g.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= 0.8; if (shake < 0.3) shake = 0; }
  g.translate(-Math.round(cam.x), -Math.round(cam.y));   // mundo → tela
  g.drawImage(floorCanvas, 0, 0);
  if (window.drawDoors) drawDoors();
  // ordena por y: ícone e jogador
  const items = [{ y: pickup.y, f: drawPickup }, { y: player.y, f: drawPlayer }];
  if (window.enemyDrawItems) items.push(...enemyDrawItems());
  if (window.obstacleDrawItems) items.push(...obstacleDrawItems());
  if (window.bombaDrawItems) items.push(...bombaDrawItems());
  if (window.radioDrawItems) items.push(...radioDrawItems());
  if (window.diamantesDrawItems) items.push(...diamantesDrawItems());
  if (window.chefeDrawItems) items.push(...chefeDrawItems());
  if (window.armadilhasDrawItems) items.push(...armadilhasDrawItems());
  if (window.bausDrawItems) items.push(...bausDrawItems());
  if (window.itensDrawItems) items.push(...itensDrawItems());   // salas.js: caixas, paredes, lápides…
  items.sort((a, b) => a.y - b.y);
  drawCasings();
  for (const it of items) it.f();
  drawBullets();
  if (window.drawInkDrops) drawInkDrops();
  if (window.drawExplosoes) drawExplosoes();
  // luz da vela do jogador
  const lx = player.x, ly = player.y - 120;
  const lg = g.createRadialGradient(lx, ly, 30, lx, ly, 520);
  lg.addColorStop(0, 'rgba(255,200,120,0.10)'); lg.addColorStop(0.5, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(5,2,0,0.45)');
  g.fillStyle = lg; g.fillRect(cam.x - 20, cam.y - 20, W + 40, H + 40);
  drawFlashes();
  drawPopups();
  g.restore();
  g.drawImage(vinheta, 0, 0);
  if (window.drawMinimapa) drawMinimapa();         // salas.js
  drawHud();
  if (window.drawToque) drawToque();               // toque.js: controles na tela do celular
  if (window.drawRoomOverlay) drawRoomOverlay();   // escurece na troca de sala
  if (window.drawChefeHud) drawChefeHud();         // chefe.js: as 2 barras de vida
  if (window.drawDiamantesHud) drawDiamantesHud(); // diamantes.js: faixa dos 7 ao pegar um
  if (window.drawMenu) drawMenu();                 // menu.js: pausa
}

// luz do disparo: brilho quente que se espalha pela sala e some rápido
function drawFlashes() {
  if (!flashes.length) return;
  // estrela de clarão estilo desenho animado (contorno preto grosso), por cima de tudo
  for (const f of flashes) {
    const k = 1 - f.t / f.life; if (k < 0.35) continue;
    const r = 26 * (0.6 + 0.6 * k);
    g.save(); g.translate(f.x + Math.cos(f.a) * 10, f.y + Math.sin(f.a) * 10); g.rotate(f.a + f.seed);
    g.beginPath();
    for (let i = 0; i < 16; i++) { const rr = i % 2 ? r * 0.42 : r * (i % 4 ? 0.8 : 1.15); const a = i * Math.PI / 8; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.lineWidth = 4; g.strokeStyle = '#0d0907'; g.fillStyle = '#ffe27a'; g.fill(); g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.3, 0, 7); g.fillStyle = '#fffbe8'; g.fill();
    g.restore();
  }  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const f of flashes) {
    const k = 1 - f.t / f.life;            // 1 -> 0
    const e = k * k;                         // apaga rápido, cauda suave
    // 1) clarão amplo na sala (ilumina chão, paredes e o próprio personagem)
    const R = 340 + 80 * (1 - k);
    const wide = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, R);
    wide.addColorStop(0, `rgba(255,214,140,${0.75 * e})`);
    wide.addColorStop(0.35, `rgba(255,160,70,${0.3 * e})`);
    wide.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = wide; g.fillRect(f.x - R, f.y - R, R * 2, R * 2);
    // 2) poça de luz no chão, embaixo do jogador
    g.save(); g.translate(player.x, player.y); g.scale(1, 0.35);
    const pool = g.createRadialGradient(0, 0, 0, 0, 0, 180);
    pool.addColorStop(0, `rgba(255,200,120,${0.35 * e})`); pool.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = pool; g.beginPath(); g.arc(0, 0, 180, 0, 7); g.fill(); g.restore();
    // 3) núcleo branco-quente na boca do cano
    const core = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 70);
    core.addColorStop(0, `rgba(255,255,235,${0.95 * k})`);
    core.addColorStop(0.3, `rgba(255,230,150,${0.6 * k})`);
    core.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = core; g.beginPath(); g.arc(f.x, f.y, 70, 0, 7); g.fill();
    // 4) raios de luz em leque na direção do tiro
    g.save(); g.translate(f.x, f.y); g.rotate(f.a);
    for (let i = 0; i < 5; i++) {
      const sp = (i - 2) * 0.22 + Math.sin(f.seed + i * 1.7) * 0.06;
      const L = (140 + 60 * Math.sin(f.seed * 3 + i)) * (0.6 + 0.4 * k);
      g.save(); g.rotate(sp);
      const ray = g.createLinearGradient(0, 0, L, 0);
      ray.addColorStop(0, `rgba(255,245,200,${0.55 * k})`); ray.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = ray; g.beginPath(); g.moveTo(0, -3); g.lineTo(L, -10); g.lineTo(L, 10); g.lineTo(0, 3); g.closePath(); g.fill();
      g.restore();
    }
    g.restore();
  }
  g.restore();
}

// cápsulas de latão caindo e quicando no chão durante a recarga
function drawCasings() {
  for (const c of casings) {
    if (c.t < 0) continue;
    const fade = Math.min(1, (2.2 - c.t) / 0.5);
    g.globalAlpha = fade;
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(c.x, c.y, 5, 2, 0, 0, 7); g.fill();
    g.save(); g.translate(c.x, c.y - c.z); g.rotate(c.rot);
    g.fillStyle = '#d9b46a'; g.strokeStyle = '#0d0907'; g.lineWidth = 2;
    g.beginPath(); g.rect(-6, -3, 12, 6); g.fill(); g.stroke();
    g.fillStyle = '#f3dc9a'; g.fillRect(-4, -2, 6, 2);
    g.restore();
  }
  g.globalAlpha = 1;
}

let last = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (window.MENU && MENU.aberto) updateMenu(dt); else update(dt);   // menu.js: pausado, o mundo congela
  draw();
  requestAnimationFrame(loop);
}

loadAll().then(() => window.loadEnemies && loadEnemies()).then(() => {
  if (!window.SPRITE_DATA) { document.getElementById("load").textContent = "faltando sprites-data.js (rode gerar-dados.ps1)"; return; }
  const missing = ['idle', 'walk', 'gunIdle', 'gunWalk'].filter(k => !A[k]);
  if (missing.length) { document.getElementById('load').textContent = 'faltando sprites: ' + missing.join(', '); return; }
  buildRoom();
  document.getElementById('load').remove();
  requestAnimationFrame(loop);
});
