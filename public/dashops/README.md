# DashOPS

Demonstração estática de um escritório de agentes com recepção de demandas, reuniões, status e pedidos de aprovação simulados.

[Abrir DashOPS](https://marcelofp.github.io/DashDB/dashops/?scenario=approval)

Para usar o DashOPS sozinho, copie o diretório `public/dashops/` inteiro para um servidor de arquivos estáticos. Abra o `index.html` pelo endereço HTTP ou HTTPS desse servidor. As dependências da interface usam caminhos relativos. O parâmetro `scenario=approval` seleciona Eva e abre seu pedido de aprovação. O botão **Reiniciar** repõe o cenário original.

O ponto de entrada público ativa exclusivamente a demonstração. Para integrar uma fonte real em outro ambiente, implemente a autenticação e a autorização do lado do servidor. Mantenha a configuração e os segredos fora dos arquivos publicados.
