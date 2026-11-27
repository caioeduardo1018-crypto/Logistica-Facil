# Logística Fácil — Planejamento definitivo da v1.6

**Versão planejada:** 1.6  
**Nome da atualização:** Base Operacional e Integração de Dados  
**Documento:** Especificação funcional e técnica consolidada  
**Data:** 13 de novembro de 2026  
**Base de desenvolvimento:** Logística Fácil v1.5  
**Posicionamento do produto:** central de ferramentas e funcionalidades para apoiar o profissional de Logística.

---

## 1. Objetivo da atualização

A v1.6 terá como objetivo criar uma **Base Operacional local e compartilhada** para conectar as ferramentas logísticas existentes.

O profissional deverá poder cadastrar ou importar informações uma única vez e reutilizá-las em diferentes operações: consultar saldos, registrar movimentações, calcular Curva ABC, analisar reposição, planejar endereçamento e gerar relatórios.

A v1.6 não será um ERP, WMS ou TMS. Será uma camada de dados operacionais que reduz retrabalho e torna as ferramentas do Logística Fácil integradas, consistentes e rastreáveis.

### Resultado esperado

Ao final da atualização, o usuário deverá conseguir:

1. Cadastrar produtos, fornecedores, armazéns e endereços físicos.
2. Importar dados por arquivos CSV e XLSX desde a primeira entrega.
3. Controlar estoque por endereço físico, e não apenas por armazém.
4. Registrar movimentações manualmente ou importá-las por arquivo.
5. Manter o histórico do custo unitário associado a cada movimentação.
6. Reutilizar os mesmos dados nas ferramentas de estoque, Curva ABC e slotting.
7. Exportar relatórios e realizar backup/restauração da Base Operacional.

## 2. Decisões de escopo confirmadas

As decisões abaixo foram escolhidas para a v1.6 e passam a ser requisitos obrigatórios do projeto.

| Tema | Decisão definitiva |
|---|---|
| Importação | CSV e XLSX desde a primeira versão |
| Controle de estoque | Saldo por endereço físico desde o início |
| Movimentações | Lançamento manual e importação por arquivo |
| Custos | Histórico do custo por movimentação |
| Persistência | IndexedDB local no navegador |
| Operação offline | Dados disponíveis no mesmo navegador/dispositivo após carregamento inicial |
| Sincronização | Fora do escopo; não haverá sincronização entre dispositivos ou usuários |

Não deverá ser entregue uma versão intermediária limitada a CSV ou a saldo por armazém. Esses requisitos fazem parte da definição da v1.6.

## 3. Estrutura funcional da Base Operacional

Nova área principal da navegação: **Base Operacional**.

### 3.1 Telas previstas

- Visão geral da Base Operacional.
- Produtos.
- Fornecedores.
- Armazéns.
- Endereços físicos.
- Estoque por endereço.
- Movimentações.
- Importar dados.
- Exportar dados e backup.

### 3.2 Cadastro de produtos

Campos iniciais:

- SKU/código único.
- Descrição do produto.
- Categoria ou família.
- Unidade de medida-base do estoque.
- Código de barras, opcional.
- Peso unitário e unidade do peso.
- Comprimento, largura e altura, com unidades explícitas.
- Volume unitário calculado a partir das dimensões.
- Fornecedor principal, opcional.
- Prazo de reposição padrão, opcional.
- Situação: ativo/inativo.
- Observações.

**Regra de custo:** o custo não será tratado como um único valor sobrescrito no cadastro do produto. O histórico de custos será mantido nas movimentações. A tela do produto poderá exibir um custo de referência calculado a partir do histórico, identificado como referência e acompanhado da data-base e do método utilizado.

Produtos com movimentações históricas não poderão ser excluídos fisicamente pela interface comum. Deverão ser inativados para preservar a rastreabilidade.

### 3.3 Armazéns e endereços físicos

O controle por endereço físico começa na v1.6. Todo saldo de estoque deverá estar associado a um endereço válido.

Campos do armazém:

- Código único do armazém.
- Nome/descrição.
- Localização descritiva opcional.
- Situação: ativo/inativo.

Campos do endereço:

