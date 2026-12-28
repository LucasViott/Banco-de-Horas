# Alerta do Banco de Horas para Chrome

Alternativa ao programa de `alerta-windows/` para máquinas em que não é possível instalar arquivos. Avisa na hora de sair e 5 minutos antes do limite de 2 horas de banco, mesmo com o site fechado.

- **O que faz:** abre uma janela de alerta maximizada, toca a sirene por até 60 s e mostra uma notificação que fica na tela.
- **O que não faz:** uma extensão não tem acesso ao volume do Windows, então não tira do mudo nem aumenta o som. Também não garante passar à frente de outros programas: o Windows pode só piscar o ícone do Chrome.
- **Requisito:** Chrome 116 ou mais novo, em execução. A permissão `background` permite que ele siga ativo com as janelas fechadas e inicie com o Windows.
- **Dados:** guarda só o horário de saída, na própria máquina. Não envia nada pela internet.

O horário vem do site, pelo mesmo comando `bancodehoras:` usado pelo programa do Windows. Com a extensão ativa, esse comando não chega ao programa.

## Instalar para teste

1. Abrir `chrome://extensions` e ligar o **Modo do desenvolvedor**.
2. Clicar em **Carregar sem compactação** e escolher esta pasta.
3. Recarregar o site do Banco de Horas.

## Para o TI

Se extensões forem bloqueadas por política, é preciso liberar o ID em `ExtensionInstallAllowlist` ou instalar por `ExtensionInstallForcelist`. O ID definitivo sai na publicação na Chrome Web Store.
