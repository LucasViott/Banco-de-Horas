// Leva o comando do site até a extensão
window.addEventListener('message', e => {
  if(e.source !== window || e.origin !== location.origin) return;
  const comando = e.data && e.data.bancoDeHorasAlerta;
  if(typeof comando !== 'string') return;
  // Falha só se a extensão foi atualizada com o site aberto; recarregar a página resolve
  try{ chrome.runtime.sendMessage({ comando }).catch(() => {}); }catch(erro){}
});
