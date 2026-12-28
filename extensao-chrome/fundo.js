const SITE = 'https://banco-de-horas-rose.vercel.app/';
const MINUTO = 60000;
const LIMITE_BANCO = 120 * MINUTO, AVISO_LIMITE = 5 * MINUTO, VALIDADE = 240 * MINUTO;
const NOTIFICACAO = 'alerta';

// Uma operação por vez: alarme e mensagem do site podem chegar juntos
let fila = Promise.resolve();
const emOrdem = fn => (fila = fila.then(fn).catch(e => console.error('[Alerta]', e)));

const hhmm = ms => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false });

// "AAAA-MM-DD/HH-MM" no horário da máquina, ou null
function lerSaida(texto){
  const m = /^(\d{4})-(\d{2})-(\d{2})\/(\d{2})-(\d{2})$/.exec(texto || '');
  if(!m) return null;
  const [ano, mes, dia, hora, min] = m.slice(1).map(Number);
  const d = new Date(ano, mes - 1, dia, hora, min);
  return d.getMonth() === mes - 1 && d.getDate() === dia && d.getHours() === hora && d.getMinutes() === min ? d.getTime() : null;
}

async function receber(comando){
  const [acao, ...resto] = comando.split('/');
  const saida = resto.join('/');
  if((acao === 'sair' || acao === 'testar') && lerSaida(saida) !== null) await chrome.storage.local.set({ saida });
  else if(acao === 'cancelar') await chrome.storage.local.remove('saida');
  if(acao === 'testar') await disparar('Teste de alerta', 'É assim que você será avisado na hora de sair.');
  await conferir();
}

// Dois avisos por dia: na hora de sair e perto do limite de banco. Vale o último já alcançado.
async function conferir(){
  await chrome.alarms.clearAll();
  const { saida, disparado } = await chrome.storage.local.get(['saida', 'disparado']);
  const alvo = lerSaida(saida);
  if(alvo === null) return;
  const agora = Date.now(), limite = alvo + LIMITE_BANCO, quaseLimite = limite - AVISO_LIMITE;
  if(agora > alvo + VALIDADE) return;
  if(agora < alvo){ await chrome.alarms.create('aviso', { when: alvo }); return; }
  if(agora < quaseLimite) await chrome.alarms.create('aviso', { when: quaseLimite });

  const aviso = saida + (agora >= quaseLimite ? ' limite' : ' saida');
  if(disparado === aviso) return;
  await chrome.storage.local.set({ disparado: aviso });
  if(agora < quaseLimite) await disparar('Hora de sair!', 'Sua jornada terminou às ' + hhmm(alvo) + '.\nBata o ponto e registre a saída.');
  else if(agora < limite) await disparar('Limite de banco!', 'O máximo é 2 horas de banco por dia.\nSaia até ' + hhmm(limite) + ' e registre a saída.');
  else await disparar('Limite de banco!', 'Você atingiu o máximo de 2 horas de banco às ' + hhmm(limite) + '.\nBata o ponto e registre a saída.');
}

async function disparar(titulo, texto){
  await encerrar();
  // Cada aviso é independente: se um falhar, os outros ainda aparecem
  const tentar = async fn => { try{ await fn(); }catch(e){ console.error('[Alerta]', e); } };
  await tentar(() => chrome.notifications.create(NOTIFICACAO, {
    type: 'basic', iconUrl: 'icones/128.png', title: titulo, message: texto,
    priority: 2, requireInteraction: true, silent: true
  }));
  await tentar(async () => {
    const janela = await chrome.windows.create({
      url: 'alerta.html?' + new URLSearchParams({ titulo, texto }), type: 'popup', state: 'maximized'
    });
    await chrome.storage.session.set({ janela: janela.id });
    await chrome.windows.update(janela.id, { focused: true });
    await chrome.windows.update(janela.id, { drawAttention: true });
  });
  await tentar(() => chrome.offscreen.createDocument({
    url: 'sirene.html', reasons: ['AUDIO_PLAYBACK'], justification: 'Tocar a sirene do alerta'
  }));
}

async function encerrar(){
  const { janela } = await chrome.storage.session.get('janela');
  await chrome.storage.session.remove('janela');
  if(await chrome.offscreen.hasDocument()) await chrome.offscreen.closeDocument();
  await chrome.notifications.clear(NOTIFICACAO);
  if(janela !== undefined) await chrome.windows.remove(janela).catch(() => {});
}

async function abrirSite(){
  const [aba] = await chrome.tabs.query({ url: SITE + '*' });
  if(!aba){ await chrome.tabs.create({ url: SITE }); return; }
  await chrome.tabs.update(aba.id, { active: true });
  await chrome.windows.update(aba.windowId, { focused: true });
}

chrome.runtime.onMessage.addListener(m => {
  if(typeof m.comando === 'string') emOrdem(() => receber(m.comando));
  else if(m.acao === 'entendi') emOrdem(async () => { await encerrar(); await abrirSite(); });
  else if(m.acao === 'site') emOrdem(abrirSite);
});
chrome.alarms.onAlarm.addListener(() => emOrdem(conferir));
chrome.runtime.onStartup.addListener(() => emOrdem(conferir));
chrome.runtime.onInstalled.addListener(() => emOrdem(conferir));
chrome.notifications.onClicked.addListener(() => emOrdem(async () => { await encerrar(); await abrirSite(); }));
chrome.windows.onRemoved.addListener(id => emOrdem(async () => {
  if((await chrome.storage.session.get('janela')).janela === id) await encerrar();
}));
