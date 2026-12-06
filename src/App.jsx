import { useMemo, useState, useEffect } from 'react';

const photos = [
  { src: 'https://images.pexels.com/photos/6069077/pexels-photo-6069077.jpeg?auto=compress&cs=tinysrgb&w=1200', title: 'L’univers boutique', tag: 'Inspiration' },
  { src: 'https://images.pexels.com/photos/7583585/pexels-photo-7583585.jpeg?auto=compress&cs=tinysrgb&w=1200', title: 'Élégance & caractère', tag: 'Style' },
  { src: 'https://images.pexels.com/photos/24038868/pexels-photo-24038868.jpeg?auto=compress&cs=tinysrgb&w=1200', title: 'La petite robe noire', tag: 'Sélection' },
  { src: 'https://images.pexels.com/photos/21837398/pexels-photo-21837398.jpeg?auto=compress&cs=tinysrgb&w=1200', title: 'Le détail qui change tout', tag: 'Tendance' },
  { src: 'https://images.pexels.com/photos/9725252/pexels-photo-9725252.jpeg?auto=compress&cs=tinysrgb&w=1200', title: 'Allure contemporaine', tag: 'Inspiration' }
];
const categories = ['Tout voir', 'Inspiration', 'Style', 'Sélection', 'Tendance'];

function Brand({ light = false }) {
  return <a className={`brand ${light ? 'brand-light' : ''}`} href="#"><span>STYLE</span><span className="brand-script">by Caro</span></a>;
}

export default function App() {
  const [version, setVersion] = useState(location.pathname.includes('version-2') ? 2 : 1);
  const [category, setCategory] = useState('Tout voir');
  const [search, setSearch] = useState('');
  const visible = useMemo(() => photos.filter(p => (category === 'Tout voir' || p.tag === category) && p.title.toLowerCase().includes(search.toLowerCase())), [category, search]);

  useEffect(() => {
    const syncVersion = () => setVersion(location.pathname.includes('version-2') ? 2 : 1);
    window.addEventListener('popstate', syncVersion);
    return () => window.removeEventListener('popstate', syncVersion);
  }, []);

  function changeVersion(v) {
    setVersion(v);
    history.pushState({}, '', v === 1 ? '/version-1' : '/version-2');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return <main>
    <div className="topline"><span>UNE ALLURE QUI VOUS RESSEMBLE</span><span>MODE FÉMININE · STYLE & ÉLÉGANCE</span></div>
    <header className="header"><Brand /><nav><a href="#univers">L’univers</a><a href="#selection">La sélection</a><a href="#contact">Contact</a></nav><a className="header-cta" href="https://www.facebook.com/stylebycaro" target="_blank" rel="noreferrer">Nous contacter ↗</a></header>
    <div className="version-switch"><span>APERÇU DU SITE</span><button className={version === 1 ? 'active' : ''} onClick={() => changeVersion(1)}>Version 1 · Éditoriale</button><button className={version === 2 ? 'active' : ''} onClick={() => changeVersion(2)}>Version 2 · Catalogue</button></div>
    <section className={version === 1 ? 'hero hero-editorial' : 'hero hero-catalog'}>
      <div className="hero-copy"><p className="eyebrow">STYLE BY CARO — BOUTIQUE FÉMININE</p><h1>{version === 1 ? <>L’élégance<br/><em>est une attitude.</em></> : <>Trouvez votre<br/><em>prochain coup de cœur.</em></>}</h1><p className="hero-description">Des inspirations mode pour révéler votre style, affirmer votre personnalité et vous sentir bien, chaque jour.</p><a className="gold-button" href="#selection">Découvrir la sélection <span>↗</span></a><div className="hero-note">CHIC · FÉMININ · INTEMPOREL</div></div>
      <div className="hero-image"><img src={photos[version === 1 ? 1 : 2].src} alt="Inspiration mode féminine"/><div className="image-stamp">STYLE<br/><i>by Caro</i></div></div>
    </section>
    <section className="intro" id="univers"><div className="section-index">01 / NOTRE UNIVERS</div><div><h2>Le style n’est pas<br/>une question de règles.<br/><em>C’est une signature.</em></h2><p>Bienvenue dans l’univers STYLE BY CARO. Une adresse dédiée à la mode féminine, aux belles silhouettes et aux détails qui font la différence.</p><a className="text-link" href="https://www.facebook.com/stylebycaro" target="_blank" rel="noreferrer">Retrouver la boutique sur Facebook ↗</a></div></section>
    <section className="collection" id="selection"><div className="collection-heading"><div><div className="section-index">02 / INSPIRATIONS</div><h2>{version === 1 ? 'L’esprit de la collection' : 'Explorez les styles'}</h2></div><p>Une sélection visuelle pour découvrir l’univers de la boutique.</p></div>
      {version === 2 && <div className="catalog-tools"><div className="filters">{categories.map(c => <button key={c} className={category === c ? 'selected' : ''} onClick={() => setCategory(c)}>{c}</button>)}</div><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher une inspiration…" aria-label="Rechercher"/></div>}
      <div className="gallery">{(version === 1 ? photos.slice(0, 3) : visible).map((p, i) => <article className="product-card" key={p.src}><div className="product-photo"><img src={p.src} alt={p.title} loading="lazy"/><span>{p.tag}</span></div><div className="product-caption"><div><h3>{p.title}</h3><p>Photo d’inspiration · Article à confirmer</p></div><span className="card-arrow">↗</span></div></article>)}</div>
      <p className="notice">Photos d’inspiration uniquement. Les articles, tailles, prix et disponibilités réels seront ajoutés après validation par la boutique.</p>
    </section>
    <section className="contact" id="contact"><div><div className="section-index">03 / RESTONS EN CONTACT</div><h2>Votre prochain<br/><em>coup de cœur</em> commence ici.</h2></div><a className="gold-button" href="https://www.facebook.com/stylebycaro" target="_blank" rel="noreferrer">Écrire à STYLE BY CARO ↗</a></section>
    <footer><Brand light/><span>© {new Date().getFullYear()} STYLE BY CARO · Tous droits réservés</span><a href="https://www.facebook.com/stylebycaro" target="_blank" rel="noreferrer">Facebook ↗</a></footer>
  </main>;
}