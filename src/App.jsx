import { useMemo, useState } from 'react';

const FACEBOOK = 'https://www.facebook.com/stylebycaro';

const categories = [
  { name: 'Robes', image: 'https://images.pexels.com/photos/985635/pexels-photo-985635.jpeg?auto=compress&cs=tinysrgb&w=500' },
  { name: 'Vestes', image: 'https://images.pexels.com/photos/6764025/pexels-photo-6764025.jpeg?auto=compress&cs=tinysrgb&w=500' },
  { name: 'Tops', image: 'https://images.pexels.com/photos/6069077/pexels-photo-6069077.jpeg?auto=compress&cs=tinysrgb&w=500' },
  { name: 'Pantalons', image: 'https://images.pexels.com/photos/994523/pexels-photo-994523.jpeg?auto=compress&cs=tinysrgb&w=500' },
  { name: 'Jupes', image: 'https://images.pexels.com/photos/1926769/pexels-photo-1926769.jpeg?auto=compress&cs=tinysrgb&w=500' },
  { name: 'Ensembles', image: 'https://images.pexels.com/photos/7583585/pexels-photo-7583585.jpeg?auto=compress&cs=tinysrgb&w=500' },
  { name: 'Accessoires', image: 'https://images.pexels.com/photos/934070/pexels-photo-934070.jpeg?auto=compress&cs=tinysrgb&w=500' },
  { name: 'Chaussures', image: 'https://images.pexels.com/photos/2529148/pexels-photo-2529148.jpeg?auto=compress&cs=tinysrgb&w=500' },
];

const products = [
  { id: 1, name: 'Robe élégante midi', category: 'Robes', image: 'https://images.pexels.com/photos/985635/pexels-photo-985635.jpeg?auto=compress&cs=tinysrgb&w=700', tag: 'COUP DE CŒUR' },
  { id: 2, name: 'Ensemble chic', category: 'Ensembles', image: 'https://images.pexels.com/photos/7583585/pexels-photo-7583585.jpeg?auto=compress&cs=tinysrgb&w=700', tag: 'TENDANCE' },
  { id: 3, name: 'Pantalon taille haute', category: 'Pantalons', image: 'https://images.pexels.com/photos/994523/pexels-photo-994523.jpeg?auto=compress&cs=tinysrgb&w=700' },
  { id: 4, name: 'Robe portefeuille', category: 'Robes', image: 'https://images.pexels.com/photos/6069077/pexels-photo-6069077.jpeg?auto=compress&cs=tinysrgb&w=700', tag: 'NOUVEAUTÉ' },
];

function Brand() {
  return <a className="brand" href="#accueil" aria-label="Style by Caro, accueil">
    <span className="brand-mark" aria-hidden="true">♧</span>
    <span className="brand-word">STYLE BY <b>CARO</b><small>Mode au féminin, style à volonté !</small></span>
  </a>;
}

