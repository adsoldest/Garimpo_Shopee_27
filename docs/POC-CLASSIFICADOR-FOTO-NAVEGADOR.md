# POC — Classificador de produto por foto no navegador

## Objetivo
Comparar uma imagem com uma lista de categorias candidatas usando classificação visual zero-shot no navegador. Esta etapa é isolada e não altera o fluxo de busca nem chama a API Shopee.

## Como testar
1. Sirva a pasta `public` por HTTP local, conforme as instruções da POC anterior.
2. Abra `http://localhost:8000/poc-classificador.html`.
3. Selecione a mesma foto do primeiro teste (a caixinha de som preta).
4. Clique em **Carregar modelo e classificar**.
5. Aguarde o download inicial do modelo e anote o ranking, pontuações e tempo total.

## Modelo e funcionamento
- Biblioteca: `@huggingface/transformers@3.7.2`, carregada pelo jsDelivr.
- Modelo: `Xenova/clip-vit-base-patch32`.
- Tarefa: `zero-shot-image-classification`.
- A imagem é processada no navegador; o código não faz upload para o backend/Render.
- As opções de categoria são enviadas ao modelo em inglês e os rótulos são apresentados em português. Isso evita depender de suporte multilíngue não validado do modelo.

## Limitações
- O ranking é relativo às categorias incluídas na lista. Se a categoria correta não estiver na lista, o modelo escolherá a opção menos inadequada.
- As pontuações não são probabilidades calibradas.
- CLIP pode confundir objetos visualmente parecidos; é necessário testar com imagens variadas.
- O primeiro download pode ser grande e depende da conexão, do navegador e do dispositivo.
- A biblioteca/modelo são servidos por terceiros (jsDelivr/Hugging Face); isso não gera cobrança de inferência para o projeto, mas usa dados de internet.
- Ainda não gera palavras-chave automaticamente, não consulta a Shopee e não está integrado ao Garimpador.

## Critério para avançar
Para a foto de referência, esperamos que “Caixa de som Bluetooth portátil” apareça em primeiro lugar ou entre as primeiras opções. Repetir com fotos de outras categorias antes de considerar integração.