- Código único dentro do armazém.
- Zona ou área.
- Corredor.
- Módulo/estante.
- Nível.
- Posição.
- Tipo do endereço: recebimento, armazenagem, picking, pulmão, quarentena, bloqueado, expedição ou outro tipo configurável.
- Capacidade máxima em peso, opcional.
- Capacidade máxima em volume, opcional.
- Restrições de uso e observações.
- Situação: ativo/inativo.

A hierarquia física deverá ser configurável. Nem toda instalação utiliza todos os níveis (zona, corredor, módulo, nível e posição), portanto campos não aplicáveis poderão ficar vazios. O código completo do endereço deverá ser único dentro do armazém.

Um endereço não poderá ser inativado enquanto possuir saldo diferente de zero. A transferência do saldo para outro endereço deverá ser feita por movimentação própria.

### 3.4 Estoque por endereço

Cada saldo será controlado pela combinação de:

- Produto/SKU.
- Armazém.
- Endereço físico.
- Situação do estoque, quando aplicável (disponível, bloqueado ou quarentena).

Campos e valores:

- Quantidade física.
- Quantidade disponível, calculada conforme a situação do estoque.
- Unidade de medida-base.
- Data/hora da última movimentação.
- Custo de referência derivado do histórico, quando disponível.

A quantidade disponível não deverá ser digitada como valor independente. Na v1.6 não haverá reserva de pedidos, pois ainda não existe módulo de pedidos; por isso, não se deverá apresentar quantidade reservada fictícia. Estoque bloqueado ou em quarentena deverá ser identificado separadamente e não somado ao disponível.

### 3.5 Movimentações manuais e importadas

As duas formas de registro estarão disponíveis desde a primeira versão.

Tipos iniciais:

- Saldo de abertura.
- Entrada/recebimento.
- Saída/consumo ou expedição.
- Ajuste positivo.
- Ajuste negativo.
- Transferência entre endereços.
- Devolução, quando vinculada à operação original ou acompanhada de justificativa.

Campos comuns:

- Identificador único da movimentação.
- Tipo.
- Data efetiva e data/hora de registro.
- SKU.
- Quantidade e unidade.
- Armazém/endereço de origem e/ou destino.
- Documento ou referência externa, opcional.
- Origem do registro: manual ou importação.
- Usuário local/identificação informativa, quando aplicável, sem pressupor autenticação.
- Justificativa ou observação.
- Custo unitário histórico e moeda, quando aplicável.
- Referência ao lote de importação, se importada.

#### Regras de integridade do estoque

- Entradas, saídas, ajustes e transferências deverão gerar registros no histórico.
- Transferências deverão atualizar origem e destino numa única transação atômica.
- Por padrão, uma saída não poderá gerar saldo negativo.
- Ajustes exigirão motivo/justificativa.
- Movimentações confirmadas não poderão ser apagadas nem editadas silenciosamente. Correções serão feitas por estorno e novo lançamento, mantendo vínculo com o registro original.
- O saldo atual será uma visão calculada/materializada a partir do livro de movimentações; não será uma informação independente que possa divergir do histórico.
- A importação de saldo inicial gerará movimentações de abertura, em vez de sobrescrever diretamente os saldos.

### 3.6 Histórico de custos por movimentação

A decisão confirmada é preservar o custo histórico por movimentação, e não apenas armazenar um custo atual no cadastro do produto.

Regras:

- Entradas poderão registrar custo unitário de aquisição, moeda, data-base e origem do custo.
- Custos adicionais incorporados à entrada (por exemplo, frete de aquisição) poderão ser registrados quando disponíveis, com identificação separada para evitar dupla contagem.
- Saídas deverão registrar o custo atribuído à movimentação e o método usado para obtê-lo.
- Transferências deverão preservar o custo atribuído ao estoque transferido.
- Ajustes positivos deverão registrar custo informado ou ser marcados como custo desconhecido.
- Ajustes negativos deverão registrar o custo atribuído conforme o método operacional vigente.
- Movimentações sem informação de custo poderão ser aceitas quando operacionalmente necessárias, mas deverão ser marcadas como **custo não informado** e excluídas de análises financeiras que exijam esse dado.
- O custo histórico original não poderá ser sobrescrito por uma atualização posterior do cadastro do produto.

**Método operacional recomendado para atribuição do custo às saídas:** custo médio móvel por SKU e armazém, calculado cronologicamente. O custo de cada saída será gravado como fotografia histórica no registro da movimentação. Transferências entre endereços do mesmo armazém mantêm o custo atribuído; transferências entre armazéns carregam o custo da origem para o destino.

