// Roda dentro do site. O site já calcula a saída e a envia ao programa do Windows
// por links "bancodehoras:"; aqui esses links passam a ser entregues à extensão.
(() => {
  const PROTOCOLO = 'bancodehoras:';
  let soSincronizar = false;

  const enviar = comando => window.postMessage({ bancoDeHorasAlerta: comando }, location.origin);
  const cliqueOriginal = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function(){
    const href = this.getAttribute('href') || '';
    if(!href.startsWith(PROTOCOLO)) return cliqueOriginal.call(this);
    let comando = href.slice(PROTOCOLO.length);
    if(soSincronizar) comando = comando.startsWith('testar/') ? comando.replace('testar/', 'sair/') : 'cancelar';
    enviar(comando);
  };

  // Faz o site enviar o horário a cada gravação
  try{ localStorage.setItem('bancoHoras.programa.v1', '1'); }catch(e){}

  // O dia pode ter sido salvo antes de a extensão existir: pede o horário ao abrir
  window.addEventListener('load', () => {
    const botao = document.getElementById('btnTestarPrograma');
    if(!botao) return;
    soSincronizar = true;
    try{ botao.click(); } finally { soSincronizar = false; }
  });
})();
