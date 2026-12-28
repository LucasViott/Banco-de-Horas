const $ = id => document.getElementById(id);
chrome.storage.local.get('saida').then(({ saida }) => {
  const h = new Date(), dois = n => String(n).padStart(2, '0');
  const hoje = h.getFullYear() + '-' + dois(h.getMonth() + 1) + '-' + dois(h.getDate());
  const [dia, hora] = (saida || '').split('/');
  if(dia !== hoje){ $('detalhe').textContent = 'Registre a entrada de hoje no site para ativar o alerta.'; return; }
  const [hh, mm] = hora.split('-');
  $('saida').textContent = hh + ':' + mm;
  $('detalhe').textContent = 'O alerta toca nesse horário e 5 minutos antes do limite de 2 horas de banco.';
});
$('site').addEventListener('click', () => { chrome.runtime.sendMessage({ acao: 'site' }).catch(() => {}); });
$('testar').addEventListener('click', () => { chrome.runtime.sendMessage({ comando: 'testar' }).catch(() => {}); });