Esse método é uma regra operacional proposta para a primeira versão, não uma declaração de método contábil ou fiscal. Os relatórios deverão exibir o método e suas premissas. A aplicação não substituirá a escrituração ou a avaliação contábil da empresa.

Movimentações retroativas que alterem a sequência de custos deverão exigir reprocessamento cronológico do histórico afetado ou ser bloqueadas com orientação clara. O sistema nunca poderá recalcular silenciosamente custos históricos sem registrar a operação de reprocessamento.

## 4. Importação CSV e XLSX

CSV e XLSX são formatos obrigatórios desde a primeira entrega.

### 4.1 Tipos de dados importáveis

- Produtos.
- Fornecedores.
- Armazéns.
- Endereços físicos.
- Saldos de abertura por endereço.
- Movimentações de estoque.

### 4.2 Fluxo de importação

1. Selecionar o tipo de informação.
2. Selecionar o arquivo CSV ou XLSX.
3. Para XLSX, escolher a planilha/aba de origem.
4. Identificar cabeçalhos e sugerir mapeamento automático.
5. Permitir mapear colunas manualmente.
6. Selecionar ou confirmar separador, codificação e convenção decimal de CSV.
7. Exibir prévia dos registros.
8. Validar campos, unidades, datas, referências, custos e duplicidades.
9. Apresentar erros e avisos por linha e coluna.
10. Permitir baixar um relatório dos erros.
11. Confirmar a política para registros existentes.
12. Executar a importação em transação, sem deixar a base em estado parcial inconsistente.
13. Exibir resumo de incluídos, atualizados quando permitido, ignorados e rejeitados.

### 4.3 Política de duplicidade e atualização

- **Produtos e cadastros mestres:** permitir ignorar, atualizar campos permitidos ou interromper a importação, com prévia das alterações.
- **Saldos de abertura:** não sobrescrever saldos já movimentados. Registros existentes deverão ser sinalizados e tratados como duplicidade ou como ajuste explícito, nunca como substituição silenciosa.
- **Movimentações:** não atualizar nem substituir movimentações confirmadas. Duplicidades deverão ser identificadas e ignoradas ou rejeitadas. Correções serão feitas por estorno e novo lançamento.
- Quando disponível, utilizar referência externa/documento + linha ou identificador da origem para detectar importações repetidas.
- Guardar histórico do lote de importação, arquivo de origem, data, resultado e relatório de erros. Não é necessário conservar o arquivo original completo indefinidamente.

### 4.4 Requisitos técnicos dos arquivos

- A leitura de XLSX deverá utilizar biblioteca empacotada localmente, compatível com funcionamento offline e com licença verificada.
- Não depender de CDN para importar arquivos.
- Não executar macros, fórmulas, links externos ou código dos arquivos.
- Células de fórmula serão lidas como valores armazenados em cache, quando disponíveis; se não houver valor calculado, sinalizar como dado ausente ou inválido.
- Validar extensão, estrutura, tamanho e conteúdo real do arquivo.
- Limitar tamanho e quantidade de linhas de maneira documentada, com mensagens compreensíveis.
- Normalizar vírgula/ponto decimal, datas e unidades sem perda silenciosa de precisão.
- Proteger todas as exportações contra injeção de fórmulas em CSV/XLSX.

## 5. Integração com ferramentas existentes

### 5.1 Curva ABC

A ferramenta deverá poder selecionar produtos da Base Operacional e período de análise.

Critérios disponíveis:

- Valor movimentado, quando houver quantidade e custo válido.
- Quantidade movimentada.
- Frequência de movimentação.

O relatório deverá identificar qual critério foi utilizado, período, limites acumulados A/B/C e itens sem custo ou sem histórico suficiente. As faixas serão configuráveis e não tratadas como universais.

### 5.2 Ponto de pedido e reposição

Utilizar:

- Saldo disponível por endereço e consolidado por SKU.
- Saídas dentro do período selecionado para estimar demanda.
- Prazo de reposição do fornecedor ou parâmetro manual.
- Estoque de segurança informado ou calculado por método escolhido.

