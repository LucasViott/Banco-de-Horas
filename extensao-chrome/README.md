# Alerta do Banco de Horas para Chrome

Alternativa ao programa de `alerta-windows/` para máquinas em que não é possível instalar arquivos. Dá os mesmos avisos do site, mesmo com ele fechado: 10 minutos antes da saída, na hora de sair, 5 minutos depois (só notificação), 5 minutos antes do limite de 2 horas de banco e no limite.

- **O que faz:** abre uma janela de alerta maximizada, toca a sirene por até 60 s e mostra uma notificação que fica na tela.
- **O que não faz:** uma extensão não tem acesso ao volume do Windows, então não tira do mudo nem aumenta o som. Também não garante passar à frente de outros programas: o Windows pode só piscar o ícone do Chrome.
- **Requisito:** Chrome 116 ou mais novo, em execução. A permissão `background` permite que ele siga ativo com as janelas fechadas e inicie com o Windows.
- **Dados:** guarda só o horário de saída, na própria máquina. Não envia nada pela internet.

O horário é lido do quadro "Sua saída hoje" do site (`#saidaHoje`), assim que é digitado. O cálculo é todo do site. Mudar esse quadro no `index.html` exige conferir `ponte.js`.

O site oferece `alerta-chrome.zip`, com esta pasta. Refazer o zip a cada mudança:

```bash
rm -f alerta-chrome.zip && zip -qrX alerta-chrome.zip extensao-chrome -x '*README.md'
```

## Instalar

1. Abrir `chrome://extensions` e ligar o **Modo do desenvolvedor**.
2. Clicar em **Carregar sem compactação** e escolher esta pasta.

Para atualizar, substituir os arquivos na mesma pasta e clicar em recarregar no cartão da extensão.

## Para o TI

Se extensões forem bloqueadas por política, é preciso liberar o ID em `ExtensionInstallAllowlist` ou instalar por `ExtensionInstallForcelist`. O ID definitivo sai na publicação na Chrome Web Store.
