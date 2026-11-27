# Logística Fácil — versão 1.7 beta 1

Central de ferramentas e funcionalidades para apoiar o profissional de Logística. Esta entrega é uma versão beta para testes locais; a Base Operacional ainda não foi aprovada para uso operacional real. O portal reúne calculadoras, simuladores operacionais, recursos de análise, planilha, pesquisa global, biblioteca pessoal, histórico local, referência técnica e suporte PWA.

## Como executar

1. Extraia a pasta `Logistica-Facil`.
2. Abra a pasta no Visual Studio Code e inicie o **Live Server**. Também pode usar outro servidor HTTP local. Evite abrir por `file://`: a pesquisa carrega um índice JSON e a biblioteca pessoal usa IndexedDB.
3. Abra o endereço local fornecido pelo servidor e utilize a sidebar para acessar **Operações logísticas**, **Laboratório**, **Produtividade** e **Referência técnica**.
4. Para instalar e utilizar o portal offline, publique em HTTPS ou execute por `http://localhost`; abra o portal online uma vez para instalar o Service Worker e armazenar os arquivos essenciais.

Não há processo de build, servidor de banco de dados ou dependências externas obrigatórias; os dados operacionais são mantidos em IndexedDB no navegador.

## Mapa do projeto

- `index.html`: página inicial e diretório das áreas.
- `conteudos/operacoes/`: armazenagem, estoque, pedidos e transportes.
- `conteudos/gestao/`: indicadores, planejamento e custos.
- `conteudos/tecnologia.html`: sistemas e tecnologias aplicadas.
- `conteudos/sustentabilidade.html`: logística verde e reversa.
- `ferramentas/`: ponto de pedido, cubagem, indicadores, curva ABC e o laboratório de navegador em `ferramentas/navegador/`.
- `consulta/glossario.html`: consulta de termos.
- `buscar.html` e `search-index.json`: pesquisa global no conteúdo do portal.
- `meu-conteudo/index.html`: editor e biblioteca pessoal baseada em IndexedDB.
- `base-operacional/index.html`: cadastro local de produtos, estoque por endereço, movimentações, importação, backup e Biblioteca de imagens.
- `produtividade/historico.html`: histórico local, exportação JSON e relatórios para impressão/PDF.
- `manifest.json` e `service-worker.js`: instalação PWA e cache de arquivos para uso offline.
- `CSS/style.css`: identidade visual e responsividade.
- `JS/app.js`: núcleo compartilhado, histórico local, relatórios para impressão/PDF, biblioteca IndexedDB, modo escuro, sidebar responsiva e registro do Service Worker.
- `JS/search.js` e `JS/my-content.js`: pesquisa global e biblioteca pessoal.
- `tools/generate_search_index.py`: atualiza o índice após alterações no conteúdo HTML.
- `JS/ferramentas.js`: cálculos das ferramentas logísticas existentes, com registro do histórico.
- `JS/tools/advanced.js`: roteirizador Clarke & Wright, simulador de frete e slotting/ABC cruzada.
- `JS/history-page.js`: interface do histórico.
- `JS/math-engine.js`: parser matemático seguro compartilhado pela calculadora, pelo plano cartesiano e pela planilha.
- `JS/calculator.js`: calculadora científica.
- `JS/graph.js`: renderização do plano cartesiano e exportação PNG.
- `JS/spreadsheet.js`: grade editável, fórmulas, armazenamento local e importação/exportação de planilha.
- `img/`: logotipo, imagem original preservada e quatro infográficos vetoriais próprios (fluxo integrado, armazenagem, curva ABC e roteirização).

## Fórmulas e premissas das ferramentas

### Ponto de pedido
`demanda média diária × prazo de reposição + estoque de segurança`.
A quantidade sugerida é a diferença entre o estoque-alvo (`demanda diária × cobertura desejada + segurança`) e o estoque disponível, limitada a zero.

