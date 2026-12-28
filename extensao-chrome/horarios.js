// Mesmos avisos do site, em minutos a partir da saída. Usado pela extensão e pelo painel.
const MINUTO = 60000, LIMITE_BANCO = 120, VALIDADE = 240;
const hhmm = ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const registrar = '\nBata o ponto e registre a saída.';
const ETAPAS = [
  { nome: 'antes', em: -10, sirene: true, resumo: '10 minutos antes da saída',
    aviso: (alvo, falta) => ['Sua saída é às ' + hhmm(alvo), 'Faltam ' + falta + ' min para o fim da sua jornada.'] },
  { nome: 'hora', em: 0, sirene: true, resumo: 'Hora de sair',
    aviso: alvo => ['Hora de sair!', 'Sua jornada terminou às ' + hhmm(alvo) + '.' + registrar] },
  { nome: 'banco', em: 5, sirene: false, resumo: 'Lembrete do banco, só notificação',
    aviso: (alvo, falta, limite) => ['Você está fazendo banco de horas', 'O máximo é 2 horas por dia. Hoje você pode ficar até ' + hhmm(limite) + '.'] },
  { nome: 'quaseLimite', em: LIMITE_BANCO - 5, sirene: true, resumo: '5 minutos antes do limite',
    aviso: (alvo, falta, limite) => ['Limite de banco chegando', 'O máximo é 2 horas de banco por dia.\nSaia até ' + hhmm(limite) + '.'] },
  { nome: 'limite', em: LIMITE_BANCO, sirene: true, resumo: 'Limite de 2 horas de banco',
    aviso: (alvo, falta, limite) => ['Limite de banco atingido', 'Você chegou a 2 horas de banco às ' + hhmm(limite) + '.' + registrar] }
];

// "AAAA-MM-DD/HH-MM" no horário da máquina, ou null
function lerSaida(texto){
  const m = /^(\d{4})-(\d{2})-(\d{2})\/(\d{2})-(\d{2})$/.exec(texto || '');
  if(!m) return null;
  const [ano, mes, dia, hora, min] = m.slice(1).map(Number);
  const d = new Date(ano, mes - 1, dia, hora, min);
  return d.getMonth() === mes - 1 && d.getDate() === dia && d.getHours() === hora && d.getMinutes() === min ? d.getTime() : null;
}
