# Premissas e decisões

Decisões tomadas sem consulta para não travar o MVP. Todas podem ser revistas.

## Escopo
1. **Entrega web primeiro**; Android/iOS (React Native/Expo) e operação offline (US-023/024) ficam para a segunda entrega. O banco já está preparado (UUID, `row_version`, `sync_updated_at`, `client_request_id`).
2. Nenhum módulo fora do backlog (financeiro, agricultura, reprodução, estoque) foi criado.
3. **Área plantada** (US-004) é um campo informado no cadastro da fazenda (`planted_area_ha`), pois não há módulo agrícola.
4. **Mortalidade** (US-021): não existe processo de registro de óbito no backlog. O card mostra "indisponível" em vez de um número inventado. O status `morto` existe no cadastro e pode ser a base quando o processo for definido.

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