### Cubagem
Volume total em cm³ é `comprimento × largura × altura × quantidade`. O volume em m³ divide esse total por 1.000.000. Peso cubado é volume em cm³ dividido pelo divisor informado. Peso considerado na simulação é o maior entre peso real e cubado. O divisor padrão de 6.000 é somente um valor inicial editável; regras variam por transportadora/serviço/contrato.

### Indicadores
OTIF = pedidos entregues no prazo e completos ÷ pedidos elegíveis × 100.
Acuracidade = registros corretos ÷ registros verificados × 100.
Tempo médio de ciclo = soma dos tempos medidos ÷ quantidade de pedidos.

### Curva ABC
Itens são ordenados de forma decrescente pelo valor anual informado. Limites A e B são configuráveis. O item que cruza um limite permanece na classe anterior, conforme regra documentada na tela.

## Laboratório de navegador

A pasta `ferramentas/navegador/` contém três utilitários gerais:

- **Plano cartesiano:** desenha várias funções de uma variável, aceita coordenadas avulsas, permite ajustar os limites dos eixos e exporta PNG. A entrada de função usa um parser matemático próprio, não executa JavaScript e trabalha com radianos na trigonometria.
- **Calculadora científica:** aceita operações aritméticas, parênteses, potências, módulo, funções trigonométricas, raízes, logaritmos e constantes `pi` e `e`. Oferece modo em graus ou radianos e histórico recente.
- **Planilha independente:** grade inicial de 15 linhas por 8 colunas, com adição de linhas e colunas, edição, colagem de intervalos TSV, importação CSV, salvamento automático em `localStorage` e exportação para XLSX, CSV, TSV, JSON, HTML e impressão/Salvar como PDF.

### Fórmulas suportadas pela planilha

Referências de células como `=A1+B1*2` e funções `SUM`/`SOMA`, `AVERAGE`/`MÉDIA`, `MIN`, `MAX`, `COUNT`, `IF`/`SE`, `SUMIF`/`SOMASE`, `COUNTIF`/`CONT.SE`, `VLOOKUP`/`PROCV`, `CONCATENATE`/`CONCATENAR` e `IFERROR`/`SEERRO`, incluindo intervalos como `=SOMA(A1:A5)`. Os argumentos aceitam vírgula ou ponto e vírgula como separadores. Números digitados podem usar ponto ou vírgula decimal. Fórmulas básicas e compatíveis são preservadas na exportação XLSX; CSV, TSV, JSON e HTML priorizam os valores calculados.

O XLSX é criado localmente como um arquivo Open XML sem bibliotecas externas. O programa de planilhas de destino recalcula as fórmulas ao abrir. O PDF é gerado pelo diálogo de impressão do navegador, escolhendo a opção “Salvar como PDF”.

## Limitações e próximos incrementos

- O histórico das calculadoras e simuladores fica no `localStorage` deste navegador e dispositivo; não há sincronização em nuvem. O limite atual é de 250 registros.
- Os conteúdos são material introdutório e podem ser expandidos com fontes bibliográficas, exemplos numéricos, estudos de caso, normas e referências técnicas.
- A planilha é um utilitário leve, não substitui Excel ou LibreOffice Calc: não possui macros, tabelas dinâmicas, colaboração, estilos avançados, múltiplas abas ou importação XLSX. Inclui gráfico de colunas/linhas a partir de duas colunas de dados e funções SUM/AVERAGE/MIN/MAX/COUNT, IF, SUMIF, COUNTIF, VLOOKUP/PROCV, CONCATENATE/CONCATENAR e IFERROR/SEERRO. A busca VLOOKUP trabalha com correspondência exata quando o quarto argumento é FALSE; para busca aproximada, exige uma primeira coluna ordenada em ordem crescente.
- Antes de uso operacional, conferir as fórmulas, parâmetros, políticas internas, contratos e legislação aplicável.
- Ilustrações técnicas próprias podem ser incorporadas em `img/`; nesta versão, os diagramas de processos são feitos em HTML/CSS para manter textos e etapas editáveis.

