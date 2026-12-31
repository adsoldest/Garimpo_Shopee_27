import { useEffect, useMemo, useState, type FormEvent } from "react";
import logo from "./public/Logo.png";

type CategoryOption = { id: number; name: string; depth: number; path: string };

type Shop = { shopId: string; shopName: string; productCount: number; examples: string[] };

type Product = {
  itemId: string; productName: string; imageUrl: string;
  priceMin: number; priceMax: number; commissionRate: number;
  commission: number; sales: number; productLink: string; offerLink: string;
  periodStartTime: number; shopName: string; ratingStar: number; productCatIds?: number[];
};

const money = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const shopInitials = (name: string) => {
  const words = name.trim().split(/\\s+/).filter(Boolean);
  if (!words.length) return "LO";
  return (words.length > 1 ? words.slice(0, 2).map(word => word[0]).join("") : words[0].slice(0, 2)).toLocaleUpperCase("pt-BR");
};
const percent = (n: number) => {
  const value = n <= 1 ? n * 100 : n;
  return `${Number(value.toFixed(2)).toLocaleString("pt-BR")}%`;
};

export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">(() => localStorage.getItem("garimpador:theme") === "dark" ? "dark" : "light");
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("garimpador:theme", theme);
  }, [theme]);
  type SalesProduct = { itemId: string; productName: string; imageUrl: string; shopName: string; units: number; completedUnits: number; grossSales: number; orderCount: number; lastPurchaseTime: number; channels: string[]; statuses: string[] };
  const [salesPeriod, setSalesPeriod] = useState("week");
  const [salesRanking, setSalesRanking] = useState("top");
  const [salesProducts, setSalesProducts] = useState<SalesProduct[]>([]);
  const [salesLoading, setSalesLoading] = useState(false);
  const [salesError, setSalesError] = useState("");
  const [salesNote, setSalesNote] = useState("");
  type BestSeller = Product;
  const [bestProducts, setBestProducts] = useState<BestSeller[]>([]);
  const [bestLoading, setBestLoading] = useState(false);
  const [bestError, setBestError] = useState("");
  const [bestMinSales, setBestMinSales] = useState("100");
  const [bestMinRate, setBestMinRate] = useState("");
  const [bestMinCommission, setBestMinCommission] = useState("");
  const [bestMinPrice, setBestMinPrice] = useState("");
  const [bestCategoryId, setBestCategoryId] = useState("");
  const [bestCategorySearch, setBestCategorySearch] = useState("");
  const [bestKeyword, setBestKeyword] = useState("");
  const [bestMaxPrice, setBestMaxPrice] = useState("");
  const [bestPages, setBestPages] = useState("5");
  const [keyword, setKeyword] = useState("");
  const [shopKeyword, setShopKeyword] = useState("");
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopsLoading, setShopsLoading] = useState(false);
  const [shopsError, setShopsError] = useState("");
  const [shopPage, setShopPage] = useState(1);
  const [shopHasNextPage, setShopHasNextPage] = useState(false);
  const [subId, setSubId] = useState(() => localStorage.getItem("garimpador:subId") || "");
  const [copiedLink, setCopiedLink] = useState("");
  useEffect(() => { localStorage.setItem("garimpador:subId", subId.trim()); }, [subId]);
  async function copyLink(link: string, key: string) {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(key);
      window.setTimeout(() => setCopiedLink(current => current === key ? "" : current), 1800);
    } catch {
      setError("Não foi possível copiar automaticamente. Abra o link e copie o endereço.");
    }
  }
  function shopLink(shop: Shop) { return `https://shopee.com.br/shop/${encodeURIComponent(shop.shopId)}`; }
  function affiliateLink(product: Product) {
    const link = product.offerLink || product.productLink;
    if (!subId.trim() || !link) return link;
    try {
      const url = new URL(link);
      url.searchParams.set("sub_id", subId.trim());
      return url.toString();
    } catch {
      return link;
    }
  }
  const [minRate, setMinRate] = useState("");
  const [minCommission, setMinCommission] = useState("");
  const [minSales, setMinSales] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  function categoryPath(product: Product) {
    const ids = Array.isArray(product.productCatIds) ? product.productCatIds : [];
    for (let index = ids.length - 1; index >= 0; index--) {
      const match = categories.find(category => category.id === Number(ids[index]));
      if (match) return match.path;
    }
    return "Categoria não informada";
  }
  useEffect(() => {
    let active = true;
    fetch("/api/categories").then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar as categorias.");
      if (active) setCategories(data.categories || []);
    }).catch(error => {
      if (active) setCategoriesError(error instanceof Error ? error.message : "Falha ao carregar categorias.");
    }).finally(() => { if (active) setCategoriesLoading(false); });
    return () => { active = false; };
  }, []);
  const [sort, setSort] = useState("relevance");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Product[]>(() => {
    try { return JSON.parse(localStorage.getItem("garimpador:selected") || "[]"); } catch { return []; }
  });
  const selectedIds = useMemo(() => new Set(selected.map(p => p.itemId)), [selected]);
  const [lists, setLists] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("garimpador:lists") || "[]"); } catch { return []; }
  });
  const [assignments, setAssignments] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem("garimpador:assignments") || "{}"); } catch { return {}; }
  });
  const [newListName, setNewListName] = useState("");
  const [activeList, setActiveList] = useState("Todas");
  const [editingList, setEditingList] = useState("");
  const [editListName, setEditListName] = useState("");

  function toggle(product: Product) {
    const next = selectedIds.has(product.itemId)
      ? selected.filter(p => p.itemId !== product.itemId)
      : [...selected, product];
    setSelected(next);
    localStorage.setItem("garimpador:selected", JSON.stringify(next));
  }

  function createList(event: FormEvent) {
    event.preventDefault();
    const name = newListName.trim();
    if (!name) return;
    if (lists.some(list => list.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) {
      setError("Já existe uma lista com esse nome.");
      return;
    }
    const next = [...lists, name];
    setLists(next);
    localStorage.setItem("garimpador:lists", JSON.stringify(next));
    setNewListName("");
    setError("");
  }

  function startEditingList(listName: string) {
    setEditingList(listName);
    setEditListName(listName);
    setError("");
  }

  function renameList(event: FormEvent) {
    event.preventDefault();
    const nextName = editListName.trim();
    if (!editingList || !nextName) return;
    if (lists.some(list => list !== editingList && list.toLocaleLowerCase("pt-BR") === nextName.toLocaleLowerCase("pt-BR"))) {
      setError("Já existe uma lista com esse nome.");
      return;
    }
    const nextLists = lists.map(list => list === editingList ? nextName : list);
    const nextAssignments = Object.fromEntries(Object.entries(assignments).map(([itemId, listName]) => [itemId, listName === editingList ? nextName : listName]));
    setLists(nextLists);
    setAssignments(nextAssignments);
    localStorage.setItem("garimpador:lists", JSON.stringify(nextLists));
    localStorage.setItem("garimpador:assignments", JSON.stringify(nextAssignments));
    if (activeList === editingList) setActiveList(nextName);
    setEditingList("");
    setEditListName("");
    setError("");
  }

  function deleteList(listName: string) {
    if (!window.confirm(`Excluir a lista "${listName}"? Os produtos permanecerão em Minha garimpagem e voltarão para "Sem lista".`)) return;
    const nextLists = lists.filter(list => list !== listName);
    const nextAssignments = Object.fromEntries(Object.entries(assignments).filter(([, assignedList]) => assignedList !== listName));
    setLists(nextLists);
    setAssignments(nextAssignments);
    localStorage.setItem("garimpador:lists", JSON.stringify(nextLists));
    localStorage.setItem("garimpador:assignments", JSON.stringify(nextAssignments));
    if (activeList === listName) setActiveList("Todas");
    if (editingList === listName) { setEditingList(""); setEditListName(""); }
    setError("");
  }

  function assignToList(itemId: string, listName: string) {
    const next = { ...assignments };
    if (listName) next[itemId] = listName;
    else delete next[itemId];
    setAssignments(next);
    localStorage.setItem("garimpador:assignments", JSON.stringify(next));
  }

  function exportSelected() {
    if (!selected.length) return;
    const headers = ["Produto", "Loja", "Lista", "Preço mínimo (R$)", "Preço máximo (R$)", "Comissão (R$)", "Comissão (%)", "Vendas", "Link afiliado"];
    const safeCell = (value: string | number) => {
      let text = String(value ?? "");
      if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const rows = selected.map(p => [
      p.productName, p.shopName, assignments[p.itemId] || "Sem lista", p.priceMin.toFixed(2).replace(".", ","),
      p.priceMax.toFixed(2).replace(".", ","), p.commission.toFixed(2).replace(".", ","),
      (p.commissionRate <= 1 ? p.commissionRate * 100 : p.commissionRate).toFixed(2).replace(".", ","),
      p.sales, p.offerLink || p.productLink
    ]);
    const csv = "\uFEFF" + [headers, ...rows].map(row => row.map(safeCell).join(";")).join("\r\n");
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


  async function searchShops(nextPage = 1) {
    const term = shopKeyword.trim();
    if (term.length < 2) { setShopsError("Digite ao menos 2 caracteres para pesquisar lojas."); return; }
    setShopsLoading(true); setShopsError("");
    try {
      const params = new URLSearchParams({ keyword: term, page: String(nextPage) });
      const response = await fetch("/api/shops?" + params.toString());
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível pesquisar lojas.");
      const incoming: Shop[] = data.shops || [];
      setShops(current => {
        const base = nextPage === 1 ? [] : current;
        const merged = new Map(base.map(shop => [shop.shopId, shop]));
        for (const shop of incoming) {
          const existing = merged.get(shop.shopId);
          merged.set(shop.shopId, existing ? { ...existing, productCount: existing.productCount + shop.productCount, examples: [...new Set([...existing.examples, ...shop.examples])].slice(0, 3) } : shop);
        }
        return Array.from(merged.values()).sort((a, b) => b.productCount - a.productCount);
      });
      setShopPage(nextPage); setShopHasNextPage(Boolean(data.pageInfo?.hasNextPage));
      if (!incoming.length && nextPage === 1) setShopsError("Nenhuma loja identificada nos produtos retornados para esse termo. Tente outra palavra.");
    } catch (e) { if (nextPage === 1) setShops([]); setShopsError(e instanceof Error ? e.message : "Falha na pesquisa de lojas."); }
    finally { setShopsLoading(false); }
  }
  async function searchSales() {
    setSalesLoading(true); setSalesError(""); setSalesNote("");
    const now = new Date(); const end = Math.floor(now.getTime() / 1000);
    const startDate = new Date(now);
    if (salesPeriod === "day") startDate.setHours(0, 0, 0, 0);
    else if (salesPeriod === "week") { startDate.setDate(startDate.getDate() - 6); startDate.setHours(0, 0, 0, 0); }
    else { startDate.setDate(1); startDate.setHours(0, 0, 0, 0); }
    try {
      const params = new URLSearchParams({ start: String(Math.floor(startDate.getTime() / 1000)), end: String(end), limit: "500" });
      const response = await fetch("/api/conversions?" + params.toString()); const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível consultar as conversões.");
      const rows: SalesProduct[] = data.products || [];
      rows.sort((a, b) => salesRanking === "top" ? b.units - a.units : a.units - b.units);
      setSalesProducts(rows); setSalesNote(data.note || "");
      if (!rows.length) setSalesError("Nenhuma conversão encontrada nesse período.");
      else if (data.complete === false) setSalesError("A consulta atingiu o limite seguro de páginas/tempo. Este ranking é parcial e não deve ser tratado como classificação completa; tente novamente mais tarde.");
    } catch (e) { setSalesProducts([]); setSalesError(e instanceof Error ? e.message : "Falha ao consultar vendas."); }
    finally { setSalesLoading(false); }
  }
  async function searchBestSellers() {
    setBestLoading(true); setBestError(""); setBestProducts([]);
    try {
      const params = new URLSearchParams({ pages: bestPages, minSales: bestMinSales || "0", minRate: bestMinRate || "0", minCommission: bestMinCommission || "0", minPrice: bestMinPrice || "0", maxPrice: bestMaxPrice || "0", ...(bestCategoryId ? { categoryId: bestCategoryId } : {}), ...(bestKeyword.trim() ? { keyword: bestKeyword.trim() } : {}) });
      const response = await fetch(`/api/best-sellers?${params}`); const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível consultar os mais vendidos.");
      setBestProducts(data.products || []);
      if (!data.products?.length) setBestError("Nenhum produto encontrado com esses filtros. Tente ampliar a busca.");
      if (data.hasNextPage) setBestError(current => current ? current : "Amostra parcial: aumente o número de páginas para ampliar a consulta.");
    } catch (e) { setBestError(e instanceof Error ? e.message : "Falha na consulta."); }
    finally { setBestLoading(false); }
  }

  async function search(nextPage: number) {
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
      <div className="brand"><img className="brand-logo" src={logo} alt="Logo do Garimpador Shopee" /><div><strong>Garimpador Shopee</strong><small>Encontre produtos para seus próximos vídeos</small></div></div>
      <div className="topbar-actions"><button className="theme-toggle" type="button" onClick={() => setTheme(current => current === "light" ? "dark" : "light")} aria-label={theme === "light" ? "Ativar tema escuro" : "Ativar tema claro"} title={theme === "light" ? "Ativar tema escuro" : "Ativar tema claro"}>{theme === "light" ? "☾" : "☀"} <span>{theme === "light" ? "Modo escuro" : "Modo claro"}</span></button><div className="saved-count">♥ {selected.length} selecionados</div></div>
    </header>

    <section className="hero">
      <div><span className="eyebrow">CENTRAL DE GARIMPAGEM</span><h1>Encontre seu próximo<br/><em>produto campeão.</em></h1>
      <p>Pesquise ofertas, compare comissões e salve os produtos que deseja divulgar na Shopee Vídeos.</p></div>
      <div className="hero-mark">✦</div>
    </section>


    <section className="panel subid-panel">
      <div className="section-heading"><div><h2>Identificação do afiliado</h2><p>Informe um Sub_id para acompanhar a origem dos acessos e conversões dos seus links.</p></div></div>
      <label className="search-label">Sub_id
        <input value={subId} onChange={e => setSubId(e.target.value)} placeholder="Ex.: videos_soraya_dezembro" autoComplete="off" />
      </label>
      <p className="hint">Este identificador será aplicado aos links de todos os produtos, inclusive em Minha garimpagem. Deixe em branco para usar os links originais.</p>
    </section>

    <section className="panel shop-search-panel">
      <div className="section-heading"><div><h2>Pesquisar lojas</h2><p>Encontre lojas relacionadas a uma palavra-chave, agrupando os produtos retornados pela Shopee.</p></div></div>
      <form className="shop-search-form" onSubmit={e => { e.preventDefault(); searchShops(1); }}>
        <label className="search-label">Nome da loja, marca ou segmento<input value={shopKeyword} onChange={e => setShopKeyword(e.target.value)} placeholder="Ex.: beleza, pet, decoração, Xiaomi..." /></label>
        <button className="primary" disabled={shopsLoading || shopKeyword.trim().length < 2}>{shopsLoading ? "Pesquisando..." : "⌕  Pesquisar lojas"}</button>
      </form>
      <p className="hint">As lojas são identificadas a partir dos produtos encontrados. Esta busca não representa todo o cadastro de lojas da Shopee; a quantidade indica produtos retornados nesta consulta.</p>
      {shopsError && <div className="notice">{shopsError}</div>}
      {shops.length > 0 && <div className="shop-results"><div className="shop-results-heading"><strong>{shops.length} loja(s) identificada(s)</strong><span>Página consultada: {shopPage}</span></div>
        {shops.map(shop => <article className="shop-card" key={shop.shopId}><div className="shop-avatar" aria-hidden="true">{shopInitials(shop.shopName)}</div><div className="shop-details"><h3>{shop.shopName}</h3><small>ID: {shop.shopId} · {shop.productCount} produto(s) encontrados</small>{shop.examples.length > 0 && <p>Exemplos: {shop.examples.join(" · ")}</p>}</div><div className="shop-actions"><a href={shopLink(shop)} target="_blank" rel="noreferrer">Ver na Shopee ↗</a><button type="button" className="copy-link" onClick={() => copyLink(shopLink(shop), `shop-${shop.shopId}`)} aria-label="Copiar link da loja" title="Copiar link da loja">{copiedLink === `shop-${shop.shopId}` ? "✓" : "🔗"}</button></div></article>)}
        {shopHasNextPage && <button className="secondary shop-more" onClick={() => searchShops(shopPage + 1)} disabled={shopsLoading}>{shopsLoading ? "Carregando..." : "Carregar mais lojas"}</button>}
      </div>}
    </section>
    <section className="panel sales-panel">
      <div className="section-heading"><div><h2>Produtos vendidos</h2><p>Analise as conversões atribuídas aos seus links de afiliado, com base na data da compra.</p></div></div>
      <div className="sales-controls">
        <label>Período<select value={salesPeriod} onChange={e => setSalesPeriod(e.target.value)}><option value="day">Hoje</option><option value="week">Últimos 7 dias</option><option value="month">Mês atual</option></select></label>
        <label>Ranking<select value={salesRanking} onChange={e => setSalesRanking(e.target.value)}><option value="top">Mais vendidos</option><option value="bottom">Menos vendidos</option></select></label>
        <button className="primary" onClick={searchSales} disabled={salesLoading}>{salesLoading ? "Consultando..." : "Consultar vendas"}</button>
      </div>
      <p className="hint">Os resultados representam apenas conversões atribuídas à sua conta de afiliado. O ranking considera unidades (qty) dos registros retornados.</p>
      {salesError && <div className="notice">{salesError}</div>}
      {salesProducts.length > 0 && <div className="sales-results">{salesProducts.map(product => <article className="sales-product" key={product.itemId}><div className="sales-image">{product.imageUrl && <img src={product.imageUrl} alt={product.productName} loading="lazy"/>}</div><div className="sales-product-info"><strong>{product.productName}</strong><small>{product.shopName} · ID {product.itemId}</small><div className="sales-metrics"><span><b>{product.units}</b> unidades</span><span><b>{product.completedUnits}</b> concluídas*</span></div><small>Última compra: {product.lastPurchaseTime ? new Date(product.lastPurchaseTime * 1000).toLocaleString("pt-BR") : "—"} · {product.orderCount} item(ns) em pedidos</small><small>Canais: {product.channels.join(", ") || "Não informado"} · Status: {product.statuses.join(", ") || "Não informado"}</small></div></article>)}</div>}
      {salesProducts.length > 0 && <p className="hint">* Concluídas = pedidos COMPLETED com fraude VERIFIED. O total de unidades inclui todos os status retornados.</p>}
    </section>
    <section className="panel best-sellers-panel">
      <div className="section-heading"><div><h2>Mais Vendidos na Shopee</h2><p>Ranking separado da pesquisa tradicional, usando o indicador de vendas informado pela Shopee.</p></div></div>
      <div className="filter-grid best-seller-filters">
        <label>Vendas mínimas<input type="number" min="0" value={bestMinSales} onChange={e => setBestMinSales(e.target.value)} placeholder="Ex.: 100"/></label>
        <label>Comissão mínima (%)<input type="number" min="0" step="0.1" value={bestMinRate} onChange={e => setBestMinRate(e.target.value)} placeholder="Ex.: 5"/></label>
        <label>Comissão mínima (R$)<input type="number" min="0" step="0.01" value={bestMinCommission} onChange={e => setBestMinCommission(e.target.value)} placeholder="Ex.: 5,00"/></label>
        <label>Preço mínimo (R$)<input type="number" min="0" step="0.01" value={bestMinPrice} onChange={e => setBestMinPrice(e.target.value)} placeholder="Ex.: 20"/></label>
        <label>Preço máximo (R$)<input type="number" min="0" step="0.01" value={bestMaxPrice} onChange={e => setBestMaxPrice(e.target.value)} placeholder="Sem limite"/></label>
        <label>Categoria<input list="best-category-options" value={bestCategorySearch} onChange={e => { const value = e.target.value; setBestCategorySearch(value); const match = categories.find(category => category.path.toLocaleLowerCase("pt-BR") === value.trim().toLocaleLowerCase("pt-BR")); setBestCategoryId(match ? String(match.id) : ""); }} disabled={categoriesLoading} placeholder={categoriesLoading ? "Carregando categorias..." : "Digite para buscar..."}/><datalist id="best-category-options">{categories.map(category => <option key={category.id} value={category.path}/>)}</datalist>{bestCategoryId && <button type="button" className="text-button" onClick={() => {setBestCategoryId("");setBestCategorySearch("");}}>Limpar categoria</button>}</label>
        <label>Palavra-chave<input value={bestKeyword} onChange={e => setBestKeyword(e.target.value)} placeholder="Ex.: organizador, skincare, pet..."/></label>
        <label>Páginas a consultar<select value={bestPages} onChange={e => setBestPages(e.target.value)}><option value="3">3 páginas</option><option value="5">5 páginas</option><option value="10">10 páginas</option></select></label>
        <label className="checkbox-filter"><span>Período de venda</span><span><input type="checkbox" checked={false} disabled aria-label="Ano atual indisponível"/> Ano atual</span><small>A API de ofertas não informa o período de apuração das vendas; filtro temporariamente indisponível.</small></label>
      </div>
      <button className="primary" onClick={searchBestSellers} disabled={bestLoading}>{bestLoading ? "Consultando catálogo..." : "Consultar mais vendidos"}</button>
      <p className="hint">A Shopee não informa o período de apuração desse indicador. O ranking ordena localmente os produtos recebidos; não representa necessariamente vendas de hoje, da semana ou do mês. A API pode repetir itens ou limitar páginas.</p>
      {bestError && <div className="notice">{bestError}</div>}
      {bestProducts.length > 0 && <><div className="shop-results-heading"><strong>{bestProducts.length} produtos únicos encontrados</strong></div><div className="product-grid">{bestProducts.map(p => <article className="product-card" key={p.itemId}><div className="product-image">{p.imageUrl ? <img src={p.imageUrl} alt={p.productName} loading="lazy"/> : <span>Sem imagem</span>}<button className={selectedIds.has(p.itemId) ? "heart active" : "heart"} onClick={() => toggle(p)} aria-label="Selecionar produto">{selectedIds.has(p.itemId) ? "♥" : "♡"}</button></div><div className="product-info"><small>{p.shopName || "Oferta Shopee"}</small><h3>{p.productName}</h3><div className="price">{p.priceMin === p.priceMax ? money(p.priceMin) : `${money(p.priceMin)} – ${money(p.priceMax)}`}</div><div className="metrics"><div><small>Vendas informadas</small><b>{p.sales.toLocaleString("pt-BR")}</b></div><div><small>Comissão</small><b>{money(p.commission)}</b><span>{percent(p.commissionRate)}</span></div></div><div className="card-actions"><button className="save" onClick={() => toggle(p)}>{selectedIds.has(p.itemId) ? "Remover" : "Selecionar"}</button><div className="link-actions"><a href={affiliateLink(p)} target="_blank" rel="noreferrer">Ver na Shopee ↗</a><button type="button" className="copy-link" onClick={() => copyLink(affiliateLink(p), `best-${p.itemId}`)} aria-label="Copiar link do produto">🔗</button></div></div></div></article>)}</div></>}
    </section>

    <section className="panel filters">
      <div className="section-heading"><div><h2>Pesquisar produtos</h2><p>Combine palavra-chave e filtros para refinar os resultados.</p></div></div>
      <form onSubmit={e => { e.preventDefault(); search(1); }}>
        <label className="search-label">Categoria
          <input
            list="category-options"
            value={categorySearch}
            onChange={e => {
              const value = e.target.value;
              setCategorySearch(value);
              const match = categories.find(category => category.path.toLocaleLowerCase("pt-BR") === value.trim().toLocaleLowerCase("pt-BR"));
              setCategoryId(match ? String(match.id) : "");
            }}
            disabled={categoriesLoading}
            placeholder={categoriesLoading ? "Carregando categorias..." : "Digite para buscar uma categoria..."}
            autoComplete="off"
          />
          <datalist id="category-options">
            <option value="Todas as categorias" />
            {categories.map(category => <option key={category.id} value={category.path} />)}
          </datalist>
          {categoryId && <button type="button" className="text-button" onClick={() => { setCategoryId(""); setCategorySearch(""); }}>Limpar categoria</button>}
        </label>
        {categoriesError && <p className="hint">Não foi possível carregar as categorias: {categoriesError}</p>}
        <label className="search-label">Palavra-chave
          <input value={keyword} onChange={e => setKeyword(e.target.value)} placeholder="Ex.: organizador de cozinha, skincare, pet..." />
        </label>
        <div className="filter-grid">
          <label>Comissão mínima (%)<input type="number" min="0" step="0.1" value={minRate} onChange={e => setMinRate(e.target.value)} placeholder="Ex.: 10"/></label>
          <label>Comissão mínima (R$)<input type="number" min="0" step="0.01" value={minCommission} onChange={e => setMinCommission(e.target.value)} placeholder="Ex.: 5,00"/></label>
          <label>Vendas mínimas<input type="number" min="0" step="1" value={minSales} onChange={e => setMinSales(e.target.value)} placeholder="Ex.: 100"/></label>
        </div>
        <div className="form-footer"><label className="sort-label">Ordenar por
          <select value={sort} onChange={e => setSort(e.target.value)}><option value="relevance">Relevância (Shopee)</option><option value="sales">Mais vendidos</option><option value="rating">Mais Avaliados (nota em estrelas)</option><option value="commission">Maior Comissão em R$</option><option value="commission_rate">Maior comissão em %</option></select>
        </label><button className="primary" disabled={loading}>{loading ? "Pesquisando..." : "⌕  Buscar produtos"}</button></div>
      </form>
      <p className="hint">A comissão e as vendas são estimativas/indicadores retornados pela Shopee e podem mudar.</p>
    </section>

    {error && <div className="notice">{error}</div>}
    <section className="results-head"><div><h2>Resultados da pesquisa</h2><p>{products.length} produto(s) nesta página</p></div>{products.length > 0 && <div className="pagination"><button onClick={() => search(Math.max(1,page-1))} disabled={page<=1 || loading}>‹</button><span>Página {page}</span><button onClick={() => search(page+1)} disabled={loading}>›</button></div>}</section>
    <section className="product-grid">
      {products.map(p => <article className="product-card" key={p.itemId}>
        <div className="product-image">{p.imageUrl ? <img src={p.imageUrl} alt={p.productName} loading="lazy"/> : <span>Sem imagem</span>}<button className={selectedIds.has(p.itemId) ? "heart active" : "heart"} onClick={() => toggle(p)} aria-label="Selecionar produto">{selectedIds.has(p.itemId) ? "♥" : "♡"}</button></div>
        <div className="product-info"><small>{p.shopName || "Oferta Shopee"}</small><h3>{p.productName}</h3><small className="product-category">{categoryPath(p)}</small><small className="product-rating">{p.ratingStar > 0 ? `★ ${p.ratingStar.toFixed(1).replace(".", ",")}/5` : "Sem avaliação"}</small>
          <div className="price">{p.priceMin === p.priceMax ? money(p.priceMin) : `${money(p.priceMin)} – ${money(p.priceMax)}`}</div>
          <div className="metrics"><div><small>Comissão</small><b>{money(p.commission)}</b><span>{percent(p.commissionRate)}</span></div><div><small>Vendas</small><b>{p.sales.toLocaleString("pt-BR")}</b></div></div>
          <div className="card-actions"><button className="save" onClick={() => toggle(p)}>{selectedIds.has(p.itemId) ? "Remover" : "Selecionar"}</button><div className="link-actions"><a href={affiliateLink(p)} target="_blank" rel="noreferrer">Ver na Shopee ↗</a><button type="button" className="copy-link" onClick={() => copyLink(affiliateLink(p), `product-${p.itemId}`)} aria-label="Copiar link do produto" title="Copiar link do produto">{copiedLink === `product-${p.itemId}` ? "✓" : "🔗"}</button></div></div>
        </div>
      </article>)}
    </section>

    <section className="panel saved-panel">
      <div className="section-heading"><div><h2>Minha garimpagem</h2><p>Organize os produtos selecionados em listas personalizadas.</p></div><div className="form-footer"><span className="saved-count">{selected.length} itens</span><button className="primary" onClick={exportSelected} disabled={selected.length === 0}>⇩  Exportar para Excel</button></div></div>
      <form className="list-tools" onSubmit={createList}>
        <label>Nova lista<input value={newListName} onChange={e => setNewListName(e.target.value)} placeholder="Ex.: Casa e decoração, Beleza, Pets..." /></label>
        <button className="save" type="submit" disabled={!newListName.trim()}>+ Criar lista</button>
        <label>Exibir<select value={activeList} onChange={e => setActiveList(e.target.value)}><option value="Todas">Todas as listas</option><option value="Sem lista">Sem lista</option>{lists.map(list => <option key={list} value={list}>{list}</option>)}</select></label>
      </form>
      {lists.length > 0 && <div className="list-management"><strong>Gerenciar listas</strong>{lists.map(list => <div className="managed-list" key={list}>{editingList === list ? <form className="rename-list-form" onSubmit={renameList}><input aria-label="Novo nome da lista" value={editListName} onChange={e => setEditListName(e.target.value)} autoFocus/><button className="save" type="submit" disabled={!editListName.trim()}>Salvar</button><button type="button" onClick={() => { setEditingList(""); setEditListName(""); }}>Cancelar</button></form> : <><span>{list}</span><button type="button" onClick={() => startEditingList(list)}>Editar</button><button type="button" className="delete-list" onClick={() => deleteList(list)}>Excluir</button></>}</div>)}</div>}
      {selected.length === 0 ? <div className="empty">♡<p>Você ainda não selecionou produtos.</p></div> : (
        <div className="saved-list">{selected.filter(p => activeList === "Todas" || (assignments[p.itemId] || "Sem lista") === activeList).map(p => <div className="saved-row" key={p.itemId}><span>{p.productName}</span><b>{money(p.commission)}</b><select aria-label={`Lista de ${p.productName}`} value={assignments[p.itemId] || ""} onChange={e => assignToList(p.itemId, e.target.value)}><option value="">Sem lista</option>{lists.map(list => <option key={list} value={list}>{list}</option>)}</select><div className="link-actions"><a href={affiliateLink(p)} target="_blank" rel="noreferrer">Ver na Shopee ↗</a><button type="button" className="copy-link" onClick={() => copyLink(affiliateLink(p), `saved-${p.itemId}`)} aria-label="Copiar link do produto" title="Copiar link do produto">{copiedLink === `saved-${p.itemId}` ? "✓" : "🔗"}</button></div><button onClick={() => toggle(p)}>Remover</button></div>)}
          {selected.filter(p => activeList === "Todas" || (assignments[p.itemId] || "Sem lista") === activeList).length === 0 && <p className="hint">Nenhum produto nesta lista.</p>}
        </div>
      )}
    </section>
    <footer>Garimpador Shopee · Ferramenta independente para organização de ofertas de afiliados.</footer>
  </main>;
}
