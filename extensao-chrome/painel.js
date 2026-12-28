const $ = id => document.getElementById(id);
const MOTIVOS = {
  semEntrada: 'Informe a entrada de hoje no site para ativar o alerta.',
  registrada: 'A saída de hoje já foi registrada. Não há mais alertas.',
  livre: 'Hoje não há jornada, então não há alertas.'
};
chrome.storage.local.get(['saida', 'motivo']).then(({ saida, motivo }) => {
  const alvo = lerSaida(saida), agora = Date.now();
  if(alvo === null || agora > alvo + VALIDADE * MINUTO){
    $('detalhe').textContent = alvo === null && MOTIVOS[motivo] || 'Abra o site e informe a entrada de hoje para ativar o alerta.';
    return;
  }
  $('saida').textContent = hhmm(alvo);
  $('detalhe').textContent = 'Próximos alertas:';
  $('avisos').hidden = false;
  $('avisos').append(...ETAPAS.map(e => {
    const li = document.createElement('li'), b = document.createElement('b'), quando = alvo + e.em * MINUTO;
    b.textContent = hhmm(quando);
    li.classList.toggle('passou', quando <= agora);
    li.append(b, e.resumo);
    return li;
  }));
});
const pedir = acao => chrome.runtime.sendMessage({ acao }).catch(() => {});
$('site').addEventListener('click', () => pedir('site'));
$('testar').addEventListener('click', () => pedir('testar'));
$('testarDepois').addEventListener('click', () => {
  pedir('testarDepois');
  $('recado').textContent = 'O alerta toca em 1 minuto. Pode fechar o site e abrir outro programa.';
});