## Identidade visual

A interface usa azul-marinho, azul, verde-azulado e verde, alinhados ao logotipo enviado. O nome foi padronizado como **Logística Fácil** em títulos, navegação e rodapé.


## Ferramentas avançadas adicionadas (v1.1)

### Roteirizador Clarke & Wright
- Arquivo: `ferramentas/roteirizador.html`.
- Implementa economias de Clarke & Wright em matriz euclidiana calculada a partir de coordenadas X/Y.
- Considera capacidade uniforme por veículo e demanda de cada cliente.
- Não calcula rotas rodoviárias, trânsito, janelas de tempo, restrições de vias ou tempo de serviço. Não garante ótimo global.

### Simulador de frete
- Arquivo: `ferramentas/frete.html`.
- Calcula piso parametrizado por `(distância × CCD) + CC`, composição comercial com GRIS/ad valorem informados e pedágio destacado por eixos e praças.
- CCD/CC são informados manualmente ou importados de JSON, para evitar coeficientes fixos desatualizados. A página referencia a Portaria SUROC nº 22/2026, vigente em 30/09/2026; confirme a tabela, tipo de carga, modalidade, eixos e vigência diretamente na ANTT antes do uso.
- O ICMS exibido é apenas uma estimativa didática configurável, não apuração fiscal. Pedágio/Vale-Pedágio é exibido separadamente do piso mínimo.

### Slotting e ABC cruzada
- Arquivo: `ferramentas/slotting.html`.
- Classifica movimentações e volume ocupado com limites acumulados configuráveis e combina os dois eixos em uma matriz de prioridade.
- Recomendações iniciais não substituem análise de ergonomia, compatibilidade, risco, peso, altura, empilhamento ou layout.

### Histórico, relatórios e PWA
- As calculadoras e os novos simuladores gravam parâmetros e resultados localmente. O relatório usa a janela de impressão do navegador; escolha “Salvar como PDF”.
- A preferência de tema é salva localmente. O modo escuro está disponível globalmente.
- A instalação PWA e o cache offline exigem HTTPS ou localhost. O primeiro acesso online é necessário para armazenar os recursos. Recursos externos não ficam disponíveis offline.

### Gráficos e fórmulas da planilha
- A partir de duas colunas (categoria e número) e um intervalo como `A1:B6`, gera gráfico de colunas ou linhas em Canvas e exporta PNG.
- Funções disponíveis: `SUM`, `AVERAGE`, `MIN`, `MAX`, `COUNT`, `IF`, `SUMIF`, `COUNTIF`, `VLOOKUP`, `CONCATENATE`, `IFERROR` e aliases em português (`SOMA`, `MÉDIA`, `SE`, `SOMASE`, `CONT.SE`, `PROCV`, `CONCATENAR`, `SEERRO`).
- O motor de fórmulas é intencionalmente limitado; não implementa toda a gramática do Excel.


## Atualização de expansão (v1.3 — 11/11/2026)

- **Roteirizador:** inclui representação SVG esquemática das rotas calculadas em coordenadas X/Y, além da lista de sequência, carga e distância. A visualização não é um mapa rodoviário.
- **Simulador de frete:** registra o peso da carga, calcula frete comercial estimado por tonelada e pode verificar ocupação quando a capacidade útil do veículo é informada. O peso não substitui os coeficientes CCD/CC da tabela aplicável. O formulário também registra modalidade/anexo e pode importar metadados opcionais de um JSON de coeficientes.
- **Quizzes:** o resultado dos desafios concluídos é armazenado no histórico local, permitindo acompanhar resultados anteriores neste navegador.
- **Histórico:** inclui também os resultados de quizzes e simulações avançadas.

