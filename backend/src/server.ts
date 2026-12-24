import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { searchShopeeProducts } from "./shopee.js";

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true, app: "garimpador-shopee" }));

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