A ferramenta deverá apresentar dados ausentes, período de análise, unidade, premissas e memória do cálculo. Não deverá sugerir compra como resultado confiável quando faltarem parâmetros essenciais.

### 5.3 Slotting e ocupação

Utilizar:

- Dimensões e peso dos produtos.
- Volume unitário calculado.
- Giro derivado das movimentações.
- Capacidade em peso e volume dos endereços.
- Tipo e restrições dos endereços.

A ferramenta deverá identificar dados incompletos, estimar ocupação e sugerir endereçamento. A sugestão será consultiva; não realizará movimentações físicas ou alterações de saldo automaticamente.

### 5.4 Indicadores e relatórios

Na v1.6, os indicadores que dependerem apenas de produtos e movimentações poderão ser alimentados pela Base Operacional. Indicadores como OTIF, pontualidade de entrega e desempenho de transportadoras continuarão dependendo de pedidos, viagens e eventos de entrega, fora do escopo desta versão.

Todos os relatórios deverão informar:

- Período analisado.
- Filtros aplicados.
- Data/hora de geração.
- Origem dos dados.
- Método e fórmulas utilizados.
- Premissas e dados ausentes.

## 6. Experiência de uso e navegação

A sidebar da v1.5 será mantida e ampliada com a área Base Operacional.

Estrutura sugerida:

- Visão geral.
- Base Operacional.
  - Painel da base.
  - Produtos.
  - Estoques por endereço.
  - Movimentações.
  - Armazéns e endereços.
  - Fornecedores.
  - Importar dados.
  - Exportar e backup.
- Operações Logísticas.
  - Estoque e reposição.
  - Curva ABC.
  - Armazenagem/slotting.
  - Transporte e frete.
  - Indicadores.
- Laboratório.
- Produtividade.
- Referência técnica.

Não reintroduzir cursos, quizzes ou desafios. Os artigos e o glossário permanecem como referência de consulta profissional.

### Painel da Base Operacional

Exibir apenas dados reais:

- Total de produtos ativos.
- Total de armazéns e endereços ativos.
- Endereços ocupados e capacidade conhecida.
- Total de SKUs com saldo.
- Movimentações no período.
- Última importação.
- Alertas de qualidade dos dados, custo ausente e endereços acima da capacidade.

Sem dados, mostrar estado vazio com ações para importar ou cadastrar. Não apresentar números demonstrativos como se fossem dados reais.

## 7. Arquitetura técnica

### 7.1 Persistência

Utilizar IndexedDB como armazenamento principal dos dados operacionais. `localStorage` poderá continuar sendo usado apenas para preferências pequenas, nunca como banco principal da Base Operacional.

Criar um serviço compartilhado com transações, validação, migração de esquema e tratamento de erros.

### 7.2 Entidades iniciais

- `products`
- `suppliers`
- `warehouses`
- `locations`
- `stock_balances`
- `stock_movements`
- `movement_costs` ou estrutura equivalente de custo histórico
- `import_jobs`
- `import_rows` ou relatório equivalente de validação
- `settings`
- `schema_version`

Cada entidade deverá possuir identificador estável, datas de criação/atualização e chaves/índices necessários. SKU deverá ser único na Base Operacional. Código de endereço deverá ser único dentro do respectivo armazém.

### 7.3 Serviços compartilhados

| Serviço | Responsabilidade |
|---|---|
| `DataStore` | Acesso, transações e migrações do IndexedDB |
| `ProductService` | Cadastro e consulta de produtos |
| `LocationService` | Armazéns, endereços e capacidades |
| `InventoryService` | Movimentações, saldos e transferências |
| `CostService` | Histórico e atribuição de custos |
| `ImportManager` | CSV/XLSX, mapeamento, prévia e validação |
| `ExportManager` | CSV, XLSX e JSON |
| `AnalyticsService` | ABC, demanda, cobertura e agregações |
| `ReportService` | Relatórios e impressão/PDF |

As telas não deverão duplicar regras de negócio. Cálculos e alterações de estoque deverão passar por serviços testáveis.

### 7.4 Funcionamento local e offline

- Integrar páginas, scripts e bibliotecas locais ao pré-cache da PWA.
- Os dados ficarão no IndexedDB do navegador e dispositivo em uso.
- Informar claramente que não existe sincronização entre computadores ou usuários.
- Permitir backup completo em JSON versionado.
- Não afirmar que o armazenamento local oferece criptografia ou segurança empresarial.
- Exibir aviso quando o armazenamento estiver indisponível, cheio ou tiver sido limpo pelo navegador.

