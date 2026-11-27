# Testes — Logística Fácil v1.7 beta 1

## Verificações executadas nesta preparação

| Verificação | Resultado |
|---|---|
| `node --check` em todos os arquivos JavaScript | Aprovado |
| `node tools/test-csv-parser.js` | Aprovado |
| `python tools/validate_project.py` | Aprovado: 28 páginas HTML, referências locais, JSON e pré-cache válidos |
| IDs duplicados e seletores estáticos da Base Operacional/Meu Conteúdo | Aprovado; IDs dinâmicos da prévia foram excluídos da conferência estática |
| Sintaxe do JavaScript inline do harness | Aprovado |
| Integridade do ZIP de entrega | Será registrada após a compactação final |
| Harness `tests/browser-self-test.html` | Não concluído: Chromium headless não terminou neste ambiente |
| Responsividade desktop/celular | Pendente de navegador real |
| Instalação, atualização PWA e execução offline | Pendente de navegador real |

As verificações estáticas foram repetidas após as últimas correções. A execução do harness com IndexedDB e Canvas permanece pendente em um navegador de usuário.

## Como executar os testes funcionais no navegador

1. Abra o projeto em um servidor local, preferencialmente VS Code + Live Server.
2. Acesse `/tests/browser-self-test.html`. O teste usa um banco separado (`lf-operations-test-v1`) e apaga somente esse banco temporário ao iniciar; não altera a Base Operacional real (`lf-operations-v1`).
3. Aguarde o resultado no elemento `#result`.
4. O teste é aprovado somente quando o elemento tiver `data-result="passed"` e a página mostrar `TESTES CONCLUÍDOS`.
5. Em caso de falha, salve a mensagem completa exibida na página.

O harness verifica movimentações, validação de saldo, custo desconhecido, custo médio por SKU/armazém, saída concorrente, estornos de entrada/saída/transferência, importação idempotente, resolução de endereço ambíguo, parser CSV, conversão de serial Excel, upload de imagem, reutilização, exclusão protegida, substituição e backup/restauração.

**Importante:** a existência do arquivo de teste não significa que os testes de navegador foram aprovados. Não foi possível concluir a execução do Chromium no ambiente de preparação.
