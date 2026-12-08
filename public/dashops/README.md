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

## Prompt para copiar apenas o DashOPS

Copie o texto abaixo para seu assistente de código.

```text
Use o README do DashOPS como referência para o handoff e para a captura do painel:
https://github.com/marcelofp/DashDB/blob/main/public/dashops/README.md

Copie somente o módulo public/dashops/:
https://github.com/marcelofp/DashDB/tree/main/public/dashops

Sirva o módulo como uma aplicação web estática independente. Preserve os caminhos relativos e inclua os scripts, estilos, imagens, fontes e respectivas licenças.

Mantenha a barra lateral azul, os estados dos agentes e o escritório com as salas e os telões. Demonstre três fluxos: receber uma demanda com Rugal e voltar à poltrona, ir a uma reunião e retornar, e aprovar uma pendência da Eva pelo popup no canto inferior direito com pulso de neon amarelo.

Use apenas dados simulados. Deixe fora da cópia os outros painéis, coletores, serviços e configurações do DashDB. Antes de entregar, confira a ausência de credenciais, tokens, IPs e dados internos.

Teste a demo em uma subpasta do servidor. Abra index.html?scenario=approval, confira o popup e verifique se Aprovar e Reiniciar funcionam. Depois, teste Receber demanda e Iniciar reunião e confirme que os robôs caminham em pé, viram na direção do percurso e voltam às poltronas. Compare o resultado com a captura do README e informe o endereço da demo.
```
