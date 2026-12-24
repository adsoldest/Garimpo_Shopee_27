# Garimpador Shopee

Aplicativo web para pesquisar ofertas da Shopee Affiliate Open API, filtrar produtos e selecionar itens para Shopee Vídeos.

## Stack
- React + Vite
- Node.js + Express + TypeScript
- Shopee Affiliate GraphQL API
- Render Web Service
- PostgreSQL (variável preparada; persistência atual de seleção é local no navegador)

## Desenvolvimento local
1. Instale Node.js 20 ou superior.
2. Copie `.env.example` para `.env`.
3. Preencha `SHOPEE_SECRET` localmente. Nunca publique o arquivo `.env`.
4. Execute `npm install`.
5. Execute `npm run dev`.
6. Acesse http://localhost:5173.

## Variáveis no Render
- `SHOPEE_APP_ID`: App ID.
- `SHOPEE_SECRET`: Secret Key (somente no painel Environment do Render).
- `SHOPEE_API_URL`: endpoint GraphQL oficial.
- `DATABASE_URL`: reservado para PostgreSQL; não é necessário na primeira versão.
- `NODE_ENV`: production.
- `PORT`: fornecida automaticamente pelo Render.

## Deploy no Render
Use o Blueprint deste repositório (`render.yaml`) ou crie um Web Service com:
- Build: `npm install && npm run build && npm run build:server`
- Start: `npm start`
- Health check: `/api/health`

Depois de criar o serviço, adicione a Secret Key em Environment. Não coloque segredo no GitHub.

## API
- `GET /api/health`: saúde do servidor.
- `GET /api/products?keyword=...&sort=recent|sales|commission&page=1&limit=30`
- Filtros: `minRate`, `minCommission`, `minSales`, `categoryId`.

A autenticação assina o corpo JSON exato com SHA-256:
`SHA256(AppId + UnixTimestamp + RequestBody + Secret)`.

## Notas importantes
- O schema e os nomes dos campos GraphQL precisam ser validados com a conta no Open API Explorer.
- Ordenação recente usa `periodStartTime` quando esse campo é retornado.
- Seleções da versão inicial ficam no localStorage do navegador. PostgreSQL será conectado na próxima etapa para sincronizar a seleção entre dispositivos.
- Os filtros locais só filtram o conjunto retornado pela página consultada; a busca paginada será refinada após validar os limites da API.
