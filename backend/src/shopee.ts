import crypto from "node:crypto";

const endpoint = process.env.SHOPEE_API_URL || "https://open-api.affiliate.shopee.com.br/graphql";

export type ShopeeProduct = {
  itemId: string;
  productName: string;
  imageUrl: string;
  priceMin: number;
  priceMax: number;
  commissionRate: number;
  commission: number;
  sales: number;
  productLink: string;
  offerLink: string;
  periodStartTime: number;
  productCatIds: number[];
  shopName: string;
  ratingStar: number;
  sellerCommissionRate: number;
  shopeeCommissionRate: number;
  priceDiscountRate: number;
  periodEndTime: number;
  shopId: string;
  shopType: number[];
};

type SearchInput = {
  keyword?: string;
  categoryId?: number;
  page?: number;
  limit?: number;
  sort?: "relevance" | "sales" | "rating" | "commission" | "commission_rate" | "catalog";
};

const query = `query ProductOffers(
  $keyword: String,
  $productCatId: Int,
  $sortType: Int,
  $page: Int,
  $limit: Int
) {
  productOfferV2(
    keyword: $keyword,
    productCatId: $productCatId,
    sortType: $sortType,
    page: $page,
    limit: $limit
  ) {
    nodes {
      itemId
      commissionRate
      sellerCommissionRate
      shopeeCommissionRate
      commission
      sales
      priceMax
      priceMin
      productCatIds
      ratingStar
      priceDiscountRate
      imageUrl
      productName
      shopId
      shopName
      shopType
      productLink
      offerLink
      periodStartTime
      periodEndTime
    }
    pageInfo {
      page
      limit
      hasNextPage
    }
  }
}`;

function signBody(body: string, timestamp: number) {
  const appId = process.env.SHOPEE_APP_ID;
  const secret = process.env.SHOPEE_SECRET;
  if (!appId || !secret) throw new Error("Credenciais da Shopee não configuradas no servidor.");
  const signature = crypto.createHash("sha256")
    .update(appId + timestamp + body + secret, "utf8")
    .digest("hex");
  return `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`;
}

export async function searchShopeeProducts(input: SearchInput) {
  const appId = process.env.SHOPEE_APP_ID;
  const secret = process.env.SHOPEE_SECRET;
  if (!appId || !secret) throw new Error("Configure SHOPEE_APP_ID e SHOPEE_SECRET no ambiente do servidor.");

  const sortType = input.sort === "sales" ? 2 : input.sort === "commission" ? 5 : (input.keyword || input.sort === "catalog" ? 1 : undefined);
  const variables = {
    ...(input.keyword ? { keyword: input.keyword } : {}),
    ...(input.categoryId ? { productCatId: input.categoryId } : {}),
    ...(sortType !== undefined ? { sortType } : {}),
    page: Math.max(1, input.page || 1),
    limit: Math.min(50, Math.max(1, input.limit || 20))
  };
  const body = JSON.stringify({ query, variables });
  const timestamp = Math.floor(Date.now() / 1000);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": signBody(body, timestamp)
    },
    body,
    signal: AbortSignal.timeout(30000)
  });

  if (!response.ok) throw new Error(`Shopee API respondeu HTTP ${response.status}.`);
  const json = await response.json() as any;
  if (json.errors?.length) {
    const errors = json.errors.map((error: any) => ({
      message: String(error?.message || "Erro GraphQL sem mensagem"),
      code: error?.extensions?.code ?? null,
      detail: error?.extensions?.message ?? null,
      path: error?.path ?? null,
      requestId: error?.extensions?.requestId ?? error?.extensions?.request_id ?? null
    }));
    const requestId = response.headers.get("x-request-id")
      || response.headers.get("x-shopee-request-id")
      || errors.find((error: any) => error.requestId)?.requestId
      || null;
    console.error("[Shopee GraphQL] request failed", JSON.stringify({
      page: variables.page,
      limit: variables.limit,
      hasKeyword: Boolean(input.keyword),
      hasCategory: Boolean(input.categoryId),
      errors,
      requestId
    }));
    const message = errors.map((error: any) => error.message).join("; ");
    throw new Error(`Erro Shopee GraphQL: ${message}`);
  }
  const result = json.data?.productOfferV2;
  if (!result) throw new Error("A Shopee não retornou productOfferV2. Verifique o acesso e o schema no Open API Explorer.");

  const products: ShopeeProduct[] = (result.nodes || []).map((p: any) => ({
    itemId: String(p.itemId ?? ""),
    productName: String(p.productName ?? ""),
    imageUrl: String(p.imageUrl ?? ""),
    priceMin: Number(p.priceMin ?? 0),
    priceMax: Number(p.priceMax ?? 0),
    commissionRate: Number(p.commissionRate ?? 0),
    commission: Number(p.commission ?? 0),
    sales: Number(p.sales ?? 0),
    productLink: String(p.productLink ?? ""),
    offerLink: String(p.offerLink ?? ""),
    periodStartTime: Number(p.periodStartTime ?? 0),
    productCatIds: Array.isArray(p.productCatIds) ? p.productCatIds.map(Number) : [],
    shopName: String(p.shopName ?? ""),
    ratingStar: Number(p.ratingStar ?? 0),
    sellerCommissionRate: Number(p.sellerCommissionRate ?? 0),
    shopeeCommissionRate: Number(p.shopeeCommissionRate ?? 0),
    priceDiscountRate: Number(p.priceDiscountRate ?? 0),
    periodEndTime: Number(p.periodEndTime ?? 0),
    shopId: String(p.shopId ?? ""),
    shopType: Array.isArray(p.shopType) ? p.shopType.map(Number) : []
  }));

  return {
    products,
    pageInfo: result.pageInfo ?? { page: variables.page, limit: variables.limit, hasNextPage: false }
  };
}
