# Histórico de versões — Logística Fácil

## v1.7 beta 1 — Biblioteca local de imagens e estabilidade (17/11/2026)

### Biblioteca de imagens
- Criadas coleções IndexedDB específicas para metadados, arquivos binários `Blob` e vínculos com registros.
- Adicionado upload múltiplo JPG/PNG/WebP, validação de arquivo, otimização e redimensionamento local.
- Adicionados nome, categoria, descrição, legenda, texto alternativo, etiquetas, busca e edição.
- Adicionada substituição de arquivo preservando o identificador e os vínculos.
- A exclusão é impedida quando a imagem está vinculada a produtos ou documentos.
- Cadastro de produtos agora permite enviar imagens direto pelo formulário, exige imagem principal para novos cadastros manuais e suporta galeria.
- Meu Conteúdo permite inserir imagens da biblioteca; exportação HTML e impressão incorporam os arquivos.
- Backup completo da Base Operacional passou a incluir metadados, vínculos e binários de imagem. O backup de Meu Conteúdo também transporta as imagens referenciadas nos documentos.

### Estabilidade e integridade
- Movimentações passaram a validar tipo e endereços de origem/destino e a executar leitura de saldo e gravação na mesma transação IndexedDB.
- Movimentações retroativas são bloqueadas nesta versão para evitar reprocessamento de custos fora de ordem.
- Custo médio operacional passou a ser calculado por SKU e armazém, mantendo saldo quantitativo por endereço.
- Custo ausente permanece desconhecido e não é interpretado como zero.
- Reimportação idêntica de movimentações e cadastros mestres é tratada como duplicidade.
- Resolução de endereços exige armazém quando o código não é único.
- Parser CSV rejeita cabeçalhos duplicados, aspas não fechadas e quantidade irregular de colunas.
- Exportação CSV do estoque neutraliza prefixos de fórmulas.
- Conversão de datas seriais em XLSX melhorada.

### Limites conhecidos
- Importação continua parcial e linha a linha.
- XLSX lê apenas a primeira aba.
- Integração automática com Curva ABC, reposição e slotting ainda incompleta.
- CRUD de fornecedores e campos de capacidade de endereços ainda incompletos na interface.
- Testes de navegador não foram concluídos neste ambiente; a versão permanece beta e não aprovada para uso operacional real.

## v1.4.1 — 12/11/2026

### Ajuste de interface
- Substituído o rótulo **Conectado** por **Online** no indicador de rede do cabeçalho, evitando a interpretação de que existe uma sessão de usuário ou sistema de login.
- Mantido o estado **Offline** quando `navigator.onLine` retorna `false`.
- Adicionado texto de apoio acessível esclarecendo que o indicador representa o estado de rede informado pelo navegador.
- Documentada a limitação: `navigator.onLine` não comprova acesso à internet ou a um serviço externo.

## v1.4 — 11/11/2026

### Organização e navegação
- Padronização estática e dinâmica da navegação principal em todas as páginas: Início, Aprender, Ferramentas, Laboratório, Meu conteúdo, Estudos e menu Mais.
- Inclusão de acesso global à pesquisa a partir do cabeçalho.
- Padronização do rodapé institucional.
- Inclusão de atalhos para a biblioteca pessoal e pesquisa na página inicial.

### Pesquisa global
- Nova página `buscar.html` com busca por conteúdos, ferramentas, laboratório, glossário, estudos e documentos pessoais.
- Índice estático em `search-index.json`, que permite pesquisar conteúdo local sem serviço externo.
- Normalização de acentos e diferenças entre maiúsculas e minúsculas.
- Filtro por área e ordenação por relevância aproximada.
- Integração com a biblioteca pessoal no mesmo navegador.

### Meu conteúdo
- Nova página `meu-conteudo/index.html` para criar, editar, organizar e excluir documentos.
- Editor de Markdown básico com botões de formatação e pré-visualização segura.
- Salvamento automático de rascunhos e salvamento manual.
- Categorias, etiquetas, favoritos e filtros.
- Exportação individual Markdown, HTML e impressão/Salvar como PDF.
- Backup e restauração em JSON.
- Armazenamento local por IndexedDB, sem conta, criptografia própria ou sincronização em nuvem; a interface alerta para não guardar senhas ou dados confidenciais.

### PWA e documentação
- Inclusão das novas páginas, scripts e índice de busca no pré-cache do Service Worker.
- Atualização do nome da cache para invalidar corretamente a versão anterior.
- Atualização do manifesto e da documentação.

### Limitações conhecidas
- Pesquisa local: o índice de páginas é um arquivo estático e deve ser regenerado quando o conteúdo do portal mudar.
- Documentos pessoais não são enviados para servidor nem sincronizados entre dispositivos.
- O editor usa Markdown básico, não é um editor colaborativo ou substituto de um processador de texto completo.
- A exportação PDF usa a função de impressão do navegador.


## v1.5 — 13/11/2026
- Reposicionamento explícito do produto como central de ferramentas e funcionalidades para o profissional de Logística.
- Substituição da navegação horizontal por sidebar responsiva e recolhível no desktop.
- Barra superior compacta com pesquisa global, alternância de tema e estado Online/Offline.
- Página inicial reorganizada em torno de tarefas profissionais e ferramentas operacionais.
- Remoção da área Estudos, quizzes e desafios, incluindo seus arquivos e referências.
- Renomeação da área de artigos para Referência técnica na navegação.
- Ajustes de descrições, manifesto PWA e cache do Service Worker.

## v1.6 — Base Operacional e Integração de Dados (13/11/2026)

- Adicionada a área Base Operacional à navegação lateral e à página inicial.
- Criado banco IndexedDB local para produtos, fornecedores (estrutura), armazéns, endereços, movimentações e logs de importação.
- Cadastro de produtos, armazéns e endereços físicos.
- Controle de saldo por SKU, endereço e situação, calculado a partir do livro de movimentações.
- Lançamentos manuais de abertura, entrada, saída, transferência, ajustes e devolução.
- Validação de saldo nas saídas e transferências; ajustes exigem justificativa.
- Estorno por lançamento compensatório vinculado ao movimento original.
- Importação local CSV e XLSX (primeira aba) para produtos, armazéns, endereços e movimentações, com prévia e relatório de erros por linha.
- Exportação CSV do estoque e backup/restauração JSON da Base Operacional.
- Atualizado cache PWA para v1.6.
- Limitações: importação processada linha a linha (pode haver importação parcial); custo médio é referência operacional simplificada por endereço; integração automática completa com Curva ABC e Slotting ainda pendente.
