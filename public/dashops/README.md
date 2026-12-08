# DashOPS

Demonstração estática de um escritório de agentes. O painel reúne o estado da equipe, as atividades por projeto e as salas de Comando, Projetos, Integrações, Qualidade e Inovação.

[Abrir a demonstração](https://marcelofp.github.io/DashDB/dashops/?scenario=approval)

![DashOPS em demonstração, com os 16 agentes no escritório e o pedido de aprovação da Eva no canto inferior direito](docs/captura-demonstracao.png)

## Handoff para reutilizar só o DashOPS

1. Copie a pasta `public/dashops/` inteira, incluindo `assets/`, e sirva o conteúdo por HTTP ou HTTPS. O `index.html` usa módulos ES e caminhos relativos. A demonstração funciona em uma subpasta do site sem instalar o DashDB.
2. Abra `index.html?scenario=approval` para ver Eva aguardando aprovação. Use **Ver detalhes** para inspecionar a pendência ou **Aprovar** para liberá-la na simulação. **Reiniciar** repõe a situação inicial.
3. Selecione um agente disponível e clique em **Receber demanda** para vê-lo caminhar até Rugal, receber a tarefa na sala de comando e voltar à poltrona.
4. Abra uma sala de reunião, escolha os participantes e use **Iniciar reunião**. Os agentes vão até a sala e retornam às poltronas quando a reunião termina. **Rotina automática** alterna recebimentos e reuniões na demonstração.

### Onde ajustar

| Área | Arquivos |
| --- | --- |
| Entrada da demonstração | `index.html`, `entry.js` |
| Agentes, cenário e poses | `config.js`, `lounge-map.js`, `office-lounge.js`, `assets/` |
| Recebimento de demandas | `lounge-flow.js` |
| Reuniões e percursos | `office-meetings.js`, `office-meeting-map.js` |
| Barra lateral e popup de aprovação | `sidebar.css`, `style.css`, `app.js` |

A entrada pública fixa o modo demonstração. As tarefas, as reuniões e as aprovações são simuladas e não fazem chamadas ao OpenBot. Uma integração real em outro ambiente deve manter a autorização e a configuração privada no servidor.
