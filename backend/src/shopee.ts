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
  price: number;
  appExistRate: number;
  appNewRate: number;
  webExistRate: number;
  webNewRate: number;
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
  sort?: "recent" | "sales" | "commission";
};

const query = `{
  productOfferV2 {
    nodes {
      itemId
      commissionRate
      appExistRate
      appNewRate
      webExistRate
      webNewRate
      commission
      price
      sales
      imageUrl
      productName
      shopName
      productLink
      offerLink
      periodEndTime
      periodStartTime
      priceMin
      priceMax
      productCatIds
      ratingStar
      priceDiscountRate
      shopId
      shopType
      sellerCommissionRate
      shopeeCommissionRate
    }
    pageInfo {
      page
      limit
      hasNextPage
      scrollId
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

  // Use the exact no-argument productOfferV2 query validated in the user's Open API Explorer.
  // Keyword, category, thresholds and sorting are applied to the returned page until
  // argument names and cursor pagination are confirmed against the account schema.
  const body = JSON.stringify({ query });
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
    const message = json.errors.map((e: any) => e.message).join("; ");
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
    price: Number(p.price ?? 0),
    appExistRate: Number(p.appExistRate ?? 0),
    appNewRate: Number(p.appNewRate ?? 0),
    webExistRate: Number(p.webExistRate ?? 0),
    webNewRate: Number(p.webNewRate ?? 0),
    sellerCommissionRate: Number(p.sellerCommissionRate ?? 0),
    shopeeCommissionRate: Number(p.shopeeCommissionRate ?? 0),
    priceDiscountRate: Number(p.priceDiscountRate ?? 0),
    periodEndTime: Number(p.periodEndTime ?? 0),
    shopId: String(p.shopId ?? ""),
    shopType: Array.isArray(p.shopType) ? p.shopType.map(Number) : []
  }));

  const filtered = products.filter(p =>
    (!input.keyword || p.productName.toLowerCase().includes(input.keyword.toLowerCase())) &&
    (!input.categoryId || p.productCatIds.includes(input.categoryId))
  );
  if (input.sort === "recent") filtered.sort((a,b) => b.periodStartTime - a.periodStartTime);
  if (input.sort === "sales") filtered.sort((a,b) => b.sales - a.sales);
  if (input.sort === "commission") filtered.sort((a,b) => b.commission - a.commission);
  return {
    products: filtered,
    pageInfo: result.pageInfo ?? { page: input.page || 1, limit: input.limit || 20, hasNextPage: false }
  };
}
