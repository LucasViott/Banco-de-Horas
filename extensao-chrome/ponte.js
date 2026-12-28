// Lê no site o horário de "Sua saída hoje", que muda assim que a pessoa digita, e o
// entrega à extensão. O cálculo é todo do site.
(() => {
  const $ = id => document.getElementById(id);
  const caixa = $('saidaHoje'), aviso = $('alertaSaida');
  if(!caixa) return;

  const enviar = m => { try{ chrome.runtime.sendMessage(m).catch(() => {}); }catch(e){} }; // extensão recarregada com o site aberto
  const dois = n => String(n).padStart(2, '0');

  // "neutro" é o estado do site sem alerta a dar: sem entrada, saída registrada, folga ou fim de semana
  function ler(){
    const valor = $('saidaHojeValor').textContent.trim();
    const m = /^(\d{2}):(\d{2})$/.exec(valor), h = new Date();
    if(!caixa.classList.contains('neutro') && m){
      // Hora que já passou sem o site marcar "passou" é saída depois da meia-noite
      if(+m[1] * 60 + +m[2] < h.getHours() * 60 + h.getMinutes() && !caixa.classList.contains('passou')) h.setDate(h.getDate() + 1);
      return { saida: h.getFullYear() + '-' + dois(h.getMonth() + 1) + '-' + dois(h.getDate()) + '/' + m[1] + '-' + m[2] };
    }
    const rotulo = $('saidaHojeRotulo').textContent;
    return { saida: '', motivo: /registrada/.test(rotulo) ? 'registrada' : /^(Folga|Atestado|Livre)$/.test(valor) ? 'livre' : 'semEntrada' };
  }
  let ultimo = '', espera = null;
  function sincronizar(){
    clearTimeout(espera); espera = null;
    const agora = ler(), texto = JSON.stringify(agora);
    if(texto === ultimo) return;
    ultimo = texto;
    enviar({ acao: 'horario', ...agora });
  }
  // Espera a pessoa terminar de digitar
  new MutationObserver(() => { clearTimeout(espera); espera = setTimeout(sincronizar, 1500); })
    .observe(caixa, { attributes: true, childList: true, characterData: true, subtree: true });
  window.addEventListener('pagehide', () => { if(espera) sincronizar(); });
  sincronizar();

  // Fechar um dos avisos fecha o outro
  if(aviso){
    let aberto = !aviso.classList.contains('oculto');
    new MutationObserver(() => {
      const agora = !aviso.classList.contains('oculto');
      if(aberto && !agora) enviar({ acao: 'encerrar' });
      aberto = agora;
    }).observe(aviso, { attributes: true, attributeFilter: ['class'] });
    chrome.runtime.onMessage.addListener(m => {
      if(m.acao === 'fechar' && !aviso.classList.contains('oculto')) $('btnSaidaOk').click();
    });
  }

  // O site mostra que a extensão está ativa
  document.documentElement.dataset.alertaChrome = chrome.runtime.getManifest().version;
  document.dispatchEvent(new Event('alerta-chrome'));
})();
