import { useMemo, useState } from "react";

type Product = {
  itemId: string; productName: string; imageUrl: string;
  priceMin: number; priceMax: number; commissionRate: number;
  commission: number; sales: number; productLink: string; offerLink: string;
  periodStartTime: number; shopName: string; ratingStar: number;
};

const money = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const percent = (n: number) => {
  const value = n <= 1 ? n * 100 : n;
  return `${Number(value.toFixed(2)).toLocaleString("pt-BR")}%`;
};

export default function App() {
  const [keyword, setKeyword] = useState("");
  const [minRate, setMinRate] = useState("");
  const [minCommission, setMinCommission] = useState("");
  const [minSales, setMinSales] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [sort, setSort] = useState("relevance");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Product[]>(() => {
    try { return JSON.parse(localStorage.getItem("garimpador:selected") || "[]"); } catch { return []; }
  });
  const selectedIds = useMemo(() => new Set(selected.map(p => p.itemId)), [selected]);

  function toggle(product: Product) {
    const next = selectedIds.has(product.itemId)
      ? selected.filter(p => p.itemId !== product.itemId)
      : [...selected, product];
    setSelected(next);
    localStorage.setItem("garimpador:selected", JSON.stringify(next));
  }

  function exportSelected() {
    if (!selected.length) return;
    const headers = ["Produto", "Loja", "Preço mínimo (R$)", "Preço máximo (R$)", "Comissão (R$)", "Comissão (%)", "Vendas", "Link afiliado"];
    const safeCell = (value: string | number) => {
      let text = String(value ?? "");
      if (/^[=+@\\-\\t\\r]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const rows = selected.map(p => [
      p.productName, p.shopName, p.priceMin.toFixed(2).replace(".", ","),
      p.priceMax.toFixed(2).replace(".", ","), p.commission.toFixed(2).replace(".", ","),
      (p.commissionRate <= 1 ? p.commissionRate * 100 : p.commissionRate).toFixed(2).replace(".", ","),
      p.sales, p.offerLink || p.productLink
    ]);
    const csv = "\\uFEFF" + [headers, ...rows].map(row => row.map(safeCell).join(";")).join("\\r\\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `minha-garimpagem-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function search(nextPage = 1) {
    setLoading(true); setError(""); setPage(nextPage);
    const params = new URLSearchParams({
      keyword, sort, page: String(nextPage), limit: "30",
      ...(minRate ? { minRate } : {}),
      ...(minCommission ? { minCommission } : {}),
      ...(minSales ? { minSales } : {}),
      ...(categoryId ? { categoryId } : {})
    });
    try {
      const response = await fetch(`/api/products?${params}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível consultar a Shopee.");
      setProducts(data.products || []);
      if (!data.products?.length) setError("Nenhum produto retornado com esses critérios. Tente ajustar os filtros.");
    } catch (e) {
      setProducts([]);
      setError(e instanceof Error ? e.message : "Falha na pesquisa.");
    } finally { setLoading(false); }
  }

  return <main className="shell">
    <header className="topbar">
      <div className="brand"><span className="brand-icon">S</span><div><strong>Garimpador Shopee</strong><small>Encontre produtos para seus próximos vídeos</small></div></div>
      <div className="saved-count">♥ {selected.length} selecionados</div>
    </header>

    <section className="hero">
      <div><span className="eyebrow">CENTRAL DE GARIMPAGEM</span><h1>Encontre seu próximo<br/><em>produto campeão.</em></h1>
      <p>Pesquise ofertas, compare comissões e salve os produtos que deseja divulgar na Shopee Vídeos.</p></div>
      <div className="hero-mark">✦</div>
    </section>

    <section className="panel filters">
      <div className="section-heading"><div><h2>Pesquisar produtos</h2><p>Combine palavra-chave e filtros para refinar os resultados.</p></div></div>
      <form onSubmit={e => { e.preventDefault(); search(1); }}>
        <label className="search-label">Palavra-chave
          <input value={keyword} onChange={e => setKeyword(e.target.value)} placeholder="Ex.: organizador de cozinha, skincare, pet..." />
        </label>
        <div className="filter-grid">
          <label>Comissão mínima (%)<input type="number" min="0" step="0.1" value={minRate} onChange={e => setMinRate(e.target.value)} placeholder="Ex.: 10"/></label>
          <label>Comissão mínima (R$)<input type="number" min="0" step="0.01" value={minCommission} onChange={e => setMinCommission(e.target.value)} placeholder="Ex.: 5,00"/></label>
          <label>Vendas mínimas<input type="number" min="0" step="1" value={minSales} onChange={e => setMinSales(e.target.value)} placeholder="Ex.: 100"/></label>
          <label>ID da categoria<input type="number" min="1" value={categoryId} onChange={e => setCategoryId(e.target.value)} placeholder="ID fornecido pela Shopee"/></label>
        </div>
        <div className="form-footer"><label className="sort-label">Ordenar por
          <select value={sort} onChange={e => setSort(e.target.value)}><option value="relevance">Relevância (Shopee)</option><option value="sales">Mais vendidos</option><option value="commission">Maior comissão</option></select>
        </label><button className="primary" disabled={loading}>{loading ? "Pesquisando..." : "⌕  Buscar produtos"}</button></div>
      </form>
      <p className="hint">A comissão e as vendas são estimativas/indicadores retornados pela Shopee e podem mudar.</p>
    </section>

    {error && <div className="notice">{error}</div>}
    <section className="results-head"><div><h2>Resultados da pesquisa</h2><p>{products.length} produto(s) nesta página</p></div>{products.length > 0 && <div className="pagination"><button onClick={() => search(Math.max(1,page-1))} disabled={page<=1 || loading}>‹</button><span>Página {page}</span><button onClick={() => search(page+1)} disabled={loading}>›</button></div>}</section>
    <section className="product-grid">
      {products.map(p => <article className="product-card" key={p.itemId}>
        <div className="product-image">{p.imageUrl ? <img src={p.imageUrl} alt={p.productName} loading="lazy"/> : <span>Sem imagem</span>}<button className={selectedIds.has(p.itemId) ? "heart active" : "heart"} onClick={() => toggle(p)} aria-label="Selecionar produto">{selectedIds.has(p.itemId) ? "♥" : "♡"}</button></div>
        <div className="product-info"><small>{p.shopName || "Oferta Shopee"}</small><h3>{p.productName}</h3>
          <div className="price">{p.priceMin === p.priceMax ? money(p.priceMin) : `${money(p.priceMin)} – ${money(p.priceMax)}`}</div>
          <div className="metrics"><div><small>Comissão</small><b>{money(p.commission)}</b><span>{percent(p.commissionRate)}</span></div><div><small>Vendas</small><b>{p.sales.toLocaleString("pt-BR")}</b></div></div>
          <div className="card-actions"><button className="save" onClick={() => toggle(p)}>{selectedIds.has(p.itemId) ? "Remover" : "Selecionar"}</button><a href={p.offerLink || p.productLink} target="_blank" rel="noreferrer">Ver na Shopee ↗</a></div>
        </div>
      </article>)}
    </section>

    <section className="panel saved-panel"><div className="section-heading"><div><h2>Minha garimpagem</h2><p>Produtos selecionados ficam salvos neste navegador.</p></div><div className="form-footer"><span className="saved-count">{selected.length} itens</span><button className="primary" onClick={exportSelected} disabled={selected.length === 0}>⇩  Exportar para Excel</button></div></div>
      {selected.length === 0 ? <div className="empty">♡<p>Você ainda não selecionou produtos.</p></div> : <div className="saved-list">{selected.map(p => <div className="saved-row" key={p.itemId}><span>{p.productName}</span><b>{money(p.commission)}</b><button onClick={() => toggle(p)}>Remover</button></div>)}</div>}
    </section>
    <footer>Garimpador Shopee · Ferramenta independente para organização de ofertas de afiliados.</footer>
  </main>;
}