function Icon({ name }) {
  const paths = {
    search: <><circle cx="11" cy="11" r="7" /><path d="m16 16 5 5" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />,
    bag: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    truck: <><path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z" /><circle cx="7.5" cy="19" r="1.5" /><circle cx="17.5" cy="19" r="1.5" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    headset: <><path d="M3 13v-1a9 9 0 0 1 18 0v1" /><path d="M3 13h4v7H5a2 2 0 0 1-2-2v-5ZM21 13h-4v7h2a2 2 0 0 0 2-2v-5Z" /></>,
    star: <path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z" />,
    phone: <><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 2.8a2 2 0 0 1-.6 1.8L7.7 9.6a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 1.8-.6l2.8.5a2 2 0 0 1 1.7 2.7Z" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export default function App() {
  const [category, setCategory] = useState('Tout');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleProducts = useMemo(() => products.filter((product) => {
    const categoryMatch = category === 'Tout' || product.category === category;
    const searchMatch = product.name.toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr'));
    return categoryMatch && searchMatch;
  }), [category, search]);

  const addToCart = (product) => {
    setCart((current) => [...current, product]);
    setCartOpen(true);
  };

  const toggleFavorite = (id) => {
    setFavorites((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };

  return <div className="site-shell" id="accueil">
    <div className="top-strip">
      <div className="top-strip-inner">
        <span>⌖ <b>Bouaké, Côte d’Ivoire</b></span>
        <span><Icon name="truck" /> <b>Livraison partout en CI</b></span>
        <span><Icon name="shield" /> <b>Paiement sécurisé</b></span>
        <div className="social-links"><a href={FACEBOOK} target="_blank" rel="noreferrer" aria-label="Facebook">f</a><a href={FACEBOOK} target="_blank" rel="noreferrer" aria-label="Instagram">◎</a><a href={FACEBOOK} target="_blank" rel="noreferrer" aria-label="TikTok">♪</a><a href={FACEBOOK} target="_blank" rel="noreferrer" aria-label="YouTube">▶</a></div>
        <span className="top-slogan">Mode · Élégance · Confiance</span>
      </div>
    </div>

    <header className="main-header">
      <Brand />
      <form className="search-box" onSubmit={(event) => { event.preventDefault(); document.getElementById('produits')?.scrollIntoView({ behavior: 'smooth' }); }}>
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un article..." aria-label="Rechercher un article" />
        <button aria-label="Rechercher"><Icon name="search" /></button>
      </form>
      <div className="header-actions">
        <a className="header-action account-action" href={FACEBOOK} target="_blank" rel="noreferrer"><Icon name="user" /><span>Mon compte</span></a>
        <button className="header-action" onClick={() => document.getElementById('produits')?.scrollIntoView({ behavior: 'smooth' })}><Icon name="heart" /><span>Mes favoris <small>{favorites.length}</small></span></button>
        <button className="header-action" onClick={() => setCartOpen(true)}><Icon name="bag" /><span>Mon panier <small>{cart.length}</small></span></button>
        <button className="mobile-menu-button" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Ouvrir le menu"><Icon name="menu" /></button>
      </div>
    </header>

    <nav className={`main-nav ${mobileOpen ? 'mobile-open' : ''}`} aria-label="Navigation principale">
      <a className="nav-active" href="#accueil" onClick={() => setMobileOpen(false)}>⌂ <span>Accueil</span></a>
      <a href="#categories" onClick={() => setMobileOpen(false)}>♟ <span>Nos Collections</span><small>⌄</small></a>
      <a href="#produits" onClick={() => setMobileOpen(false)}><Icon name="star" /> <span>Promotions</span><b className="sale-dot">%</b></a>
      <a href="#apropos" onClick={() => setMobileOpen(false)}>▦ <span>À propos</span></a>
      <a href="#livraison" onClick={() => setMobileOpen(false)}><Icon name="truck" /> <span>Livraison</span></a>
      <a href="#contact" onClick={() => setMobileOpen(false)}><Icon name="phone" /> <span>Contact</span></a>
      <a className="nav-order" href={FACEBOOK} target="_blank" rel="noreferrer">◉ <span>Commander auprès de la boutique</span></a>
    </nav>

    <main>
      <section className="hero-banner" aria-label="Présentation de la boutique">
        <div className="hero-photo hero-photo-left"><img src="https://images.pexels.com/photos/6069077/pexels-photo-6069077.jpeg?auto=compress&cs=tinysrgb&w=1100" alt="Inspiration de mode féminine" /></div>
        <div className="hero-copy">
          <p className="hero-kicker">BIENVENUE DANS NOTRE UNIVERS</p>
          <h1>STYLE BY <span>CARO</span></h1>
          <p className="hero-script">Mode au féminin, style à volonté !</p>
          <div className="pink-underline" />
          <p className="hero-description">Découvrez nos collections<br />et sublimez votre style.</p>
          <a className="pink-button" href="#produits"><Icon name="bag" /> Acheter maintenant <span>→</span></a>
        </div>
        <div className="hero-photo hero-photo-right"><img src="https://images.pexels.com/photos/985635/pexels-photo-985635.jpeg?auto=compress&cs=tinysrgb&w=900" alt="Collection de vêtements féminins" /></div>
        <div className="service-pills">
          <div><span className="service-icon">◇</span><p><b>Qualité garantie</b><small>Des articles tendance</small></p></div>
          <div><Icon name="truck" /><p><b>Livraison rapide</b><small>Partout en CI</small></p></div>
          <div><Icon name="headset" /><p><b>Service client</b><small>À votre écoute</small></p></div>
        </div>
        <span className="hero-arrow hero-arrow-left">‹</span><span className="hero-arrow hero-arrow-right">›</span>
        <div className="hero-dots"><i /><i /><i /></div>
      </section>

      <section className="category-strip" id="categories" aria-label="Nos catégories">
        {categories.map((item) => <button key={item.name} className={category === item.name ? 'category-tile selected' : 'category-tile'} onClick={() => { setCategory(item.name); document.getElementById('produits')?.scrollIntoView({ behavior: 'smooth' }); }}>
          <img src={item.image} alt="" loading="lazy" /><span>{item.name}</span>
        </button>)}
        <button className="category-tile promotion-tile" onClick={() => { setCategory('Tout'); document.getElementById('produits')?.scrollIntoView({ behavior: 'smooth' }); }}><span className="promotion-icon">%</span><span>Promotions</span></button>
      </section>

      <section className="featured-layout" id="produits">
        <a className="collection-promo" href={FACEBOOK} target="_blank" rel="noreferrer">
          <img src="https://images.pexels.com/photos/1926769/pexels-photo-1926769.jpeg?auto=compress&cs=tinysrgb&w=900" alt="Nouvelle collection de mode" />
          <span className="promo-shade" />
          <span className="promo-content"><small>✦ NOUVELLE COLLECTION</small><b>Élégance &amp;<br />Modernité</b><em>Découvrir →</em></span>
        </a>
        <div className="featured-products">
          <div className="section-title-row"><h2>Nos Produits Phares</h2><a href={FACEBOOK} target="_blank" rel="noreferrer">Voir tout <span>→</span></a></div>
          <div className="product-grid">
            {visibleProducts.map((product) => <article className="product-card" key={product.id}>
              <div className="product-image"><img src={product.image} alt={product.name} loading="lazy" />{product.tag && <span className="product-tag">{product.tag}</span>}<button className={favorites.includes(product.id) ? 'favorite-button is-favorite' : 'favorite-button'} onClick={() => toggleFavorite(product.id)} aria-label="Ajouter aux favoris"><Icon name="heart" /></button></div>
              <div className="product-details"><h3>{product.name}</h3><p>Prix sur demande</p><button className="add-cart" onClick={() => addToCart(product)}>Ajouter au panier</button></div>
            </article>)}
          </div>
          {visibleProducts.length === 0 && <p className="empty-results">Aucun article ne correspond à cette recherche.</p>}
        </div>
      </section>

      <section className="info-band" id="livraison">
        <div><Icon name="truck" /><span><b>Livraison en Côte d’Ivoire</b><small>Modalités à confirmer avec la boutique</small></span></div>
        <div><Icon name="shield" /><span><b>Commande accompagnée</b><small>Échange direct avec notre équipe</small></span></div>
        <div><Icon name="headset" /><span><b>Service client</b><small>Nous répondons à vos questions</small></span></div>
      </section>

      <section className="about-section" id="apropos"><p className="eyebrow">STYLE BY CARO</p><h2>La mode au féminin,<br /><em>le style à votre façon.</em></h2><p>Un univers dédié aux femmes, aux belles pièces et aux détails qui font la différence. Parcourez les collections et contactez directement la boutique pour connaître les disponibilités.</p><a className="pink-button" href={FACEBOOK} target="_blank" rel="noreferrer">Découvrir la boutique <span>→</span></a></section>
    </main>

    <footer className="site-footer" id="contact"><Brand /><p>Mode au féminin, style à volonté !</p><a href={FACEBOOK} target="_blank" rel="noreferrer">Retrouver STYLE BY CARO sur Facebook ↗</a><small>© {new Date().getFullYear()} STYLE BY CARO. Tous droits réservés.</small></footer>

    {cartOpen && <div className="drawer-layer" onClick={() => setCartOpen(false)}><aside className="cart-drawer" onClick={(event) => event.stopPropagation()}><div className="drawer-heading"><h2>Mon panier <span>({cart.length})</span></h2><button onClick={() => setCartOpen(false)} aria-label="Fermer">×</button></div>{cart.length === 0 ? <p className="empty-cart">Votre panier est vide.</p> : <>{cart.map((item, index) => <div className="cart-row" key={`${item.id}-${index}`}><img src={item.image} alt="" /><span>{item.name}<small>Prix à confirmer</small></span><button onClick={() => setCart((current) => current.filter((_, i) => i !== index))}>Retirer</button></div>)}<a className="pink-button checkout-link" href={FACEBOOK} target="_blank" rel="noreferrer">Finaliser avec la boutique →</a></>}</aside></div>}
  </div>;
}
