import crypto from "node:crypto";

const endpoint = process.env.SHOPEE_API_URL || "https://open-api.affiliate.shopee.com.br/graphql";

function buildConversionQuery(input: { purchaseTimeStart: number; purchaseTimeEnd: number; limit: number; scrollId: string }) {
  const start = Math.trunc(input.purchaseTimeStart);
  const end = Math.trunc(input.purchaseTimeEnd);
  const limit = Math.trunc(input.limit);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || !Number.isSafeInteger(limit)) {
    throw new Error("Parâmetros inválidos para conversionReport.");
  }
  return `{
    conversionReport(
      purchaseTimeStart: ${start},
      purchaseTimeEnd: ${end},
      conversionStatus: ALL,
      categoryType: ALL,
      orderStatus: ALL,
      buyerType: ALL,
      productType: ALL,
      fraudStatus: ALL,
      device: ALL,
      limit: ${limit},
      scrollId: ${JSON.stringify(input.scrollId)}
    ) {
      nodes {
        purchaseTime
        clickTime
        conversionId
        orders {
          orderId
          orderStatus
          items {
            shopId
            shopName
            completeTime
            itemId
            itemName
            itemPrice
            actualAmount
            qty
            imageUrl
            displayItemStatus
            fraudStatus
            channelType
            globalCategoryLv1Name
            globalCategoryLv2Name
            globalCategoryLv3Name
          }
        }
      }
      pageInfo { page limit hasNextPage scrollId }
    }
  }`;
}

function authorization(body: string, timestamp: number) {
  const appId = process.env.SHOPEE_APP_ID;
  const secret = process.env.SHOPEE_SECRET;
  if (!appId || !secret) throw new Error("Credenciais da Shopee não configuradas no servidor.");
  const signature = crypto.createHash("sha256").update(appId + timestamp + body + secret, "utf8").digest("hex");
  return `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`;
}

export async function getConversionReport(input: {
  purchaseTimeStart: number;
  purchaseTimeEnd: number;
  limit?: number;
  scrollId?: string;
  timeoutMs?: number;
}) {
  const params = {
    purchaseTimeStart: input.purchaseTimeStart,
    purchaseTimeEnd: input.purchaseTimeEnd,
    limit: Math.min(500, Math.max(1, input.limit || 100)),
    scrollId: input.scrollId ?? ""
  };
  const query = buildConversionQuery(params);
  const body = JSON.stringify({ query });
  const timestamp = Math.floor(Date.now() / 1000);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: authorization(body, timestamp) },
    body,
    signal: AbortSignal.timeout(Math.max(1000, Math.min(30000, input.timeoutMs || 30000)))
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("[conversionReport] HTTP error", JSON.stringify({
      status: response.status,
      detail: detail.slice(0, 2000),
      params: { purchaseTimeStart: params.purchaseTimeStart, purchaseTimeEnd: params.purchaseTimeEnd, limit: params.limit, hasScrollId: Boolean(input.scrollId) }
    }));
    throw new Error(`Shopee API respondeu HTTP ${response.status}: ${detail.slice(0, 500) || "sem detalhes"}`);
  }
  const payload = await response.json() as any;
  if (payload.errors?.length) {
    const details = payload.errors.map((e: any) => ({
      message: String(e.message || "Erro GraphQL"),
      path: e.path,
      extensions: e.extensions
    }));
    console.error("[conversionReport] GraphQL errors", JSON.stringify({
      errors: details,
      params: { purchaseTimeStart: params.purchaseTimeStart, purchaseTimeEnd: params.purchaseTimeEnd, limit: params.limit, hasScrollId: Boolean(input.scrollId) }
    }));
    throw new Error(details.map((e: any) => [
      e.message,
      e.path ? `path=${JSON.stringify(e.path)}` : "",
      e.extensions ? `details=${JSON.stringify(e.extensions)}` : ""
    ].filter(Boolean).join(" | ")).join("; "));
  }
  const report = payload.data?.conversionReport;
  if (!report) throw new Error("A Shopee não retornou conversionReport. Verifique o schema e as permissões no Open API Explorer.");
  return report;
}
