importScripts('horarios.js');

const SITE = 'https://banco-de-horas-rose.vercel.app/';
const NOTIFICACAO = 'alerta';
const TESTE = ['Teste de alerta', 'É assim que você será avisado na hora de sair.'];

// Uma operação por vez: alarme e mensagem do site podem chegar juntos
let fila = Promise.resolve();
const emOrdem = fn => (fila = fila.then(fn).catch(e => console.error('[Alerta]', e)));

async function receber({ saida, motivo }){
  if(saida && lerSaida(saida) === null) return;
  await chrome.storage.local.set({ saida: saida || '', motivo: motivo || '' });
  await conferir();
}

// Dá o aviso da última etapa já alcançada, uma vez por horário, e agenda a próxima
async function conferir(){
  await chrome.alarms.clear('aviso');
  const { saida, avisado } = await chrome.storage.local.get(['saida', 'avisado']);
  const alvo = lerSaida(saida), agora = Date.now();
  const ativo = alvo !== null && agora <= alvo + VALIDADE * MINUTO;
  await chrome.action.setBadgeBackgroundColor({ color: '#0d5560' });
  await chrome.action.setBadgeText({ text: ativo ? 'ON' : '' });
  if(!ativo) return;

  const quando = e => alvo + e.em * MINUTO;
  const proxima = ETAPAS.find(e => quando(e) > agora);
  if(proxima) await chrome.alarms.create('aviso', { when: quando(proxima) });

  const atual = ETAPAS.filter(e => quando(e) <= agora).length - 1;
  const chave = saida + '|';
  if(ETAPAS.findIndex(e => avisado === chave + e.nome) >= atual) return;
  const etapa = ETAPAS[atual];
  await chrome.storage.local.set({ avisado: chave + etapa.nome });
  const falta = Math.max(1, Math.ceil((alvo - agora) / MINUTO));
  const [titulo, texto] = etapa.aviso(alvo, falta, alvo + LIMITE_BANCO * MINUTO);
  await disparar(titulo, texto, etapa.sirene);
}

async function disparar(titulo, texto, comSirene){
  if(comSirene) await encerrar();
  // Cada aviso é independente: se um falhar, os outros ainda aparecem
  const tentar = async fn => { try{ await fn(); }catch(e){ console.error('[Alerta]', e); } };
  await tentar(() => chrome.notifications.create(NOTIFICACAO, {
    type: 'basic', iconUrl: 'icones/128.png', title: titulo, message: texto,
    priority: 2, requireInteraction: true, silent: comSirene
  }));
  if(!comSirene) return;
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
  const [aba] = await abasDoSite();
  if(!aba){ await chrome.tabs.create({ url: SITE }); return; }
  await chrome.tabs.update(aba.id, { active: true });
  await chrome.windows.update(aba.windowId, { focused: true });
}

const abasDoSite = () => chrome.tabs.query({ url: SITE + '*' });

async function entendi(){
  await encerrar();
  for(const aba of await abasDoSite()) await chrome.tabs.sendMessage(aba.id, { acao: 'fechar' }).catch(() => {});
}

// Site já aberto na instalação: conecta sem precisar recarregar a página
async function conectarAbas(){
  for(const aba of await abasDoSite())
    await chrome.scripting.executeScript({ target: { tabId: aba.id }, files: ['ponte.js'] }).catch(() => {});
}

const ACOES = {
  horario: receber,
  encerrar,
  entendi: async () => { await entendi(); await abrirSite(); },
  site: abrirSite,
  testar: () => disparar(...TESTE, true),
  testarDepois: () => chrome.alarms.create('teste', { when: Date.now() + MINUTO })
};
chrome.runtime.onMessage.addListener(m => { if(Object.hasOwn(ACOES, m.acao)) emOrdem(() => ACOES[m.acao](m)); });
chrome.alarms.onAlarm.addListener(a => emOrdem(a.name === 'teste' ? ACOES.testar : conferir));
chrome.runtime.onStartup.addListener(() => emOrdem(conferir));
chrome.runtime.onInstalled.addListener(() => emOrdem(async () => { await conferir(); await conectarAbas(); }));
chrome.notifications.onClicked.addListener(() => emOrdem(ACOES.entendi));
chrome.windows.onRemoved.addListener(id => emOrdem(async () => {
  if((await chrome.storage.session.get('janela')).janela === id) await entendi();
}));
