# Palivo Tattoo Controle V13.1.0

Aplicação estática conectada ao Supabase. Atualização sobre a V13.0.x, preservando os recursos existentes.

## Instalação

Execute ATUALIZAR-SUPABASE-V13.1.0.sql inteiro no SQL Editor do projeto Palivo controle, que já deve ter o SQL V13.0.0. Depois substitua os arquivos do repositório controle-palivo-tattoo pelos deste ZIP. Preserve assets dentro da pasta. O topo deve exibir V13.1.0.
Enviar um arquivo SQL ao GitHub não o executa no Supabase. Esta entrega não foi publicada nem aplicada no banco real.

## Alterações

- Confirmação de agendamento com PIX CNPJ 45.645.035/0001-16 no final. Com sinal pago, informa somente saudação, data, horário, cidade, valor combinado, sinal recebido e saldo. Sem sinal pago, mantém condições resumidas de reserva e remarcação. A mensagem não inclui mapa; o lembrete continua com a localização da cidade da sessão.
- Mensagem reduzida e com menos quebras. O WhatsApp controla o corte Ler mais; não há garantia de que nunca apareça em todo aparelho ou versão.
- Sinal pago muda Agendado para Confirmado ao salvar, inclusive pelo checkbox do card. Concluído, Cancelado e Não compareceu mantêm seus status. Desmarcar sinal não desfaz uma confirmação.
- Pagar depois como forma de pagamento com uma data de vencimento e valor integral da venda. O faturamento bruto é reconhecido normalmente; o recebido líquido só considera a baixa manual e a data real do recebimento.
- PIX parcelado e Pagar depois reunidos no ícone Recebimentos, com filtro de tipo e de abertas/pagas/mês. O indicador considera pendências vencendo hoje e atrasadas. O aviso é exibido dentro do Controle ao abrir/atualizar; não há push ou WhatsApp automático. Pendências futuras do mês também podem ser consultadas no diálogo.
- Receber abre a confirmação de data. Pode reabrir se marcou por engano. Baixa repetida não soma outra venda ou outro recebimento. Alteração de forma/plano com valor já recebido exige reabrir antes.
- Clientes: próximo agendamento clicável no card, inclusive após buscar pelo nome. No histórico, o agendamento abre a edição diretamente. Sessões com venda vinculada oferecem Editar agendamento sem duplicar o histórico.

## Dados existentes

O SQL não recalcula saldos, não cria compras ou consumos e não altera vendas, cadastros, agendamentos ou recebimentos existentes. Confere os registros antes/depois e cancela a transação se detectar mudança durante a migração. A regra do sinal vale para os próximos salvamentos.
As regras financeiras e de estoque anteriores continuam: material é registrado pela venda, recebimentos não movimentam materiais, e cartão mantém as taxas informadas. Vendas antigas de cartão sem taxas não recebem valores presumidos.
O pós-venda, o convite de retorno, o histórico unificado, os filtros e a privacidade financeira são mantidos.

## Validação

115 verificações em PostgreSQL isolado (PGlite), cobrindo preservação integral de registros, reaplicação do SQL, permissões, confirmação pelo sinal, recebimentos, taxas, parcelas, edição, erros transacionais e estoque.
138 verificações de formulários e lógica em DOM simulado, incluindo mensagens, links WhatsApp, acesso pelo cliente, pagamento futuro, filtros, vencimento, faturamento bruto e recebido líquido. Os 10 scripts JavaScript passaram na checagem sintática.
Nenhum acesso ao banco de produção, envio de WhatsApp ou publicação foi realizado. Não houve inspeção visual em navegador nesta validação.
