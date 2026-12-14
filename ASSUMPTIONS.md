# Premissas e decisões

Decisões tomadas sem consulta para não travar o MVP. Todas podem ser revistas.

## Escopo
1. **Entrega web primeiro**; Android/iOS (React Native/Expo) e operação offline (US-023/024) ficam para a segunda entrega. O banco já está preparado (UUID, `row_version`, `sync_updated_at`, `client_request_id`).
2. Nenhum módulo fora do backlog (financeiro, agricultura, reprodução, estoque) foi criado.
3. **Área plantada** (US-004) é um campo informado no cadastro da fazenda (`planted_area_ha`), pois não há módulo agrícola.
4. **Mortalidade** (US-021): calculada a partir das saídas do tipo morte (EXT-01, 14/12/2026). Até então o card mostrava "indisponível".

## Multi-tenant e acesso
5. Hierarquia empresa → fazendas → usuários. Um usuário pertence a **uma** empresa.
6. Proprietário (`tenant_role = owner`) vê todas as fazendas da empresa; demais perfis, somente fazendas vinculadas, com um perfil por fazenda.
7. **Admin da plataforma** gerencia a plataforma, mas **não** lê dados operacionais (rebanho, pesagens) dos clientes — privacidade por padrão.
8. Fazenda inativada fica somente leitura.
9. Cadastro público de usuários desabilitado: usuários são criados por Proprietário/Admin da fazenda, que define a senha inicial (o usuário pode trocar em *Minha conta* ou pela recuperação).

### Matriz de permissões
| Permissão | Proprietário | Admin fazenda | Gerente | Veterinário | Operador | Consulta |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Ver dashboard / animais | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Cadastrar/editar animais, lotes, movimentar | ✔ | ✔ | ✔ | | ✔ | |
| Registrar pesagem | ✔ | ✔ | ✔ | ✔ | ✔ | |
| Excluir pesagem (lógica) | ✔ | ✔ | ✔ | | | |
| Sanidade (vacinação/vermifugação) e produtos | ✔ | ✔ | ✔ | ✔ | | |
| Currais, dietas, lotes de confinamento | ✔ | ✔ | ✔ | | | |
| Entrada no confinamento e trato | ✔ | ✔ | ✔ | | ✔ | |
| Equipamentos | ✔ | ✔ | ✔ | | | |
| Fazendas | ✔ | ✔ | | | | |
| Usuários | ✔ | ✔ | | | | |
| Auditoria | ✔ | ✔ | ✔ | | | |
| Configurações da empresa | ✔ | | | | | |

## Regras de negócio
10. Brinco único **por fazenda**; **RFID único por empresa** (um chip identifica um animal mesmo após transferência).
11. O `id` (UUID) do animal é o identificador interno permanente; brinco pode ser alterado (auditado).
12. A mudança de lote de um animal existente ocorre **somente por movimentação** (US-010), para manter o histórico completo.
13. Pesagens são imutáveis (animal, peso e data); correção = exclusão lógica + novo lançamento, com auditoria.
14. Faixa de peso aceita configurável por empresa (padrão 20–1500 kg).
15. Um **lote de confinamento ativo por curral**; um animal só pode estar em um confinamento ativo.
16. A entrada no confinamento gera uma pesagem de origem "entrada confinamento".
17. Vacinas e vermífugos ficam no mesmo cadastro (`health_products`) com tipo; a próxima dose pode ser sugerida pelo intervalo padrão do produto.
18. Vacinação/vermifugação pode ser aplicada a animais selecionados ou a um lote inteiro (gera um registro por animal).
19. Consumo médio = kg de trato ÷ cabeças no dia (matéria natural). Fórmulas completas em docs/INDICADORES.md.
20. GMD considera apenas animais com ≥ 2 pesagens no período e intervalo > 0 dias.

## Técnicas
21. Sem API REST própria: Next.js (Server Actions/RSC) → Supabase com JWT do usuário; regras críticas no banco.
22. Exclusão sempre lógica (`deleted_at`).
23. Integrações TCP/IP e Bluetooth não implementadas sem definição de hardware; o simulador é explicitamente rotulado (docs/INTEGRACOES.md). Navegadores não abrem sockets TCP; a integração real deverá ocorrer via app mobile/serviço local (ponte).
24. Seletores de animais carregam até 1000 registros por busca (limite do PostgREST); a busca por brinco/RFID refina a lista.
25. Fuso horário de exibição: America/Sao_Paulo. Datas sem hora tratadas como data civil.
26. Dados de demonstração ficam em empresas `is_demo = true`; o reset do seed remove apenas essas empresas. Recomenda-se projeto Supabase separado para produção.
27. Componentes no padrão shadcn/ui foram escritos no repositório (mesma API e estilo), sem dependência do CLI.

