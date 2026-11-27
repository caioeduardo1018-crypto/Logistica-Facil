# Logística Fácil — v1.7 beta 1

**Nome da entrega:** Biblioteca local de imagens e estabilidade da Base Operacional  
**Data:** 17 de novembro de 2026  
**Base:** código local da v1.6  
**Estado:** versão de teste; não aprovada para uso operacional real  
**Arquitetura:** HTML, CSS e JavaScript, PWA e IndexedDB local. Sem login, nuvem ou sincronização.

## 1. Objetivo

Evoluir a Base Operacional com uma biblioteca de imagens reutilizáveis, aproveitando o fluxo do protótipo fornecido pelo usuário (selecionar arquivo, visualizar, redimensionar/comprimir, identificar e associar ao produto), sem manter uma base paralela de produtos.

A entrega também corrige parte das falhas identificadas na auditoria da v1.6: validação de tipos e endereços de movimentação, bloqueio de referências retroativas, gravação transacional das movimentações, cálculo operacional do custo médio por SKU e armazém, prevenção de reimportações idênticas e validação mais estrita de CSV.

## 2. Biblioteca local de imagens

### Funcionalidades entregues no beta

- Upload de múltiplas imagens em JPG, PNG e WebP.
- Validação do tipo, tamanho e capacidade de decodificação do arquivo.
- Limite de 12 MB por arquivo original e 40 megapixels por imagem.
- Redimensionamento para no máximo 1.800 px no maior lado e otimização WebP quando necessário.
- Armazenamento dos binários como `Blob` em object store próprio do IndexedDB.
- Metadados separados: nome, nome original, categoria, descrição, legenda, texto alternativo, etiquetas, dimensões, tipo, tamanho e datas.
- Pesquisa por metadados e categoria.
- Edição dos metadados.
- Substituição do arquivo preservando o identificador da imagem e seus vínculos.
- Exclusão bloqueada quando houver vínculos com registros.
- Upload direto de novas imagens a partir do formulário de cadastro de produto; para novos produtos, uma imagem principal é obrigatória na interface.
- Vínculo de uma imagem principal e de uma galeria com produtos.
- Inserção de imagens da biblioteca em documentos de Meu Conteúdo.
- Exportação HTML e impressão com imagens incorporadas.
- Backup separado do Meu Conteúdo inclui documentos e as imagens referenciadas por eles; o backup da Base Operacional inclui toda a biblioteca.
- Backup JSON da Base Operacional contendo metadados, referências e arquivos de imagem codificados.

### Modelo de armazenamento

A base usa três object stores novos:

- `media`: metadados da biblioteca.
- `media_blobs`: arquivos binários `Blob`.
- `media_links`: relações entre imagens e registros (por exemplo, produto ou documento).

Os arquivos não são gravados como base64 dentro dos registros de produtos. A codificação base64 é usada somente no arquivo JSON exportado, pois JSON não transporta `Blob` diretamente.

### Limites desta entrega

- Armazenamento vinculado ao navegador e dispositivo atuais; não existe sincronização.
- Armazenamento local não equivale a criptografia ou cofre de dados.
- Somente JPG, PNG e WebP são aceitos.
- O cadastro de produto tem imagem principal e galeria. Outros tipos de registro podem usar a API comum de vínculos, mas não receberam interface específica de anexos nesta entrega.
- Meu Conteúdo mantém uma referência local `lf-media:<id>` no Markdown. A exportação Markdown não é autossuficiente; a exportação HTML incorpora os binários.
- O backup completo da Base Operacional inclui toda a biblioteca. O backup separado de Meu Conteúdo inclui somente as imagens que os documentos exportados referenciam.

## 3. Estabilidade da Base Operacional

### Corrigido ou reforçado

