// DEADLY ROUTINE — sons do revólver do jogador, sintetizados na hora (Web Audio).
// Não precisa de arquivo: funciona até abrindo o index.html direto pelo JOGAR.bat.
// sfx('tiro') · sfx('vazio') · sfx('abrir') · sfx('balas') · sfx('fechar') · sfx('engatilhar') · sfx('capsula', força)
'use strict';

const SFX = { ctx: null, out: null, rev: null, noise: null, ultimaCapsula: 0 };

// o navegador só libera o áudio depois de um clique/tecla: cria (ou acorda) o contexto nesse momento
function sfxCtx() {
  if (!SFX.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ac = SFX.ctx = new AC();
    // saída: compressor (vários tiros seguidos não estouram) + um pouco de eco de sala de pedra
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ac.destination);
    SFX.out = ac.createGain(); SFX.out.gain.value = 1.4; SFX.out.connect(comp);
    const ir = ac.createBuffer(2, ac.sampleRate * 0.9, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
    const conv = ac.createConvolver(); conv.buffer = ir;
    SFX.rev = ac.createGain(); SFX.rev.gain.value = 0.22; SFX.rev.connect(conv); conv.connect(comp);
    SFX.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const n = SFX.noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  }
  if (SFX.ctx.state === 'suspended') SFX.ctx.resume();
  return SFX.ctx;
}
['pointerdown', 'mousedown', 'keydown'].forEach(ev => addEventListener(ev, sfxCtx, { passive: true }));

// liga um nó na saída (seco + um tanto de eco)
function sfxSaida(node, eco = 1) { node.connect(SFX.out); if (eco > 0) { const e = SFX.ctx.createGain(); e.gain.value = eco; node.connect(e); e.connect(SFX.rev); } }
// envelope: sobe em a segundos, cai exponencialmente até sumir em d segundos
function sfxEnv(gain, t, pico, a, d) { gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(pico, t + a); gain.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }

// rajada de ruído filtrado (estalo, pólvora, metal batendo)
function sfxRuido(t, tipo, freq, q, pico, d, freqFim, eco = 1) {
  const ac = SFX.ctx, src = ac.createBufferSource(); src.buffer = SFX.noise;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ac.createBiquadFilter(); f.type = tipo; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (freqFim) f.frequency.exponentialRampToValueAtTime(freqFim, t + d);
  const gn = ac.createGain(); sfxEnv(gn, t, pico, 0.001, d);
  src.connect(f); f.connect(gn); sfxSaida(gn, eco);
  src.start(t, Math.random() * 0.5); src.stop(t + d + 0.05);
}
// tom que cai de altura (o "bum" grave do tiro)
function sfxTom(t, tipo, f0, f1, pico, d, eco = 1) {
  const ac = SFX.ctx, o = ac.createOscillator(); o.type = tipo;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
  const gn = ac.createGain(); sfxEnv(gn, t, pico, 0.002, d);
  o.connect(gn); sfxSaida(gn, eco); o.start(t); o.stop(t + d + 0.05);
}
// "ting" metálico: parciais inarmônicas (latão, aço)
function sfxMetal(t, f, pico, d, eco = 0.6) {
  for (const [r, v] of [[1, 1], [2.76, 0.5], [5.4, 0.28], [8.9, 0.12]]) if (f * r < 20000) sfxTom(t, 'sine', f * r, f * r * 0.995, pico * v, d / Math.sqrt(r), eco);
}
// clique mecânico curto (cão, gatilho, tambor)
function sfxClique(t, f, pico) { sfxRuido(t, 'bandpass', f, 6, pico, 0.025, 0, 0.3); sfxMetal(t, f * 0.9, pico * 0.25, 0.05, 0.2); }

