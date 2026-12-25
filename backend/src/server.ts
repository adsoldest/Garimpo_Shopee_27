import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { searchShopeeProducts } from "./shopee.js";

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true, app: "garimpador-shopee" }));

\n\nlet categoriesCache: { categories: Array<{ id: number; name: string; depth: number; path: string }>; expiresAt: number } | null = null;\n\napp.get("/api/categories", async (_req, res) => {\n  try {\n    if (categoriesCache && categoriesCache.expiresAt > Date.now()) {\n      return res.json({ categories: categoriesCache.categories });\n    }\n    const response = await fetch("https://seller.shopee.com.br/help/api/v3/global_category/list/", {\n      headers: { "Accept": "application/json", "User-Agent": "Mozilla/5.0 GarimpadorShopee/1.0" },\n      signal: AbortSignal.timeout(15000)\n    });\n    if (!response.ok) throw new Error(`Fonte de categorias respondeu HTTP ${response.status}.`);\n    const payload = await response.json() as any;\n    if (payload.code !== 0 || !Array.isArray(payload.data?.global_cats)) {\n      throw new Error("A Shopee retornou um formato de categorias inesperado.");\n    }\n    const byId = new Map<number, { id: number; name: string; depth: number; path: string }>();\n    for (const category of payload.data.global_cats) {\n      const nodes = Array.isArray(category.path) ? [...category.path] : [];\n      if (category.category_id && !nodes.some((node: any) => Number(node.category_id) === Number(category.category_id))) {\n        nodes.push({ category_id: category.category_id, category_name: category.category_name });\n      }\n      const names: string[] = [];\n      nodes.forEach((node: any, index: number) => {\n        const id = Number(node.category_id);\n        const name = String(node.category_name || "").trim();\n        if (!Number.isFinite(id) || !name) return;\n        names[index] = name;\n        const path = names.slice(0, index + 1).join(" › ");\n        if (!byId.has(id)) byId.set(id, { id, name, depth: index, path });\n      });\n    }\n    const categories = Array.from(byId.values()).sort((a, b) => a.path.localeCompare(b.path, "pt-BR"));\n    categoriesCache = { categories, expiresAt: Date.now() + 6 * 60 * 60 * 1000 };\n    res.json({ categories });\n  } catch (error) {\n    const message = error instanceof Error ? error.message : "Erro ao carregar categorias.";\n    res.status(502).json({ error: message });\n  }\n});\n\napp.get("/api/products", async (req, res) => {
  try {
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = req.query.limit ? Number(req.query.limit) : 20;
    const sort = ["relevance", "sales", "commission"].includes(String(req.query.sort))
      ? String(req.query.sort) as "relevance" | "sales" | "commission" : "relevance";
    const minRate = req.query.minRate !== undefined ? Number(req.query.minRate) / 100 : undefined;
    const minCommission = req.query.minCommission !== undefined ? Number(req.query.minCommission) : undefined;
    const minSales = req.query.minSales !== undefined ? Number(req.query.minSales) : undefined;

    const result = await searchShopeeProducts({
      keyword: String(req.query.keyword || ""),
      categoryId,
      page,
      limit,
      sort
    });

    const products = result.products.filter(p =>
      (minRate === undefined || p.commissionRate >= minRate) &&
      (minCommission === undefined || p.commission >= minCommission) &&
      (minSales === undefined || p.sales >= minSales)
    );
    res.json({ ...result, products, totalReturned: result.products.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado.";
    res.status(502).json({ error: message });
  }
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.resolve(__dirname, "../dist");
app.use(express.static(distPath));
app.get("*", (_req, res) => res.sendFile(path.join(distPath, "index.html")));

const port = Number(process.env.PORT || 3000);
app.listen(port, "0.0.0.0", () => {
  console.log(`Garimpador Shopee ativo na porta ${port}`);
});