- Tipos de movimentação são validados e cada tipo exige exatamente a origem e/ou destino aplicáveis.
- Uma movimentação confirmada é gravada em transação IndexedDB que inclui a leitura de estoque, de modo que saídas concorrentes disputam a mesma transação e não consomem o mesmo saldo duas vezes.
- Movimentações retroativas são bloqueadas nesta entrega. Para carregar histórico, importe-o em ordem cronológica antes dos lançamentos atuais.
- Estornos de entrada, saída, ajuste e transferência criam movimentos compensatórios com origem/destino próprios; estorno de transferência retorna a quantidade ao endereço original.
- Custo médio operacional é calculado por SKU e armazém, compartilhado entre as situações do estoque. O mesmo custo médio de referência é apresentado nas posições daquele SKU/armazém.
- Custo não informado permanece desconhecido (`null`); não é convertido em custo zero.
- Reimportações idênticas de movimentações são reconhecidas por chave determinística a partir da linha importada; cadastros mestres repetidos por identificador são ignorados como duplicados.
- Endereços repetidos entre armazéns diferentes exigem o código do armazém na importação de movimentos.
- Parser CSV rejeita cabeçalhos duplicados, aspas não fechadas, número irregular de colunas e texto inesperado após aspas de fechamento.
- CSV de estoque neutraliza prefixos que planilhas podem interpretar como fórmula.
- Datas numéricas de cabeçalhos de data em XLSX são convertidas de serial do Excel para data legível.

### Ainda não resolvido

- A importação continua sendo aplicada linha a linha, e pode haver importação parcial. O resumo de erros precisa ser analisado antes de usar o conteúdo.
- XLSX continua lendo apenas a primeira aba; não há mapeamento manual completo de colunas.
- Dados de movimentações importadas de lotes antigos sem chave de origem ainda podem ser reimportados pela primeira vez sem detecção semântica de duplicidade.
- CRUD de fornecedores, capacidade de endereço e campos avançados de armazém permanecem incompletos na interface.
- Curva ABC, ponto de pedido, slotting e demais ferramentas não estão todas conectadas automaticamente à Base Operacional.
- A atribuição de custo é uma regra operacional simplificada, não uma escrituração contábil ou fiscal.
- Os vínculos das imagens do produto são gravados junto com o cadastro em uma transação IndexedDB. Os vínculos dos documentos são atualizados depois de salvar o texto; em caso de falha, confira o documento e tente salvá-lo novamente.
- Não há teste visual ponta a ponta concluído nesta execução porque o Chromium headless do ambiente não terminou a execução do harness. O projeto contém um teste de navegador para execução local.

## 4. Migração de dados

A versão do esquema IndexedDB passa de 1 para 2. A atualização acrescenta os três object stores de mídia e preserva as coleções já existentes. O banco mantém o nome `lf-operations-v1` para migrar a instalação local existente sem exigir uma base separada.

Antes de instalar a nova versão, recomenda-se exportar um backup da Base Operacional. Ao abrir a atualização, feche outras abas do Logística Fácil para permitir que o IndexedDB seja atualizado. Não limpe os dados do navegador durante a atualização.

Backups antigos de versão 1 podem ser restaurados sem biblioteca de imagens; backups de versão 2 incluem mídia.

## 5. Como executar e testar

1. Extraia a pasta do ZIP.
2. Abra a pasta no VS Code e inicie Live Server ou outro servidor HTTP local. Não use `file://`.
3. Abra `base-operacional/index.html`.
4. Cadastre um produto e, na aba Biblioteca de imagens, envie uma imagem. Volte ao cadastro do produto e associe imagem principal e galeria.
5. Abra Meu Conteúdo, use **Inserir imagem**, escolha uma imagem da biblioteca e salve o documento.
6. Gere um backup completo, restaure-o e confirme que os produtos e imagens continuam associados.
7. Execute `tests/browser-self-test.html` no mesmo servidor para rodar os testes de IndexedDB e Canvas.

Verificações de código:

```bash
python tools/validate_project.py
node tools/test-csv-parser.js
find JS -name '*.js' -print0 | xargs -0 -n1 node --check
```

## 6. Critérios para sair do beta

A versão só deve ser aprovada quando:

- todos os testes do harness de navegador terminarem com `data-result="passed"`;
- cadastro, edição, inativação e movimentações forem testados em navegador real;
- importação CSV/XLSX for testada com amostras válidas, inválidas, duplicadas e com múltiplos armazéns;
- backup/restauração forem verificados com e sem imagens;
- teste offline confirmar abertura das páginas e acesso aos arquivos locais já carregados;
- desktop e celular forem conferidos visualmente;
- os problemas ainda pendentes da seção 3 forem priorizados e tratados ou formalmente aceitos.

**Parecer atual:** beta funcional preparado para testes locais; não classificar como sistema operacionalmente validado.