function sfx(nome, forca = 1) {
  const ac = sfxCtx(); if (!ac) return;
  const t = ac.currentTime + 0.005, v = 0.92 + Math.random() * 0.16;     // cada tiro sai um pouco diferente
  switch (nome) {
    case 'tiro':           // revólver antigo: estalo + explosão de pólvora + "bum" grave + cauda na sala
      sfxRuido(t, 'highpass', 2500, 0.7, 0.9 * v, 0.03, 0, 0.6);
      sfxRuido(t, 'lowpass', 5200 * v, 0.9, 1.0, 0.28, 380, 1.4);
      sfxTom(t, 'sine', 150 * v, 42, 1.1, 0.2, 0.5);
      sfxTom(t, 'triangle', 90 * v, 35, 0.45, 0.32, 0.8);
      sfxRuido(t + 0.02, 'bandpass', 700, 0.6, 0.3, 0.45, 220, 2);
      sfxClique(t + 0.07, 3200, 0.12);                                      // o cão voltando
      break;
    case 'vazio':          // "click!" seco: cão batendo na câmara vazia
      sfxClique(t, 3600, 1.2); sfxClique(t + 0.012, 2400, 0.6);
      break;
    case 'abrir':          // tambor destrava e gira para fora
      sfxClique(t, 2800, 0.4);
      sfxRuido(t + 0.04, 'bandpass', 1500, 4, 0.22, 0.12, 900, 0.5);
      sfxMetal(t + 0.09, 1250, 0.18, 0.18);
      break;
    case 'balas':          // as balas novas entrando no tambor, uma a uma
      for (let i = 0; i < 6; i++) { const ti = t + i * 0.055 + Math.random() * 0.01; sfxClique(ti, 2000 + Math.random() * 600, 0.18); sfxMetal(ti, 2300 + Math.random() * 400, 0.05, 0.06, 0.3); }
      break;
    case 'fechar':         // tambor fecha com um estalo e o cão é engatilhado
      sfxClique(t, 2200, 0.55); sfxMetal(t, 900, 0.22, 0.14);
      sfxClique(t + 0.13, 3400, 0.35); sfxClique(t + 0.17, 2600, 0.3);
      break;
    case 'engatilhar':     // pegou o revólver: dois cliques do cão
      sfxClique(t, 3000, 0.45); sfxClique(t + 0.09, 2300, 0.4); sfxMetal(t + 0.09, 1100, 0.12, 0.12);
      break;
    case 'porta-abrir': {  // trinco + rangido de dobradiça velha: trem de pulsos irregular passando por ressonâncias de madeira
      sfxClique(t, 1800, 0.6); sfxMetal(t, 700, 0.15, 0.2);
      const o = ac.createOscillator(); o.type = 'sawtooth';
      const curva = new Float32Array(24); for (let i = 0; i < 24; i++) curva[i] = 38 + 40 * Math.sin(i * 0.7) * Math.sin(i * 0.23) + Math.random() * 18;
      o.frequency.setValueCurveAtTime(curva, t + 0.08, 0.95);
      const mix = ac.createGain(), t0 = t + 0.08;                      // sobe, segura o rangido e solta
      mix.gain.setValueAtTime(0.0001, t0); mix.gain.exponentialRampToValueAtTime(1.8, t0 + 0.12);
      mix.gain.setValueAtTime(1.8, t0 + 0.75); mix.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.0);
      for (const [f, q, v] of [[640, 14, 1], [1150, 16, 0.7], [2300, 18, 0.35]]) {
        const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * (0.95 + Math.random() * 0.1); bp.Q.value = q;
        const gv = ac.createGain(); gv.gain.value = v; o.connect(bp); bp.connect(gv); gv.connect(mix);
      }
      sfxSaida(mix, 1.2); o.start(t + 0.08); o.stop(t + 1.15);
      break;
    }
    case 'porta-bater':    // porta pesada batendo: baque grave + madeira + trinco + eco forte da sala
      sfxTom(t, 'sine', 120, 38, 1.3, 0.35, 1.2);
      sfxTom(t, 'triangle', 70, 30, 0.6, 0.5, 1.5);
      sfxRuido(t, 'lowpass', 1400, 1.2, 1.0, 0.18, 200, 1.8);
      sfxRuido(t, 'bandpass', 420, 2, 0.5, 0.12, 0, 1.2);
      sfxClique(t + 0.03, 2600, 0.5); sfxMetal(t + 0.03, 820, 0.25, 0.25);
      break;
    // ---- o Pavio (bomba) ---- (forca = volume pela distância)
    case 'pavio': {        // pavio aceso: chiado que sobe + estalinhos de faísca
      const k = forca;
      sfxRuido(t, 'highpass', 2600, 0.8, 0.35 * k, 0.85, 6500, 0.4);
      sfxRuido(t, 'bandpass', 5000, 3, 0.25 * k, 0.85, 8000, 0.3);
      for (let i = 0; i < 9; i++) sfxClique(t + Math.random() * 0.8, 4000 + Math.random() * 3000, 0.12 * k);
      break;
    }
    case 'explosao':       // KABUM: estalo, rajada de ruído, grave que despenca, ronco longo e eco forte
      sfxRuido(t, 'highpass', 1800, 0.7, 1.0 * forca, 0.06, 0, 0.8);
      sfxRuido(t, 'lowpass', 4200, 0.8, 1.3 * forca, 0.9, 120, 2.2);
      sfxTom(t, 'sine', 110, 26, 1.6 * forca, 0.75, 0.8);
      sfxTom(t, 'triangle', 70, 22, 0.9 * forca, 1.1, 1.2);
      sfxRuido(t + 0.05, 'bandpass', 380, 0.8, 0.6 * forca, 1.4, 80, 2.5);
      for (let i = 0; i < 6; i++) sfxClique(t + 0.15 + Math.random() * 0.6, 1500 + Math.random() * 2500, 0.2 * forca);   // estilhaços caindo
      break;
    case 'boing': {        // caiu do alto e quicou (mola de desenho animado)
      const ac2 = ac, o = ac2.createOscillator(), gn = ac2.createGain(), lfo = ac2.createOscillator(), lg = ac2.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.08); o.frequency.exponentialRampToValueAtTime(220, t + 0.4);
      lfo.frequency.value = 22; lg.gain.value = 40; lfo.connect(lg); lg.connect(o.frequency);
      sfxEnv(gn, t, 0.45 * forca, 0.01, 0.45); o.connect(gn); sfxSaida(gn, 0.4);
      o.start(t); lfo.start(t); o.stop(t + 0.5); lfo.stop(t + 0.5);
      break;
    }
    case 'vida':           // pegou uma vela: arpejo de sininho
      [660, 880, 1320, 1760].forEach((f, i) => sfxTom(t + i * 0.07, 'sine', f, f * 1.003, 0.32, 0.5, 0.8));
      break;
    case 'lancar':         // granada saindo da mão: assobio de ar
      sfxRuido(t, 'bandpass', 900, 2, 0.35, 0.28, 2600, 0.3);
      sfxClique(t, 2800, 0.25);                                              // a argola saindo
      break;
    case 'quique':         // granada batendo no chão
      sfxMetal(t, 1400 + Math.random() * 500, 0.22 * forca, 0.12, 0.4); sfxRuido(t, 'lowpass', 900, 1, 0.3 * forca, 0.06, 0, 0.3);
      break;
    case 'escopeta':       // escopeta de dois canos: estouro largo, chumbo espalhando, eco grande
      sfxRuido(t, 'highpass', 1400, 0.6, 1.0 * forca, 0.05, 0, 0.8);
      sfxRuido(t, 'lowpass', 3000, 0.7, 1.2 * forca, 0.4, 200, 1.8);
      sfxTom(t, 'sine', 140, 40, 1.1 * forca, 0.35, 1);
      for (let i = 0; i < 4; i++) sfxRuido(t + 0.01 + i * 0.012, 'bandpass', 2500 + i * 700, 3, 0.25 * forca, 0.05, 0, 0.4);
      break;
    case 'pump':           // "chk-chk": a telha da escopeta indo e voltando
      sfxClique(t, 1800, 0.5 * forca); sfxRuido(t + 0.02, 'bandpass', 900, 2, 0.3 * forca, 0.08, 0, 0.3);
      sfxClique(t + 0.17, 2300, 0.55 * forca); sfxRuido(t + 0.19, 'bandpass', 1300, 2, 0.3 * forca, 0.06, 0, 0.3);
      break;
    case 'radio-dano':     // tiro no rádio: estalo de madeira + chiado de estática
      sfxRuido(t, 'bandpass', 700, 2, 0.4 * forca, 0.06, 0, 0.4);
      sfxRuido(t, 'highpass', 3500, 0.6, 0.35 * forca, 0.18, 0, 0.2);
      sfxTom(t, 'square', 880 * v, 300, 0.08 * forca, 0.15, 0.2);
      break;
    case 'radio-morte': {  // o rádio quebra: estática alta que some, um "uóóóm" descendo, molas
      sfxRuido(t, 'highpass', 2500, 0.5, 0.6 * forca, 1.2, 600, 0.6);
      sfxTom(t, 'sawtooth', 660, 60, 0.18 * forca, 1.0, 0.5);
      sfxRuido(t, 'lowpass', 1200, 0.8, 0.6 * forca, 0.25, 0, 1);
      for (let i = 0; i < 5; i++) sfxMetal(t + 0.1 + Math.random() * 0.5, 600 + Math.random() * 900, 0.12 * forca, 0.25, 0.4);
      break;
    }
    case 'diamante':       // pegou um diamante: arpejo brilhante subindo + cintilar de cristal
      [1047, 1319, 1568, 2093, 2637].forEach((f, i) => sfxTom(t + i * 0.06, 'sine', f, f * 1.002, 0.28, 0.6, 1));
      for (let i = 0; i < 6; i++) sfxMetal(t + 0.3 + i * 0.05 + Math.random() * 0.04, 2200 + Math.random() * 1200, 0.07, 0.4, 0.8);
      break;
    case 'menu-abrir':     // pausa: "plim" descendo, como cortina de teatro fechando
      sfxTom(t, 'triangle', 880, 440, 0.25, 0.25, 0.6); sfxTom(t + 0.08, 'sine', 660, 330, 0.18, 0.3, 0.6);
      break;
    case 'menu-fechar':
      sfxTom(t, 'triangle', 440, 880, 0.22, 0.2, 0.5);
      break;
    case 'menu-passo':     // mudou de opção
      sfxClique(t, 2600, 0.25); sfxTom(t, 'sine', 1200, 1180, 0.08, 0.06, 0.2);
      break;
    case 'menu-ok':        // escolheu
      sfxTom(t, 'sine', 784, 790, 0.2, 0.15, 0.4); sfxTom(t + 0.07, 'sine', 1175, 1180, 0.2, 0.2, 0.4);
      break;
    case 'morcego-grito': {  // guincho de morcego gigante: dois serrotes agudos com vibrato + chiado
      for (const [f0, f1] of [[1700, 2600], [1300, 2100]]) {
        const o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), gn = ac.createGain(), bp = ac.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.25); o.frequency.exponentialRampToValueAtTime(f0 * 0.8, t + 0.7);
        lfo.frequency.value = 34; lg.gain.value = 120; lfo.connect(lg); lg.connect(o.frequency);
        bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 1.2;
        sfxEnv(gn, t, 0.22 * forca, 0.03, 0.7); o.connect(bp); bp.connect(gn); sfxSaida(gn, 1.2);
        o.start(t); lfo.start(t); o.stop(t + 0.8); lfo.stop(t + 0.8);
      }
      sfxRuido(t, 'highpass', 3000, 0.7, 0.25 * forca, 0.6, 0, 0.8);
      break;
    }
    case 'asa':            // bater de asa forte (a investida)
      sfxRuido(t, 'lowpass', 600, 0.8, 0.7 * forca, 0.3, 150, 0.6);
      break;
    case 'cuspe':          // cuspida de ácido: jato molhado + bolhinhas chiando
      sfxRuido(t, 'bandpass', 900, 1.2, 0.6 * forca, 0.22, 300, 0.6);
      for (let i = 0; i < 4; i++) sfxTom(t + 0.05 + i * 0.04, 'sine', 500 + Math.random() * 500, 1400, 0.08 * forca, 0.06, 0.3);
      sfxRuido(t + 0.1, 'highpass', 4000, 0.6, 0.15 * forca, 0.4, 0, 0.3);
      break;
    case 'pancada':        // corpo enorme batendo no chão
      sfxTom(t, 'sine', 90, 28, 1.5 * forca, 0.7, 1);
      sfxRuido(t, 'lowpass', 1200, 0.8, 1.0 * forca, 0.5, 100, 1.5);
      break;
    case 'pedra':          // pedra caindo do teto e rachando
      sfxRuido(t, 'bandpass', 500, 1.5, 0.7 * forca, 0.18, 200, 0.8);
      sfxTom(t, 'sine', 140, 50, 0.5 * forca, 0.2, 0.6); sfxClique(t + 0.03, 1800, 0.25 * forca);
      break;
    case 'chefe-furia':    // urro de fúria: serrote grave descendo com ronco
      { const o = ac.createOscillator(), gn = ac.createGain(), lp = ac.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(90, t + 1.4);
        lp.type = 'lowpass'; lp.frequency.value = 1400; sfxEnv(gn, t, 0.5 * forca, 0.08, 1.4); o.connect(lp); lp.connect(gn); sfxSaida(gn, 1.5); o.start(t); o.stop(t + 1.6); }
      sfxRuido(t, 'bandpass', 700, 0.6, 0.6 * forca, 1.3, 200, 1.5);
      break;
    case 'chefe-morte':    // guincho que despenca
      { const o = ac.createOscillator(), gn = ac.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(2200, t); o.frequency.exponentialRampToValueAtTime(120, t + 1.8);
        sfxEnv(gn, t, 0.3 * forca, 0.02, 1.8); o.connect(gn); sfxSaida(gn, 1.5); o.start(t); o.stop(t + 2); }
      sfxRuido(t, 'highpass', 2500, 0.6, 0.3 * forca, 1.5, 300, 1);
      break;
    case 'morcego-dano':   // tiro no couro do morcego
      sfxRuido(t, 'bandpass', 600, 2, 0.4 * forca, 0.07, 0, 0.3); sfxTom(t, 'square', 1400 * v, 900, 0.06 * forca, 0.08, 0.2);
      break;
    case 'bau': {          // baú abrindo: trinco, rangido curto e um brilho de tesouro
      sfxClique(t, 1500, 0.6); sfxMetal(t + 0.02, 640 * v, 0.18, 0.25);
      sfxRuido(t + 0.04, 'bandpass', 420, 3, 0.35, 0.3, 260, 0.5);
      [784, 988, 1175, 1568].forEach((f, i) => sfxTom(t + 0.18 + i * 0.07, 'triangle', f, f * 1.003, 0.16, 0.45, 1));
      break;
    }
    case 'trancado':       // tentou abrir trancado: chacoalhar de corrente
      for (let i = 0; i < 4; i++) sfxMetal(t + i * 0.045, (900 + Math.random() * 500) * v, 0.12, 0.12, 0.3);
      sfxClique(t, 1100, 0.4);
      break;
    case 'grade':          // grade de ferro subindo/descendo: arrasto metálico
      sfxRuido(t, 'bandpass', 900, 4, 0.4, 0.35, 500, 0.6); sfxMetal(t + 0.3, 330 * v, 0.35, 0.6, 0.8);
      break;
    case 'mimico': {       // mímico: rosnado grave + estalo de dentes
      const o = ac.createOscillator(), gn = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(95 * v, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.6);
      lfo.frequency.value = 28; lg.gain.value = 40; lfo.connect(lg); lg.connect(o.frequency);
      sfxEnv(gn, t, 0.4 * forca, 0.03, 0.6); o.connect(gn); sfxSaida(gn, 0.8); o.start(t); o.stop(t + 0.7); lfo.start(t); lfo.stop(t + 0.7);
      sfxRuido(t, 'bandpass', 1800, 3, 0.4 * forca, 0.05, 0, 0.3);
      break;
    }
    case 'mordida':        // CHOMP: madeira batendo com força
      sfxRuido(t, 'bandpass', 600 * v, 2, 0.8 * forca, 0.08, 0, 0.5); sfxTom(t, 'sine', 180, 60, 0.6 * forca, 0.15, 0.5);
      sfxClique(t + 0.01, 2200, 0.5 * forca);
      break;
    case 'mimico-dano':    // tiro na madeira do mímico
      sfxRuido(t, 'bandpass', 800 * v, 2.5, 0.45 * forca, 0.07, 0, 0.4); sfxTom(t, 'square', 140 * v, 90, 0.1 * forca, 0.1, 0.2);
      break;
    case 'mimico-morte':   // o baú se despedaça
      sfxRuido(t, 'lowpass', 2400, 0.8, 0.9 * forca, 0.5, 200, 1.2);
      for (let i = 0; i < 5; i++) sfxRuido(t + 0.05 + i * 0.07, 'bandpass', 500 + Math.random() * 900, 3, 0.35, 0.08, 0, 0.5);
      sfxTom(t, 'sawtooth', 220, 50, 0.25 * forca, 0.8, 1);
      break;
    case 'espinho':        // espinhos saltando do chão
      sfxMetal(t, 900 * v, 0.3 * forca, 0.25, 0.5); sfxRuido(t, 'highpass', 2500, 1, 0.35 * forca, 0.08, 0, 0.3);
      break;
    case 'espinho-aviso':  // tremidinha antes de saltar
      for (let i = 0; i < 3; i++) sfxClique(t + i * 0.06, 2000, 0.12 * forca);
      break;
    case 'serra':          // lâmina pegou o jogador
      sfxRuido(t, 'bandpass', 3000, 3, 0.5 * forca, 0.25, 1800, 0.4); sfxTom(t, 'sawtooth', 380, 300, 0.12 * forca, 0.25, 0.3);
      break;
    case 'clang':          // bala batendo no casco de ferro da bomba
      sfxMetal(t, 520 * v, 0.45 * forca, 0.35, 0.6); sfxClique(t, 2400, 0.35 * forca);
      break;
    case 'capsula': {      // cápsula vazia de latão quicando no chão (quanto mais forte, mais alto)
      if (ac.currentTime - SFX.ultimaCapsula < 0.018) return;            // várias juntas não viram um chiado
      SFX.ultimaCapsula = ac.currentTime;
      const k = Math.max(0.15, Math.min(1, forca / 260));
      sfxMetal(t, 3600 + Math.random() * 1800, 0.3 * k, 0.16, 0.5);
      break;
    }
  }
}

// ---------- música ambiente ----------
// "The Grinner's Grin", baixinha e em loop. O navegador só deixa tocar depois do primeiro clique/tecla.
// Tecla M liga/desliga.
const MUSICA = new Audio('../sons/musica/the-grinners-grin.mp3');
MUSICA.loop = true; MUSICA.preload = 'auto'; MUSICA.volume = 0.18;
let musicaLigada = true;
function tocarMusica() { if (musicaLigada && MUSICA.paused) MUSICA.play().catch(() => {}); }
['pointerdown', 'mousedown', 'keydown'].forEach(ev => addEventListener(ev, tocarMusica, { passive: true }));
addEventListener('keydown', e => {
  if (e.code !== 'KeyM' || e.repeat) return;
  musicaLigada = !musicaLigada;
  if (musicaLigada) MUSICA.play().catch(() => {}); else MUSICA.pause();
});
