const dados = new URLSearchParams(location.search);
document.title = dados.get('titulo');
document.getElementById('titulo').textContent = dados.get('titulo');
document.getElementById('texto').textContent = dados.get('texto');
document.getElementById('entendi').addEventListener('click', () => chrome.runtime.sendMessage({ acao: 'entendi' }));
document.addEventListener('keydown', e => { if(e.key === 'Escape') window.close(); });
