import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  ArrowRight, ChevronDown, ChevronLeft, ChevronRight,
  Heart, MapPin, Menu, Search, ShieldCheck, ShoppingBag, ShoppingCart,
  Truck, UserRound, X, Instagram, Facebook, Youtube,
} from "lucide-react";
import mockup from "../photo/Boutique mode élégante Style by Caro.png";

type Product = { id: number; name: string; image: string; fileName: string };

const categories = [
  { name: "Robes", x: 64 }, { name: "Vestes", x: 196 },
  { name: "Tops", x: 327 }, { name: "Pantalons", x: 464 },
  { name: "Jupes", x: 595 }, { name: "Ensembles", x: 725 },
  { name: "Accessoires", x: 855 }, { name: "Chaussures", x: 983 },
  { name: "Promotions", x: 1112 },
];

const campaignImages = Object.entries(import.meta.glob<string>(
  "../photo/hero pour campgne/*.{webp,jpg,jpeg,png}",
  { eager: true, query: "?url", import: "default" }
)).sort(([a], [b]) => a.localeCompare(b, "fr", { numeric: true }))
 .map(([path, src]) => ({ src, name: path.split("/").pop() || "Campagne Style By Caro" }));

const products: Product[] = Object.entries(import.meta.glob<string>(
  "../photo/image pour catalogue/*.{webp,jpg,jpeg,png}",
  { eager: true, query: "?url", import: "default" }
)).sort(([a], [b]) => a.localeCompare(b, "fr", { numeric: true }))
 .map(([path, image], index) => ({
   id: index + 1,
   name: `Article ${String(index + 1).padStart(2, "0")}`,
   image,
   fileName: path.split("/").pop() || "",
 }));