### Ajustes complementares da v1.3
- O simulador de frete registra peso da carga e calcula uma referência comercial por tonelada; se a capacidade útil do veículo for informada, apresenta a ocupação estimada e alerta quando excedida. O peso não substitui os coeficientes CCD/CC nem altera, por si só, a fórmula do piso.
- O formulário de frete registra modalidade/anexo e aceita esses metadados opcionais no JSON importado.
- Resultados de quizzes concluídos também são registrados no histórico local.
- Relatórios de simulações passam a apresentar dados compostos em formato estruturado, facilitando a leitura de detalhes de rota e resultados.

### Limitações que permanecem
- O roteirizador usa Clarke & Wright com distâncias euclidianas e capacidade uniforme. Não consulta mapas, tráfego, janelas de entrega, pedágios ou restrições viárias.
- O simulador de frete não baixa automaticamente tabelas ANTT. O usuário deve conferir e inserir/importar CCD e CC da tabela oficial correta, considerando tipo de carga, modalidade, configuração e vigência. O cálculo tributário é ilustrativo, não fiscal.
- O slotting recomenda zonas pela classificação cruzada de movimentação e volume; não substitui o projeto físico, a análise de segurança, ergonomia, compatibilidade e capacidade estrutural.
- A planilha continua sendo de uma única aba e não importa arquivos XLSX.
- O histórico é local ao navegador/dispositivo; não existe conta ou sincronização em nuvem.
- O PDF é produzido pela impressão do navegador (Salvar como PDF).
- A PWA requer HTTPS ou localhost e um primeiro carregamento online para instalar e armazenar os recursos.

