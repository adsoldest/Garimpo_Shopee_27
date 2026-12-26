# POC — pesquisa por foto no navegador

Branch isolada: `feature/foto-browser-onnx-poc`

## Objetivo
Avaliar execução de reconhecimento visual no navegador, sem usar CPU/RAM do Render para inferência e sem chamar APIs pagas.

## Como testar localmente
1. Baixe/clone esta branch.
2. Sirva a pasta `public` por HTTP (não abra o HTML via `file://`).
3. Abra `/poc-foto.html` no Chrome ou Edge atualizado.
4. Selecione fotos reais de produtos variados.
5. Clique em **Carregar modelo e analisar** e aguarde o primeiro download.
6. Registre tempo, descrição, navegador e se a execução concluiu.

## Modelo do primeiro experimento
- `Xenova/vit-gpt2-image-captioning`
- Transformers.js 3.7.2, ONNX Runtime Web
- Quantização Q8
- Licença declarada no model card: Apache-2.0
- Inferência no navegador; o modelo é baixado do Hugging Face na primeira execução.

## Limitações conhecidas
- O modelo gera legendas em inglês e pode descrever a cena sem identificar precisamente o produto.
- Esta POC não altera o Garimpador, não chama a API Shopee e não gera consultas automaticamente.
- Portanto, é um teste de viabilidade técnica inicial, não a implementação final do fluxo.
- O tamanho do modelo e o desempenho variam por dispositivo e conexão.
- Não há garantia de funcionamento offline no primeiro acesso.

## Segurança e custo
- Nenhuma chave ou credencial é usada.
- Nenhuma chamada de IA paga é realizada.
- A imagem permanece no navegador durante a inferência.
- Nenhuma alteração na branch `main` e nenhum deploy foram feitos.
