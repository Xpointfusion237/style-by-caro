const photos = [
  { src: 'https://images.pexels.com/photos/6069077/pexels-photo-6069077.jpeg?auto=compress&cs=tinysrgb&w=1000', alt: 'Inspiration mode en boutique' },
  { src: 'https://images.pexels.com/photos/7583585/pexels-photo-7583585.jpeg?auto=compress&cs=tinysrgb&w=1000', alt: 'Style féminin contemporain' },
  { src: 'https://images.pexels.com/photos/24038868/pexels-photo-24038868.jpeg?auto=compress&cs=tinysrgb&w=1000', alt: 'Tenue élégante' }
];

export default function App() {
  return (
    <main>
      <div className="announcement">STYLE BY CARO <span>·</span> MODE & ÉLÉGANCE</div>
      <header className="site-header">
        <a className="logo" href="#accueil" aria-label="STYLE BY CARO, accueil">
          <span>STYLE</span><small>by Caro</small>
        </a>
        <nav aria-label="Navigation principale">
          <a href="#univers">La boutique</a>
          <a href="#galerie">Inspirations</a>
          <a href="#contact">Contact</a>
        </nav>
        <a className="header-link" href="https://www.facebook.com/stylebycaro" target="_blank" rel="noreferrer">Facebook ↗</a>
      </header>

      <section className="hero" id="accueil">
        <div className="hero-content">
          <p className="eyebrow">L’UNIVERS STYLE BY CARO</p>
          <h1>Votre style.<br /><em>Votre signature.</em></h1>
          <p className="hero-text">Découvrez un univers dédié à la mode féminine, à l’élégance et aux détails qui font la différence.</p>
          <a className="primary-button" href="#galerie">Découvrir l’univers <span>↗</span></a>
        </div>
        <div className="hero-photo">
          <img src={photos[1].src} alt={photos[1].alt} />
          <div className="photo-label">L’élégance au quotidien</div>
        </div>
      </section>

      <section className="about" id="univers">
        <p className="eyebrow">BIENVENUE CHEZ STYLE BY CARO</p>
        <h2>La mode est une façon<br /><em>d’exprimer qui vous êtes.</em></h2>
        <p>Un espace consacré aux inspirations, aux silhouettes et aux tendances. Retrouvez l’actualité de la boutique et échangez directement avec STYLE BY CARO.</p>
      </section>

      <section className="gallery-section" id="galerie">
        <div className="section-heading">
          <div><p className="eyebrow">NOTRE UNIVERS</p><h2>Inspirations mode</h2></div>
          <p>Quelques images pour présenter l’esprit de la boutique.</p>
        </div>
        <div className="gallery">
          {photos.map((photo, index) => (
            <figure className="gallery-item" key={photo.src}>
              <img src={photo.src} alt={photo.alt} loading="lazy" />
              <figcaption>STYLE BY CARO <span>0{index + 1}</span></figcaption>
            </figure>
          ))}
        </div>
        <p className="disclaimer">Images d’inspiration, non contractuelles. Les articles et disponibilités seront présentés après validation par la boutique.</p>
      </section>

      <section className="contact-section" id="contact">
        <div><p className="eyebrow">UNE QUESTION ?</p><h2>Parlons de votre<br /><em>prochain style.</em></h2></div>
        <a className="primary-button" href="https://www.facebook.com/stylebycaro" target="_blank" rel="noreferrer">Contacter la boutique <span>↗</span></a>
      </section>

      <footer>
        <a className="logo footer-logo" href="#accueil"><span>STYLE</span><small>by Caro</small></a>
        <p>© {new Date().getFullYear()} STYLE BY CARO. Tous droits réservés.</p>
        <a href="https://www.facebook.com/stylebycaro" target="_blank" rel="noreferrer">Facebook ↗</a>
      </footer>
    </main>
  );
}