Consulte os parâmetros regulamentares diretamente na [ANTT — Como calcular o piso mínimo](https://www.gov.br/antt/pt-br/assuntos/cargas/politica-nacional-de-pisos-minimos-de-frete/como-calcular) e na [ANTT — Vale-Pedágio obrigatório](https://www.gov.br/antt/pt-br/assuntos/cargas/vale-pedagio-obrigatorio/perguntas-frequentes-vpo).

## Atualização de organização e conteúdo pessoal (v1.4 — 11/11/2026)

### Navegação global
- A navegação principal passou a ser padronizada no HTML e pelo núcleo `JS/app.js` em todas as páginas: Início, Aprender, Ferramentas, Laboratório, Meu conteúdo, Estudos e menu Mais.
- O menu Mais contém pesquisa, glossário e histórico.
- O campo de pesquisa global fica disponível no cabeçalho. O atalho `Ctrl+K` ou `⌘+K` leva o foco ao campo.
- O rodapé institucional é padronizado pelo mesmo núcleo.

### Pesquisa global
- Página: `buscar.html`.
- Script: `JS/search.js`.
- Índice: `search-index.json`.
- Pesquisa páginas educacionais, ferramentas, laboratório, glossário, estudos e documentos pessoais.
- Não diferencia acentos nem letras maiúsculas/minúsculas.
- O filtro permite restringir resultados por área.
- A pesquisa dos documentos pessoais consulta a biblioteca IndexedDB do mesmo navegador.
- Como o índice de páginas é estático, regenere-o quando adicionar ou alterar páginas relevantes: `python tools/generate_search_index.py`.

### Biblioteca pessoal — Meu conteúdo
- Página: `meu-conteudo/index.html`.
- Script: `JS/my-content.js`.
- Armazenamento: IndexedDB, banco `lf-personal-library-v1`, tabela `documents`.
- Criação, edição, exclusão, favoritos, categorias, etiquetas e busca local.
- Salvamento automático de rascunhos após breve pausa na digitação; salvamento manual disponível.
- Editor aceita Markdown básico, oferece botões de formatação e pré-visualização.
- Exportação individual em Markdown e HTML, além de impressão/Salvar como PDF.
- Backup de todos os documentos e restauração a partir de JSON.
- Os documentos ficam no navegador e dispositivo atuais. Não há conta, servidor, sincronização em nuvem ou criptografia própria dos documentos. Evite armazenar senhas e informações confidenciais. Faça backups regulares em JSON; o arquivo de backup também não é criptografado.

### Privacidade e segurança
- A pesquisa não envia consultas para serviços externos: o índice está armazenado no próprio projeto.
- Documentos pessoais permanecem em IndexedDB local.
- Na importação JSON, são aceitos apenas documentos com título e conteúdo em texto; título, conteúdo, categoria e etiquetas têm limites de tamanho.
- O editor renderiza Markdown após escapar HTML, sem permitir inserir tags HTML diretamente no conteúdo pré-visualizado.

### Estrutura adicional
- `buscar.html`: pesquisa global.
- `search-index.json`: índice pesquisável das páginas do portal.
- `meu-conteudo/index.html`: biblioteca pessoal.
- `JS/search.js`: pesquisa e integração de documentos pessoais.
- `JS/my-content.js`: interface de edição, salvamento e exportação.
- `tools/generate_search_index.py`: regeneração do índice de pesquisa usando apenas a biblioteca padrão do Python.

### Limitações conhecidas
- IndexedDB pode ser apagado pelo usuário ou pelo navegador; exporte backups.
- A biblioteca não sincroniza dados entre dispositivos.
- A pesquisa indexa conteúdo publicado no momento em que `search-index.json` é gerado. Depois de alterações editoriais, regenere o índice.
- A pesquisa global não substitui busca externa na internet.
## Indicador de rede

O cabeçalho exibe **Online** ou **Offline** conforme `navigator.onLine`. Esse sinal indica o estado de rede informado pelo navegador e não garante, por si só, que um servidor externo esteja acessível.


## Posicionamento do produto (v1.5)

O Logística Fácil é uma **central de ferramentas e funcionalidades para apoiar o profissional de Logística**. Seu objetivo principal é oferecer recursos práticos para executar cálculos, analisar indicadores, planejar operações, organizar dados e consultar referências técnicas durante o trabalho. Não é uma plataforma de cursos, quizzes ou desafios. Os guias e o glossário são materiais de consulta que complementam as ferramentas.

### Navegação

A navegação horizontal foi substituída por uma sidebar responsiva. No desktop, a barra lateral pode ser recolhida; em telas menores, abre como painel deslizante. A barra superior contém o título da página, pesquisa global, alternância de tema e indicador de conexão.

### Áreas principais

- **Operações logísticas:** calculadoras de estoque, cubagem, indicadores, curva ABC, roteirização, frete e slotting.
- **Laboratório:** planilha, calculadora científica e plano cartesiano.
- **Produtividade:** biblioteca pessoal, histórico e exportações.
- **Referência técnica:** guias operacionais e glossário para consulta durante o trabalho.

A área de quizzes e desafios foi retirada do produto.

## Base Operacional e Biblioteca de imagens (v1.7 beta 1)

- Página: `base-operacional/index.html`.
- Núcleo de dados: `JS/core/operations-db.js`.
- Leitor local CSV/XLSX: `JS/core/file-import.js`.
- Interface da Base Operacional: `JS/core/operations-ui.js`.
- Banco IndexedDB local: `lf-operations-v1`, esquema atualizado para v2.
- Cadastros: produtos, armazéns e endereços; estrutura de dados de fornecedores.
- Controle de saldo por SKU, endereço e situação, derivado do livro de movimentações.
- Movimentações manuais: abertura, entrada, saída, transferência, ajustes e devolução.
- Validação de tipos, origem/destino, saldo e transações de movimentação; ajustes exigem justificativa; correções usam estorno.
- Custo médio operacional calculado por SKU + armazém, compartilhado entre as situações do estoque. Custos não informados permanecem como desconhecidos, não como zero.
- Importação CSV/XLSX local com prévia e relatório por linha. XLSX lê a primeira aba; importações são aplicadas linha a linha e podem ser parciais.
- Reimportações idênticas de movimentos são detectadas a partir da chave da linha importada. Cadastros mestres repetidos por SKU/código são ignorados.
- Exportação CSV do estoque com neutralização de conteúdo que poderia ser interpretado como fórmula.
- Backup/restauração JSON da Base Operacional incluindo biblioteca de imagens e vínculos.

### Biblioteca local de imagens

- Upload de JPG, PNG e WebP, múltiplos arquivos, até 12 MB por arquivo original.
- Decodificação e otimização no navegador; imagens grandes são redimensionadas para até 1.800 px no maior lado.
- Binários armazenados como `Blob` no IndexedDB, separados dos metadados.
- Nome, categoria, descrição, legenda, texto alternativo, etiquetas, dimensões e tamanho.
- Pesquisa, edição de metadados e substituição de arquivo preservando vínculos.
- Envio direto de imagens no cadastro de produtos; novos cadastros manuais exigem imagem principal. Também é possível escolher imagens já existentes na biblioteca.
- Inserção de imagens da biblioteca no editor Meu Conteúdo.
- Exportação HTML/impressão com imagens incorporadas; exportação Markdown mantém referências locais e não é autossuficiente. O backup de Meu Conteúdo inclui os documentos e as imagens referenciadas por eles.

### Limitações importantes do beta

- Não existe sincronização entre dispositivos, login, nuvem ou servidor de arquivos. Dados e imagens permanecem neste navegador/dispositivo.
- IndexedDB não oferece criptografia própria nem confidencialidade empresarial. Faça backups externos frequentes e não armazene dados sensíveis sem controles adequados.
- A importação é linha a linha, pode ser parcial e ainda não tem mapeamento manual completo de colunas. XLSX lê somente a primeira aba.
- Movimentações retroativas são bloqueadas nesta entrega; o histórico importado deve ser carregado em ordem cronológica antes dos lançamentos atuais.
- O CRUD de fornecedores, manutenção avançada de armazéns/endereço e capacidades físicas continuam incompletos na interface.
- Curva ABC, ponto de pedido, slotting e demais ferramentas não estão todas conectadas automaticamente à Base Operacional.
- O custo médio é uma referência operacional simplificada, não cálculo contábil/fiscal.
- O backup JSON com imagens pode ficar grande; verifique espaço disponível antes de exportar/restaurar.
- O vínculo de imagens do produto é gravado na mesma transação do cadastro. Os vínculos de documentos são atualizados após salvar o documento; em caso de falha, confira o registro antes de repetir a operação.


### Teste automatizado da Base Operacional

Execute o projeto por servidor HTTP local e abra `tests/browser-self-test.html`. O teste utiliza um banco separado (`lf-operations-test-v1`) e apaga somente esse banco temporário ao iniciar; não altera a Base Operacional real. O resultado deve mostrar `TESTES CONCLUÍDOS` e `data-result="passed"`. A execução visual em navegador real ainda é obrigatória antes de aprovar a versão.

Consulte `docs/PLANO-V1.7-MIDIA-ESTABILIDADE.md` e `docs/TESTES-V1.7-BETA1.md` para arquitetura, limites e critérios de aprovação.

### Execução e validação

Abra a pasta do projeto no VS Code e inicie um servidor local (por exemplo, Live Server). A Base Operacional utiliza IndexedDB e deve ser testada em `localhost` ou HTTPS. Para validar arquivos e scripts localmente:

```bash
python tools/validate_project.py
node tools/test-csv-parser.js
find JS -name '*.js' -print0 | xargs -0 -n1 node --check
```

O projeto inclui um harness de navegador em `tests/browser-self-test.html`; ele precisa ser executado em um navegador real e terminar com `data-result="passed"`. A execução automatizada de Chromium não foi concluída no ambiente de preparação desta versão.