## 8. Backup, restauração e exportação

A v1.6 deverá oferecer:

- Exportação de cadastros em CSV e XLSX.
- Exportação de relatórios e tabelas operacionais.
- Backup completo da Base Operacional em JSON versionado.
- Prévia do conteúdo do backup antes da restauração.
- Validação da versão, integridade e referências do arquivo.
- Opção de restaurar substituindo a base ou mesclar cadastros compatíveis; movimentações nunca deverão ser mescladas sem verificação de duplicidade.
- Confirmação explícita antes de substituição ou exclusão em massa.

O backup da Base Operacional será independente do backup de Meu Conteúdo e do histórico de ferramentas, com opção de exportá-los separadamente.

## 9. Segurança e qualidade dos dados

Requisitos obrigatórios:

1. Validar extensão, tipo, tamanho e estrutura real de arquivos.
2. Validar campos obrigatórios, tipos, unidades, datas e referências.
3. Detectar duplicidades e SKUs/endereço inexistentes.
4. Não executar fórmulas, macros ou código contido nos arquivos importados.
5. Neutralizar conteúdo perigoso em exportações CSV/XLSX.
6. Exibir erros com número da linha, coluna e motivo.
7. Usar transações para evitar importação parcial inconsistente.
8. Bloquear saídas que gerem saldo negativo, salvo futura configuração explicitamente projetada e auditável.
9. Exigir justificativa para ajustes e estornos.
10. Preservar o histórico das movimentações confirmadas.
11. Não recalcular custos históricos silenciosamente.
12. Disponibilizar backup antes de operações estruturais e migrações relevantes.
13. Mostrar quando custos, dimensões, pesos ou prazos estiverem ausentes.

## 10. Critérios de aceite

A v1.6 só será considerada concluída quando todos os itens abaixo forem comprovados por testes:

### Cadastros e endereçamento

1. Cadastrar, editar, consultar e inativar produtos.
2. Cadastrar armazéns e endereços físicos configuráveis.
3. Validar códigos únicos e referências entre produto, armazém e endereço.
4. Impedir inativação de endereço com saldo diferente de zero.

### Estoque e movimentações

5. Controlar saldo por produto e endereço.
6. Registrar entrada, saída, ajuste e transferência manual.
7. Importar movimentações por CSV e XLSX.
8. Registrar saldos iniciais por endereço como movimentos de abertura.
9. Impedir saldo negativo por padrão.
10. Manter histórico imutável após confirmação, com estorno para correção.
11. Reconciliar saldo atual com o histórico de movimentações.
12. Registrar custo histórico por movimentação e sinalizar custo ausente.

### Importação e exportação

13. Importar CSV e XLSX localmente, sem depender de CDN.
14. Escolher a aba de origem em arquivos XLSX.
15. Mapear colunas automaticamente e manualmente.
16. Exibir prévia, erros e avisos antes da confirmação.
17. Evitar duplicar movimentos em importações repetidas.
18. Exportar e restaurar backup JSON versionado após validação.
19. Exportar tabelas em CSV e XLSX protegidos contra injeção de fórmulas.

### Integração e persistência

20. Alimentar Curva ABC com movimentações reais.
21. Alimentar ponto de pedido com saldo, demanda e prazo.
22. Alimentar slotting com dimensões, peso, giro e capacidade de endereço.
23. Identificar período, fonte, fórmula e premissas nos relatórios.
24. Preservar dados de Meu Conteúdo e histórico da v1.5.
25. Manter os dados após recarregar e abrir offline no mesmo navegador/dispositivo.
26. Passar por testes de regressão, cálculos, importação, exportação, navegação e responsividade.

## 11. Plano de execução

### Etapa 0 — Preparação e amostras

- Fazer cópia de segurança da v1.5.
- Definir modelos de CSV/XLSX para cada entidade.
- Fechar códigos, unidades, campos obrigatórios e regras de duplicidade.
- Preparar dados de teste válidos, inválidos e duplicados.

### Etapa 1 — Núcleo de dados

