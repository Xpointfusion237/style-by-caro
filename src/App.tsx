import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  ArrowRight, ChevronDown, ChevronLeft, ChevronRight,
  Heart, MapPin, Menu, Search, ShieldCheck, ShoppingBag, ShoppingCart,
  Truck, UserRound, X, Instagram, Facebook, Youtube,
} from "lucide-react";
import mockup from "../photo/Boutique mode élégante Style by Caro.png";

type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  oldPrice?: number;
  discount?: string;
  spriteX: number;
};

const categories = [
  { name: "Robes", x: 64 },
  { name: "Vestes", x: 196 },
  { name: "Tops", x: 327 },
  { name: "Pantalons", x: 464 },
  { name: "Jupes", x: 595 },
  { name: "Ensembles", x: 725 },
  { name: "Accessoires", x: 855 },
  { name: "Chaussures", x: 983 },
  { name: "Promotions", x: 1112 },
];

const products: Product[] = [
  { id: 1, name: "Robe élégante midi", category: "Robes", price: 25000, oldPrice: 31000, discount: "-20%", spriteX: 464 },
  { id: 2, name: "Ensemble chic", category: "Ensembles", price: 28000, oldPrice: 33000, discount: "-15%", spriteX: 658 },
  { id: 3, name: "Pantalon taille haute", category: "Pantalons", price: 20000, spriteX: 854 },
  { id: 4, name: "Robe portefeuille", category: "Robes", price: 27000, oldPrice: 30000, discount: "-10%", spriteX: 1044 },
];

const campaignImages = Object.entries(import.meta.glob<string>(
  "../photo/hero pour campgne/*.{webp,jpg,jpeg,png}",
  { eager: true, query: "?url", import: "default" }
)).sort(([a], [b]) => a.localeCompare(b, "fr", { numeric: true }))
 .map(([path, src]) => ({ src, name: path.split("/").pop() || "Campagne Style By Caro" }));

const money = (amount: number) => new Intl.NumberFormat("fr-FR").format(amount) + " F";

