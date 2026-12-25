import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { searchShopeeProducts } from "./shopee.js";

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true, app: "garimpador-shopee" }));



let categoriesCache: { categories: Array<{ id: number; name: string; depth: number; path: string }>; expiresAt: number } | null = null;

app.get("/api/categories", async (_req, res) => {
  try {
    if (categoriesCache && categoriesCache.expiresAt > Date.now()) {
      return res.json({ categories: categoriesCache.categories });
    }
    const baseUrl = "https://seller.shopee.com.br/help/api/v3/global_category/list/";
    const pageSize = 100;
    const byId = new Map<number, { id: number; name: string; depth: number; path: string }>();
    let total = Number.POSITIVE_INFINITY;
    let loaded = 0;

    for (let page = 1; loaded < total; page++) {
      const response = await fetch(`${baseUrl}?page=${page}&size=${pageSize}`, {
        headers: { "Accept": "application/json", "User-Agent": "Mozilla/5.0 GarimpadorShopee/1.0" },
        signal: AbortSignal.timeout(20000)
      });
      if (!response.ok) throw new Error(`Fonte de categorias respondeu HTTP ${response.status} na página ${page}.`);
      const payload = await response.json() as any;
      if (payload.code !== 0 || !Array.isArray(payload.data?.global_cats)) {
        throw new Error("A Shopee retornou um formato de categorias inesperado.");
      }

      total = Number(payload.data.total || 0);
      const pageCategories = payload.data.global_cats;
      if (pageCategories.length === 0) break;
      loaded += pageCategories.length;

      for (const category of pageCategories) {
        const nodes = Array.isArray(category.path) ? [...category.path] : [];
        if (category.category_id && !nodes.some((node: any) => Number(node.category_id) === Number(category.category_id))) {
          nodes.push({ category_id: category.category_id, category_name: category.category_name });
        }
        const names: string[] = [];
        nodes.forEach((node: any, index: number) => {
          const id = Number(node.category_id);
          const name = String(node.category_name || "").trim();
          if (!Number.isFinite(id) || !name) return;
          names[index] = name;
          const path = names.slice(0, index + 1).join(" › ");
          if (!byId.has(id)) byId.set(id, { id, name, depth: index, path });
        });
      }

      if (pageCategories.length < pageSize) break;
    }
    if (byId.size === 0) throw new Error("A Shopee não retornou categorias.");
    const categories = Array.from(byId.values()).sort((a, b) => a.path.localeCompare(b.path, "pt-BR"));
    categoriesCache = { categories, expiresAt: Date.now() + 6 * 60 * 60 * 1000 };
    res.json({ categories });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao carregar categorias.";
    res.status(502).json({ error: message });
  }
});

app.get("/api/products", async (req, res) => {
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