- Criar esquema IndexedDB e versionamento.
- Implementar `DataStore` e migrações.
- Implementar cadastro de produtos, fornecedores, armazéns e endereços.
- Implementar livro de movimentações e saldos por endereço.
- Implementar histórico e regras de custo.
- Testar transferências e reconciliação de saldo.

### Etapa 2 — Interface da Base Operacional

- Painel da base.
- Cadastro e consulta de produtos.
- Cadastro de armazéns e endereços.
- Estoque por endereço.
- Movimentações manuais.
- Histórico de custos por movimentação.

### Etapa 3 — Importação CSV e XLSX

- Leitura local dos dois formatos.
- Seleção de aba XLSX.
- Mapeamento de colunas.
- Prévia e validação por linha.
- Política de duplicidades.
- Importação de cadastros, abertura de estoque e movimentações.
- Relatório do lote importado.

### Etapa 4 — Exportação e backup

- Exportação CSV/XLSX.
- Backup JSON versionado.
- Restauração com validação.
- Proteção contra injeção de fórmulas.

### Etapa 5 — Integração das ferramentas

- Curva ABC baseada na base.
- Ponto de pedido baseado em saldo, demanda e prazo.
- Slotting baseado em dimensões, movimentações e endereços.
- Relatórios compartilhados.

### Etapa 6 — Validação e entrega

- Testes unitários e de integração.
- Testes de importação de arquivos grandes dentro dos limites publicados.
- Testes de duplicidade, rollback e falha durante importação.
- Testes de custo e sequência cronológica.
- Testes offline, persistência e migração.
- Testes em desktop e celular.
- Revisão visual, documentação, README e CHANGELOG.
- Entrega do ZIP versionado e instruções de atualização.

## 12. Fora do escopo da v1.6

Para manter a atualização executável, ficam adiados:

- Sincronização em nuvem e colaboração multiusuário.
- Login e gerenciamento de contas.
- Integração direta com ERPs ou APIs de clientes.
- Emissão, assinatura ou transmissão de NF-e, CT-e e MDF-e.
- Integração com mapas e tráfego em tempo real.
- WMS ou TMS completos.
- Reserva de estoque vinculada a pedidos.
- Previsão de demanda por IA.
- Gestão completa de pedidos, entregas e viagens.
- Painel OTIF completo que dependa de eventos de pedidos e entregas.
- Controle de lote, série e validade, salvo se um teste de uso demonstrar que é indispensável ao primeiro grupo de utilização; caso contrário, será planejado separadamente.

## 13. Riscos e medidas de controle

| Risco | Medida prevista |
|---|---|
| Arquivo com colunas ou unidades incorretas | Mapeamento, prévia, validação e relatório de erros |
| Importação repetida de movimentações | Identificador de origem, detecção de duplicidade e histórico de lotes |
| Saldo divergente do histórico | Livro de movimentos, transações atômicas e reconciliação |
| Perda de dados do navegador | Backup JSON e aviso sobre armazenamento local |
| Custo incorreto por movimentação retroativa | Reprocessamento cronológico controlado e auditável |
| Biblioteca XLSX indisponível offline | Dependência empacotada localmente e teste sem internet |
| Dados incompletos | Alertas e exclusão explícita de análises que dependam desses campos |
| Crescimento excessivo do escopo | Manter integrações e módulos avançados fora da v1.6 |

## 14. Próximas versões sugeridas

- **v1.7 — Transporte integrado:** pedidos de entrega, veículos, matriz de distâncias/tempos, custos de frota e roteirização com restrições adicionais.
- **v1.8 — Documentos e conformidade:** leitor de XML de NF-e/CT-e/MDF-e, conferência documental e checklists de CIOT/Vale-Pedágio, sem emissão fiscal.
- **v1.9 — Inteligência operacional:** painel de indicadores alimentado por dados reais, análise de fornecedores/transportadoras e emissões logísticas.

## 15. Regra de produto

O Logística Fácil deve ajudar o profissional a executar tarefas reais com menos retrabalho, maior consistência e resultados verificáveis.

Toda ferramenta deverá explicar entradas, unidades, critérios, fórmulas, limitações e origem dos dados. A Base Operacional será a fonte comum para os módulos que dela dependem. Nenhuma tela poderá apresentar dados de demonstração como se fossem registros reais.

**Status do planejamento:** decisões de escopo confirmadas; documento consolidado para orientar a implementação da v1.6.