function App() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [favorites, setFavorites] = useState<number[]>([]);
  const [cart, setCart] = useState<number[]>([]);
  const [panel, setPanel] = useState<"cart" | "favorites" | "account" | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState("");
  const [campaignIndex, setCampaignIndex] = useState(0);
  const toastTimer = useRef<number | null>(null);

  const spriteStyle = { "--mockup": `url("${mockup}")` } as CSSProperties;

  const visibleProducts = useMemo(() => products.filter((product) => {
    const matchesQuery = product.name.toLocaleLowerCase("fr").includes(query.toLocaleLowerCase("fr"));
    const matchesCategory = !category ||
      (category === "Promotions" ? Boolean(product.discount) : product.category === category);
    return matchesQuery && matchesCategory;
  }), [query, category]);

  const cartProducts = cart.map((id) => products.find((product) => product.id === id)!).filter(Boolean);
  const favoriteProducts = favorites.map((id) => products.find((product) => product.id === id)!).filter(Boolean);
  const cartTotal = cartProducts.reduce((total, product) => total + product.price, 0);
  const campaign = campaignImages[campaignIndex];

  useEffect(() => {
    if (campaignImages.length < 2) return;
    const timer = window.setInterval(() => setCampaignIndex((current) => (current + 1) % campaignImages.length), 5500);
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
    notify("Article ajouté au panier de démonstration");
  };

  const openPanel = (name: "cart" | "favorites" | "account") => {
    setPanel(name);
    setMobileMenu(false);
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setMobileMenu(false);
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
          <span className="top-slogan">Mode&nbsp; • &nbsp;Élégance&nbsp; • &nbsp;Confiance</span><span className="top-phones"><a href="tel:+2250789469620">07 89 46 96 20</a><a href="tel:+2250554067171">05 54 06 71 71</a></span>
        </div>
      </div>

      <header className="main-header">
        <a className="brand-lockup" href="#accueil" aria-label="Style By Caro, accueil"><span className="brand-monogram">SC</span><span className="brand-script">Style By Caro</span></a>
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
        <button onClick={() => { setCategory("Promotions"); scrollTo("produits"); }}>✦ <span>Promotions</span><b className="percent">％</b></button>
        <a href="#apropos">▦ <span>À propos</span></a>
        <a href="#livraison"><Truck size={21} /><span>Livraison</span></a>
        <a href="#contact">☎ <span>Contact</span></a>
        <a className="whatsapp" href="https://wa.me/?text=Bonjour%20Style%20By%20Caro%2C%20je%20souhaite%20des%20informations." target="_blank" rel="noreferrer">◉ <span>Commander sur WhatsApp</span></a>
      </nav>

      {mobileMenu && <nav className="mobile-menu">
        <button onClick={() => scrollTo("accueil")}>Accueil</button>
        <button onClick={() => scrollTo("collections")}>Nos collections</button>
        <button onClick={() => { setCategory("Promotions"); scrollTo("produits"); }}>Promotions</button>
        <button onClick={() => openPanel("account")}>Mon compte</button>
        <a href="https://wa.me/?text=Bonjour%20Style%20By%20Caro" target="_blank" rel="noreferrer">Contacter sur WhatsApp</a>
      </nav>}

      <main id="accueil">
        <section className="hero campaign-hero" aria-label="Campagne Style By Caro">
          {campaign && <img key={campaign.src} className="campaign-image" src={campaign.src} alt="Campagne Style By Caro" fetchPriority="high" />}
          <div className="campaign-overlay"><span>STYLE BY CARO</span><h1>Mode au féminin,<br /><em>style à volonté !</em></h1><button onClick={() => scrollTo("produits")}>Acheter maintenant <ArrowRight size={18} /></button></div>
          {campaignImages.length > 1 && <><button className="hero-hotspot hero-prev" aria-label="Campagne précédente" onClick={() => setCampaignIndex((i) => (i - 1 + campaignImages.length) % campaignImages.length)}><ChevronLeft /></button><button className="hero-hotspot hero-next" aria-label="Campagne suivante" onClick={() => setCampaignIndex((i) => (i + 1) % campaignImages.length)}><ChevronRight /></button><div className="campaign-dots">{campaignImages.map((item, index) => <button key={item.src} className={index === campaignIndex ? "active" : ""} onClick={() => setCampaignIndex(index)} aria-label={`Campagne ${index + 1}`} />)}</div></>}
        </section>

        <div className="content-area">
          <section className="categories" id="collections" aria-label="Nos catégories">
            {categories.map((item) => (
              <button
                className={category === item.name ? "category-tile selected" : "category-tile"}
                key={item.name}
                style={{ "--sprite-x": `-${item.x / 15.36}cqw` } as CSSProperties}
                onClick={() => { setCategory((current) => current === item.name ? "" : item.name); scrollTo("produits"); }}
                aria-pressed={category === item.name}
                aria-label={item.name}
              />
            ))}
          </section>

          <div className="shop-layout">
            <aside className="promo-panel" aria-label="Nouvelle collection">
              <button onClick={() => scrollTo("produits")} aria-label="Découvrir la nouvelle collection" />
            </aside>
            <section className="products-section" id="produits">
              <div className="section-heading">
                <h2>{category || "Nos Produits Phares"}</h2>
                <button onClick={() => { setCategory(""); setQuery(""); }}>Voir tout <ArrowRight size={15} /></button>
              </div>
              <div className="product-grid">
                {visibleProducts.map((product) => (
                  <article className="product-card" key={product.id}>
                    <button className="product-image" style={{ "--product-x": `-${product.spriteX / 15.36}cqw` } as CSSProperties} onClick={() => addToCart(product.id)} aria-label={`Ajouter ${product.name} au panier`}>
                      {product.discount && <span className="discount">{product.discount}</span>}
                    </button>
                    <button className={favorites.includes(product.id) ? "favorite active" : "favorite"} onClick={() => toggleFavorite(product.id)} aria-label="Ajouter aux favoris" aria-pressed={favorites.includes(product.id)}>
                      <Heart size={19} fill={favorites.includes(product.id) ? "currentColor" : "none"} />
                    </button>
                    <button className="product-info" onClick={() => addToCart(product.id)}>
                      <span className="product-name">{product.name}</span>
                      <span className="price-row"><strong>{money(product.price)}</strong>{product.oldPrice && <del>{money(product.oldPrice)}</del>}</span>
                    </button>
                  </article>
                ))}
              </div>
              {visibleProducts.length === 0 && <div className="empty-state">Aucun article ne correspond à cette sélection.</div>}
            </section>
          </div>
          <p className="demo-note">Catalogue de présentation — les produits, prix et stocks définitifs seront renseignés dans l’administration de la boutique.</p>
        </div>
        <div className="device-promo" aria-label="Téléphone et accès mobile">
          <div className="phone-preview" aria-hidden="true">
            <svg viewBox="0 0 240 490" role="img" aria-label="iPhone 17 Pro Max bleu affichant la boutique Style By Caro">
              <defs>
                <linearGradient id="caseBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6aa7ff"/><stop offset=".45" stopColor="#1555bd"/><stop offset="1" stopColor="#082b68"/></linearGradient>
                <linearGradient id="screenHero" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d8b987"/><stop offset="1" stopColor="#6c4350"/></linearGradient>
                <clipPath id="screenClip"><rect x="31" y="18" width="178" height="454" rx="29"/></clipPath>
                <filter id="phoneShadow" x="-35%" y="-20%" width="170%" height="155%"><feGaussianBlur stdDeviation="8"/></filter>
              </defs>
              <ellipse cx="120" cy="474" rx="82" ry="10" fill="#091a36" opacity=".22" filter="url(#phoneShadow)"/>
              <rect x="17" y="3" width="206" height="484" rx="43" fill="url(#caseBlue)" stroke="#8dbaff" strokeWidth="2"/>
              <rect x="23" y="9" width="194" height="472" rx="37" fill="#07101e"/>
              <g clipPath="url(#screenClip)">
                <rect x="31" y="18" width="178" height="454" fill="#fff"/>
                <rect x="31" y="18" width="178" height="20" fill="#fff"/>
                <text x="43" y="31" fontSize="7" fill="#172033" fontWeight="700">9:41</text>
                <rect x="91" y="23" width="58" height="12" rx="6" fill="#080b12"/>
                <path d="M184 26h10m-10 3h10m-10 3h10" stroke="#172033" strokeWidth="1.3"/>
                <rect x="31" y="39" width="178" height="39" fill="#17294b"/>
                <circle cx="48" cy="58" r="12" fill="#0d1420" stroke="#d0ad6d" strokeWidth="1.4"/>
                <text x="48" y="61" textAnchor="middle" fontSize="9" fill="#d0ad6d" fontWeight="700">SC</text>
                <text x="65" y="57" fontSize="9" fill="#e6c27b" fontStyle="italic" fontWeight="700">Style By Caro</text>
                <text x="65" y="67" fontSize="5.2" fill="#fff">Mode au féminin</text>
                <circle cx="192" cy="58" r="7" fill="none" stroke="#fff" strokeWidth="1.2"/>
                <rect x="31" y="78" width="178" height="105" fill="url(#screenHero)"/>
                <path d="M31 158 Q74 120 105 146 T209 127 V183 H31Z" fill="#1d2942" opacity=".45"/>
                <text x="42" y="103" fontSize="7" fill="#f4dfb8" fontWeight="700">NOUVELLE COLLECTION</text>
                <text x="42" y="120" fontSize="12" fill="#fff" fontWeight="700">Élégance</text>
                <text x="42" y="134" fontSize="12" fill="#fff" fontWeight="700">au quotidien</text>
                <rect x="42" y="145" width="70" height="19" rx="9" fill="#b66b79"/>
                <text x="77" y="157" textAnchor="middle" fontSize="6.5" fill="#fff" fontWeight="700">DÉCOUVRIR</text>
                <text x="39" y="198" fontSize="9" fill="#17294b" fontWeight="700">Nos catégories</text>
                <g fill="#f2eee9" stroke="#e5d9cc" strokeWidth=".7">
                  <rect x="39" y="205" width="36" height="36" rx="5"/><rect x="80" y="205" width="36" height="36" rx="5"/><rect x="121" y="205" width="36" height="36" rx="5"/><rect x="162" y="205" width="36" height="36" rx="5"/>
                </g>
                <g fill="#c7a5a0">
                  <path d="M51 211h12l5 24H47z"/><path d="M91 212h13l6 23H88z"/><path d="M132 211h13l5 24h-22z"/><path d="M174 212h12l6 23h-24z"/>
                </g>
                <text x="39" y="258" fontSize="9" fill="#17294b" fontWeight="700">Nos produits phares</text>
                <g fill="#f5f2ef">
                  <rect x="39" y="266" width="76" height="91" rx="5"/><rect x="122" y="266" width="76" height="91" rx="5"/>
                </g>
                <g fill="#c7a5a0">
                  <path d="M63 276h27l8 54H55z"/><path d="M145 277h28l8 53h-44z"/>
                </g>
                <g fill="#17294b" fontSize="6.5" fontWeight="700">
                  <text x="43" y="368">Robe élégante</text><text x="126" y="368">Ensemble chic</text>
                  <text x="43" y="380" fill="#a65e70">25 000 F</text><text x="126" y="380" fill="#a65e70">28 000 F</text>
                </g>
                <rect x="39" y="395" width="159" height="28" rx="5" fill="#17294b"/>
                <text x="118" y="412" textAnchor="middle" fontSize="8" fill="#fff" fontWeight="700">Voir toute la boutique</text>
                <rect x="31" y="440" width="178" height="32" fill="#fff" stroke="#eee"/>
                <g fill="#17294b" fontSize="6">
                  <text x="50" y="458">Accueil</text><text x="91" y="458">Catégories</text><text x="151" y="458">Panier</text>
                </g>
              </g>
              <rect x="17" y="3" width="206" height="484" rx="43" fill="none" stroke="#9fc4ff" strokeOpacity=".55" strokeWidth="1.5"/>
              <rect x="13" y="111" width="5" height="39" rx="2.5" fill="#8db8ff"/>
              <rect x="13" y="164" width="5" height="54" rx="2.5" fill="#8db8ff"/>
              <rect x="222" y="143" width="5" height="65" rx="2.5" fill="#0b2d69"/>
            </svg>
          </div>
          <a className="qr-download" href="https://style-by-caro.pages.dev" target="_blank" rel="noreferrer" aria-label="Scanner pour ouvrir la boutique Style By Caro">
            <img src="https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=https%3A%2F%2Fstyle-by-caro.pages.dev" alt="QR code pour ouvrir la boutique Style By Caro" loading="lazy" />
            <strong>SCANNER</strong>
            <span>Accéder à la boutique</span>
          </a>
        </div>
      </main>

      <footer className="site-footer" id="contact"><div className="footer-brand"><span className="footer-monogram">SC</span><span>Style By Caro</span></div><p>Vente en gros et détails · Tee-shirts, polos, sacs, gaines amincissantes et divers</p><div className="footer-contacts"><a href="tel:+2250789469620">07 89 46 96 20</a><a href="tel:+2250554067171">05 54 06 71 71</a></div><div className="footer-social">Facebook : <a href="https://www.facebook.com/" target="_blank" rel="noreferrer">Style By Caro</a></div><small>© {new Date().getFullYear()} Style By Caro. Tous droits réservés.</small></footer>\n\n      <footer className="mobile-bottom">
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
            <div className="panel-empty"><UserRound size={36} /><h3>Espace client</h3><p>La création de compte et la connexion sécurisée seront activées avec le backend de la boutique.</p></div>
          ) : (panel === "cart" ? cartProducts : favoriteProducts).length === 0 ? (
            <div className="panel-empty"><ShoppingBag size={36} /><h3>{panel === "cart" ? "Votre panier est vide" : "Aucun favori pour le moment"}</h3><p>Parcourez les articles et ajoutez ceux qui vous intéressent.</p><button onClick={() => { setPanel(null); scrollTo("produits"); }}>Découvrir les articles</button></div>
          ) : (
            <>
              <div className="panel-list">
                {(panel === "cart" ? cartProducts : favoriteProducts).map((product, index) => (
                  <div className="panel-product" key={`${product.id}-${index}`}>
                    <div className="mini-product-image" style={{ "--product-x": `-${product.spriteX / 15.36}cqw` } as CSSProperties} />
                    <div><strong>{product.name}</strong><b>{money(product.price)}</b></div>
                    <button aria-label="Retirer" onClick={() => panel === "cart" ? setCart((current) => current.filter((_, i) => i !== index)) : setFavorites((current) => current.filter((id) => id !== product.id))}><X size={17} /></button>
                  </div>
                ))}
              </div>
              {panel === "cart" && <div className="cart-total"><span>Total provisoire</span><strong>{money(cartTotal)}</strong><p>Panier de démonstration : aucune commande ni aucun paiement n’est encore enregistré.</p></div>}
            </>
          )}
        </aside>
      </div>}

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

export default App;