## Extensões de 14/12/2026 (EXT-01..03)
28. Tipos de saída: venda, morte, perda (desaparecimento/roubo), transferência externa e outro. Status do animal: vendido, morto, transferido e inativo (perda/outro).
29. Saída não registra valor de venda nem comprador estruturado (não há módulo financeiro); o campo "comprador/destino" é texto livre.
30. Estorno de saída reativa o animal, mas **não reabre** a permanência no confinamento encerrada pela saída (evita ultrapassar a capacidade do curral sem validação).
31. Mortalidade = mortes no período ÷ (animais ativos hoje + saídas de qualquer tipo no período) × 100. É uma aproximação do rebanho médio exposto, documentada em docs/INDICADORES.md.
32. Importação por planilha: CSV (o Excel salva nesse formato); lote informado deve existir e estar ativo na fazenda; categoria aceita código ou nome; origem padrão "outro"; entrada padrão = data da importação; tudo ou nada.
33. Exportação limitada a 50.000 animais por arquivo, lida em páginas de 1.000 (limite do PostgREST).
34. Agenda sanitária: uma previsão fica pendente até que o mesmo produto seja aplicado de novo no animal; mostra 30 dias à frente e atrasadas dos últimos 30 dias; animais inativos não aparecem.
35. Ações em lote valem para animais da mesma fazenda e da página atual da listagem (até 20 por vez); para grupos maiores os formulários permitem filtrar por lote e "selecionar todos".

## Exclusão de registros (EXT-04, 15/12/2026)
36. Excluir = exclusão lógica (`deleted_at`). Nada é apagado fisicamente: o registro sai das telas e dos indicadores e fica na auditoria. Uma restauração, se necessária, é feita pelo suporte no banco.
37. Só proprietário e administrador da fazenda excluem (`records.delete`). Pesagens mantêm a permissão `weighings.delete` (inclui o gerente), como já era.
38. Excluir é para lançamento errado ou teste. Venda, morte ou perda continuam sendo *Saídas* (o animal fica no histórico e entra nos indicadores).
39. Dependentes: animal leva pesagens, sanidade, movimentações, entradas em confinamento e saídas; lote de confinamento leva entradas e tratos. Lote com animais ativos, curral com lotes de confinamento, dieta/produto já usados e fazenda com animais/lotes/currais não podem ser excluídos (mensagem orienta: mover, inativar ou limpar).
40. Excluir uma movimentação apaga só o registro do histórico; o animal continua no lote atual.
41. "Limpar dados da fazenda" é só do proprietário e mantém a fazenda, usuários, equipamentos, produtos e dietas. Usuários não são excluídos: use *inativar* (preserva quem lançou cada registro).

## Sócios / proprietários (EXT-05, 16/12/2026)
42. Sócio é um cadastro de pessoa ou empresa dona de fazendas/animais (tabela `owners`), separado dos usuários do sistema: o sócio não precisa ter login. O perfil "Proprietário" de acesso continua sendo só sobre permissões.
43. Participação em % com até 2 casas decimais; a soma por fazenda e por animal é sempre 100% (ou nenhuma participação). O banco verifica no fim de cada transação.
44. Animal sem sócios próprios pertence aos sócios da fazenda onde está, na mesma proporção. Ao mudar os sócios da fazenda, esses animais acompanham automaticamente; animais com sócios próprios não mudam.
45. Só proprietário e administrador da fazenda alteram sócios e participações (`owners.manage`), inclusive em fazenda inativa. Todos os perfis com acesso à fazenda consultam.
46. "Cabeças equivalentes" de um sócio = soma das participações nos animais ativos ÷ 100 (2 vacas a 50% = 1 cabeça). Base para futuras divisões de resultado (fase 2, financeiro).
47. O antigo campo texto "Responsável / proprietário" da fazenda foi convertido em sócio com 100% da fazenda pela migration e saiu do formulário (a coluna fica como histórico).
48. Sócio com participação vigente não pode ser excluído (pode ser inativado). Animal ou fazenda excluídos levam junto as participações.

