// Dois tons alternados por até 60 s; a extensão fecha este documento ao encerrar o alerta
const DURACAO = 60;
const ctx = new AudioContext(), t0 = ctx.currentTime + 0.05;
const osc = ctx.createOscillator(), vol = ctx.createGain();
osc.type = 'square';
vol.gain.setValueAtTime(0, t0);
for(let i = 0; i < DURACAO; i++){
  osc.frequency.setValueAtTime(960, t0 + i);
  osc.frequency.setValueAtTime(720, t0 + i + 0.4);
  vol.gain.setValueAtTime(0.5, t0 + i);
  vol.gain.setValueAtTime(0, t0 + i + 0.8);
}
osc.connect(vol).connect(ctx.destination);
osc.start(t0);
osc.stop(t0 + DURACAO);
