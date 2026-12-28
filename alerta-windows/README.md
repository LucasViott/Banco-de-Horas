# Alerta do Banco de Horas para Windows

Um site não pode mexer no volume da máquina nem passar à frente de outras janelas. Este programa faz isso na hora de sair e 5 minutos antes do limite de 2 horas de banco.

- **O que faz:** tira o som do mudo, sobe o volume para 70% (se estiver abaixo), toca a sirene por até 60 s, mostra um aviso sobre todas as janelas e abre o site. Ao fechar o aviso, o volume volta ao que era.
- **Instalação:** abrir `BancoDeHorasAlerta.exe` uma vez, com o usuário do agente. Não pede administrador. Passa a iniciar com o Windows, com um ícone perto do relógio.
- **Remoção:** botão direito no ícone → Desinstalar.
- **Requisito:** Windows 10 ou 11 (.NET Framework 4.5+, já incluído).

## Para o TI

- O executável não tem assinatura digital, então o SmartScreen e o antivírus podem alertar ou bloquear.
- Chrome e Edge: `AutoLaunchProtocolsFromOrigins` (protocolo `bancodehoras`) dispensa a confirmação de abertura, e `NotificationsAllowedForUrls` libera as notificações.
- Grava apenas em `%LOCALAPPDATA%\BancoDeHoras`, `HKCU\Software\Classes\bancodehoras` e na chave `Run` do usuário.

## Compilar

```bash
mcs -sdk:4.5 -target:winexe -out:BancoDeHorasAlerta.exe -r:System.Windows.Forms -r:System.Drawing BancoDeHorasAlerta.cs
```