function App() {
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<number[]>([]);
  const [cart, setCart] = useState<number[]>([]);
  const [panel, setPanel] = useState<"cart" | "favorites" | "account" | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState("");
  const [campaignIndex, setCampaignIndex] = useState(0);
  const toastTimer = useRef<number | null>(null);

  const spriteStyle = { "--mockup": `url("${mockup}")` } as CSSProperties;
  const visibleProducts = useMemo(() => products.filter((product) =>
    product.fileName.toLocaleLowerCase("fr").includes(query.toLocaleLowerCase("fr"))
  ), [query]);
  const cartProducts = cart.map((id) => products.find((product) => product.id === id)!).filter(Boolean);
  const favoriteProducts = favorites.map((id) => products.find((product) => product.id === id)!).filter(Boolean);
  const campaign = campaignImages[campaignIndex];

  useEffect(() => {
    if (campaignImages.length < 2) return;
    const timer = window.setInterval(() => {
      setCampaignIndex((current) => (current + 1) % campaignImages.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  const notify = (message: string) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => {
      setToast("");
      toastTimer.current = null;
    }, 2600);
  };

  const toggleFavorite = (id: number) => {
    const exists = favorites.includes(id);
    setFavorites((current) => exists ? current.filter((item) => item !== id) : [...current, id]);
    notify(exists ? "Article retiré des favoris" : "Article ajouté aux favoris");
  };

  const addToCart = (id: number) => {
    setCart((current) => [...current, id]);
    notify("Article ajouté au panier");
  };

  const openPanel = (name: "cart" | "favorites" | "account") => {
    setPanel(name);
    setMobileMenu(false);
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setMobileMenu(false);
  };

  const whatsappLink = (product?: Product) => {
    const message = product
      ? `Bonjour Style By Caro, je souhaite connaître le prix et la disponibilité de ${product.name}.`
      : "Bonjour Style By Caro, je souhaite passer une commande.";
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  };

  return (
    <div className="site" style={spriteStyle}>
      <div className="topbar">
        <div className="topbar-left">
          <span><MapPin size={18} fill="white" /> Bouaké, Côte d’Ivoire</span>
          <span><Truck size={21} /> Livraison partout en CI</span>
          <span><ShieldCheck size={21} /> Paiement sécurisé</span>
        </div>
        <div className="topbar-right">
          <div className="socials"><Facebook /><Instagram /><span className="tiktok">♪</span><Youtube /></div>
          <span className="top-slogan">Mode&nbsp; • &nbsp;Élégance&nbsp; • &nbsp;Confiance</span>
        </div>
      </div>

      <header className="main-header">
        <a className="brand-sprite" href="#accueil" aria-label="Style By Caro, accueil" />
        <a className="mobile-brand" href="#accueil">STYLE BY <b>CARO</b><small>Mode au féminin, style à volonté !</small></a>
        <form className="search-box" onSubmit={(event) => { event.preventDefault(); scrollTo("produits"); }}>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher un article..." aria-label="Rechercher un article" />
          <button aria-label="Rechercher"><Search size={23} /></button>
        </form>
        <div className="header-actions">
          <button onClick={() => openPanel("account")}><UserRound /><span>Mon compte <ChevronDown size={12} /></span></button>
          <button onClick={() => openPanel("favorites")}><Heart /><span>Mes favoris</span></button>
          <button onClick={() => openPanel("cart")} className="cart-action"><ShoppingCart /><span>Mon panier <ChevronDown size={12} /></span><i>{cart.length}</i></button>
        </div>
        <div className="mobile-actions">
          <button aria-label="Favoris" onClick={() => openPanel("favorites")}><Heart /></button>
          <button aria-label="Panier" onClick={() => openPanel("cart")}><ShoppingCart /><i>{cart.length}</i></button>
          <button aria-label="Menu" onClick={() => setMobileMenu((open) => !open)}><Menu /></button>
        </div>
      </header>

      <nav className="desktop-nav">
        <a className="active" href="#accueil">⌂ <span>Accueil</span></a>
        <button onClick={() => scrollTo("collections")}>♟ <span>Nos Collections</span><ChevronDown size={14} /></button>
        <button onClick={() => scrollTo("produits")}>✦ <span>Promotions</span><b className="percent">％</b></button>
        <a href="#apropos">▦ <span>À propos</span></a>
        <a href="#livraison"><Truck size={21} /><span>Livraison</span></a>
        <a href="#contact">☎ <span>Contact</span></a>
        <a className="whatsapp" href={whatsappLink()} target="_blank" rel="noreferrer">◉ <span>Commander sur WhatsApp</span></a>
      </nav>

      {mobileMenu && <nav className="mobile-menu">
        <button onClick={() => scrollTo("accueil")}>Accueil</button>
        <button onClick={() => scrollTo("collections")}>Nos collections</button>
        <button onClick={() => scrollTo("produits")}>Catalogue</button>
        <button onClick={() => openPanel("account")}>Mon compte</button>
        <a href={whatsappLink()} target="_blank" rel="noreferrer">Contacter sur WhatsApp</a>
      </nav>}

      <main id="accueil">
        <section className="hero campaign-hero" aria-label="Campagnes Style By Caro">
          {campaign && <img key={campaign.src} className="campaign-image" src={campaign.src} alt="Collection et campagne Style By Caro" fetchPriority="high" />}
          <div className="campaign-shade" />
          <div className="campaign-copy">
            <span>STYLE BY CARO</span>
            <h1>Mode au féminin,<br /><em>style à volonté !</em></h1>
            <a href="#produits" className="campaign-cta">Découvrir la collection <ArrowRight size={18} /></a>
          </div>
          {campaignImages.length > 1 && <>
            <button className="hero-hotspot hero-prev" aria-label="Campagne précédente" onClick={() => setCampaignIndex((i) => (i - 1 + campaignImages.length) % campaignImages.length)}><ChevronLeft /></button>
            <button className="hero-hotspot hero-next" aria-label="Campagne suivante" onClick={() => setCampaignIndex((i) => (i + 1) % campaignImages.length)}><ChevronRight /></button>
            <div className="campaign-dots" aria-label="Choisir une campagne">
              {campaignImages.map((item, index) => <button key={item.src} className={index === campaignIndex ? "active" : ""} onClick={() => setCampaignIndex(index)} aria-label={`Campagne ${index + 1}`} />)}
            </div>
          </>}
        </section>

        <div className="content-area">
          <section className="categories" id="collections" aria-label="Nos catégories">
            {categories.map((item) => (
              <button className="category-tile" key={item.name}
                style={{ "--sprite-x": `-${item.x / 15.36}cqw` } as CSSProperties}
                onClick={() => scrollTo("produits")} aria-label={`Voir le catalogue : ${item.name}`} />
            ))}
          </section>

          <div className="shop-layout">
            <aside className="promo-panel" aria-label="Campagne Style By Caro">
              {campaign && <img src={campaign.src} alt="" loading="lazy" />}
              <div className="promo-panel-copy"><span>STYLE BY CARO</span><strong>La collection vous attend</strong><a href="#produits">Découvrir</a></div>
            </aside>
            <section className="products-section" id="produits">
              <div className="section-heading">
                <h2>Notre Catalogue</h2>
                <span>{visibleProducts.length} articles</span>
              </div>
              <div className="product-grid">
                {visibleProducts.map((product) => (
                  <article className="product-card" key={product.id}>
                    <a className="product-image real-product-image" href={whatsappLink(product)} target="_blank" rel="noreferrer" aria-label={`Demander le prix de ${product.name}`}>
                      <img src={product.image} alt={`Style By Caro — ${product.name}`} loading="lazy" />
                    </a>
                    <button className={favorites.includes(product.id) ? "favorite active" : "favorite"} onClick={() => toggleFavorite(product.id)} aria-label="Ajouter aux favoris" aria-pressed={favorites.includes(product.id)}>
                      <Heart size={19} fill={favorites.includes(product.id) ? "currentColor" : "none"} />
                    </button>
                    <div className="product-info">
                      <span className="product-name">Collection Style By Caro</span>
                      <span className="price-row"><strong>Prix sur demande</strong></span>
                      <button className="add-cart" onClick={() => addToCart(product.id)}>Ajouter au panier</button>
                      <a className="product-contact" href={whatsappLink(product)} target="_blank" rel="noreferrer">Demander le prix <ArrowRight size={14} /></a>
                    </div>
                  </article>
                ))}
              </div>
              {visibleProducts.length === 0 && <div className="empty-state">Aucun article ne correspond à cette recherche.</div>}
            </section>
          </div>
          <p className="demo-note">Les photos présentées proviennent du catalogue Style By Caro. Prix, tailles et disponibilités sont confirmés directement par la boutique.</p>
        </div>
      </main>

      <footer className="mobile-bottom">
        <button onClick={() => scrollTo("accueil")}><span>⌂</span>Accueil</button>
        <button onClick={() => scrollTo("collections")}><span>▦</span>Catégories</button>
        <button onClick={() => openPanel("cart")}><span>♧</span>Panier <i>{cart.length}</i></button>
        <button onClick={() => openPanel("account")}><span>♙</span>Compte</button>
      </footer>

      {panel && <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setPanel(null); }}>
        <aside className="side-panel">
          <div className="panel-head">
            <h2>{panel === "cart" ? "Mon panier" : panel === "favorites" ? "Mes favoris" : "Mon compte"}</h2>
            <button onClick={() => setPanel(null)} aria-label="Fermer"><X /></button>
          </div>
          {panel === "account" ? (
            <div className="panel-empty"><UserRound size={36} /><h3>Espace client</h3><p>La création de compte et la connexion sécurisée seront activées avec le système de gestion de la boutique.</p></div>
          ) : (panel === "cart" ? cartProducts : favoriteProducts).length === 0 ? (
            <div className="panel-empty"><ShoppingBag size={36} /><h3>{panel === "cart" ? "Votre panier est vide" : "Aucun favori pour le moment"}</h3><p>Parcourez les articles et ajoutez ceux qui vous intéressent.</p><button onClick={() => { setPanel(null); scrollTo("produits"); }}>Découvrir les articles</button></div>
          ) : (
            <>
              <div className="panel-list">
                {(panel === "cart" ? cartProducts : favoriteProducts).map((product, index) => (
                  <div className="panel-product" key={`${product.id}-${index}`}>
                    <img src={product.image} alt="" />
                    <div><strong>{product.name}</strong><b>Prix sur demande</b></div>
                    <button aria-label="Retirer" onClick={() => panel === "cart" ? setCart((current) => current.filter((_, i) => i !== index)) : setFavorites((current) => current.filter((id) => id !== product.id))}><X size={17} /></button>
                  </div>
                ))}
              </div>
              {panel === "cart" && <a className="whatsapp-checkout" href={whatsappLink()} target="_blank" rel="noreferrer">Finaliser sur WhatsApp <ArrowRight size={17} /></a>}
            </>
          )}
        </aside>
      </div>}

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

export default App;