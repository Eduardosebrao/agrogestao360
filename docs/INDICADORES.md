# Fórmulas dos indicadores

Todos os indicadores são calculados no banco (views/RPCs com `security_invoker`, ou seja, respeitando o RLS do usuário) a partir dos registros reais. Nenhum valor é fixo no front-end. Pesagens/tratos com `deleted_at` são ignorados.

## Rebanho (US-004, US-021)
| Indicador | Fórmula |
|---|---|
| Total de animais | `count(animals)` com `status = 'ativo'`, não excluídos, nas fazendas ativas do filtro (fazenda, lote, categoria) |
| Total de fazendas | `count(farms)` ativas visíveis ao usuário |
| Área total / plantada | `sum(total_area_ha)` / `sum(planted_area_ha)` |
| Peso médio | média de `animals.last_weight_kg` (último peso registrado de cada animal ativo com pesagem) |
| GMD médio (kg/dia) | para cada animal com ≥ 2 pesagens no período: `(peso da última − peso da primeira) ÷ (dias entre elas)`; depois média simples entre os animais. Exibe também a amostra (nº de animais) |
| Mortalidade (%) | `mortes no período ÷ (animais ativos hoje + saídas de qualquer tipo no período) × 100`, com os filtros de fazenda, lote (lote do animal na saída) e categoria. Mortes = `animal_exits` do tipo `morte`, não estornadas. O card mostra também o nº de mortes e a base |
| Agenda sanitária | previsões de `next_dose_date` (vacinas) e `next_application_date` (vermífugos) entre hoje − 30 e hoje + 30 dias, sem nova aplicação do mesmo produto no animal depois do registro que gerou a previsão; somente animais ativos; agrupado por data, produto, fazenda e lote |
| Evolução de peso | média mensal de `weight_kg` das pesagens do período |
| Próximas doses (dashboard) | vacinações com próxima dose nos próximos 30 dias. Nas telas de sanidade o destaque usa o parâmetro `alerta_dias_proxima_dose` (padrão 15) |

Período padrão do dashboard: últimos 12 meses.

## Pesagens (US-013)
| Indicador | Fórmula |
|---|---|
| Ganho entre pesagens | `peso atual − peso anterior` do mesmo animal |
| GMD entre pesagens | `ganho ÷ dias entre as datas` |
| GMD do animal (total) | `(última − primeira) ÷ dias` (view `v_animal_performance`) |
| Médias por lote | `weighing_lot_indicators`: nº de cabeças, peso médio, ganho médio e GMD médio dos animais com ≥ 2 pesagens no período |
| Distribuição de peso | `weight_distribution`: contagem de animais ativos por faixa do último peso (até 200, 200–300, 300–400, 400–500, 500–600, acima de 600 kg) |

## Confinamento (US-020, US-022) — view `v_feedlot_lot_indicators`
| Indicador | Fórmula |
|---|---|
| Animais confinados | registros de `feedlot_animals` sem `exit_date` |
| Ocupação do curral | `animais ativos ÷ capacidade × 100` |
| Dias de cocho | média de `(data de referência − data de entrada)` dos animais ativos; referência = hoje (lote ativo) ou data de encerramento |
| Peso médio de entrada | média de `entry_weight_kg` |
| Peso médio atual | média do último peso do animal dentro do período de confinamento (ou peso de entrada se não houver pesagem posterior) |
| GMD do confinamento | média por animal de `(último peso no confinamento − peso de entrada) ÷ (dias entre a entrada e essa pesagem)`, apenas animais com pesagem após a entrada |
| Consumo médio (kg/cab/dia) | `Σ kg fornecidos ÷ Σ cabeças-dia`, onde por dia de trato se soma a quantidade de todos os tratos e se usa o nº de cabeças registrado no trato (matéria natural) |
| Total fornecido | `Σ quantity_kg` dos tratos do lote |
| Meta de GMD | parâmetro da empresa (`gmd_meta_confinamento_kg`, padrão 1,4 kg/dia) usado como referência visual |
