import type { CSSProperties } from "react";
import { ArrowLeft, LayoutDashboard, Package, Megaphone, ShoppingCart, Users, Store, AlertTriangle } from "lucide-react";

const page: CSSProperties = {
  minHeight: "100vh", padding: "28px", background: "radial-gradient(circle at 12% 8%, #f6eddc 0, transparent 34%), #f5f3ef",
  fontFamily: "Arial, Helvetica, sans-serif", color: "#172033",
};
const card: CSSProperties = {
  padding: "22px", borderRadius: "16px", border: "1px solid #e7eaf0",
  background: "#fff", boxShadow: "0 8px 28px #18233a0b",
};

const modules = [
  { name: "Catalogue", detail: "Produits, catégories et stocks", status: "À construire", icon: Package },
  { name: "Campagnes", detail: "Bannières, visuels et promotions", status: "À construire", icon: Megaphone },
  { name: "Commandes", detail: "Commandes et suivi client", status: "À connecter", icon: ShoppingCart },
  { name: "Clients", detail: "Fiches clients et demandes", status: "À connecter", icon: Users },
];

export default function Admin() {
  return (
    <main style={page}>
      <div style={{ maxWidth: "1180px", margin: "0 auto" }}>
        <a href="/" style={{ display: "inline-flex", alignItems: "center", gap: "8px", marginBottom: "25px", color: "#687386", textDecoration: "none", fontSize: "13px" }}>
          <ArrowLeft size={17} /> Retour à la boutique
        </a>

        <header style={{ ...card, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "18px", flexWrap: "wrap", marginBottom: "18px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "15px" }}>
            <div style={{ width: "54px", height: "54px", display: "grid", placeItems: "center", borderRadius: "14px", background: "#14294b", color: "#fff" }}>
              <LayoutDashboard size={26} />
            </div>
            <div>
              <div style={{ color: "#a77c32", fontSize: "11px", fontWeight: 800, letterSpacing: ".2em" }}>STYLE BY CARO</div>
              <h1 style={{ margin: "5px 0 0", color: "#14294b", fontFamily: "Georgia, serif", fontSize: "clamp(25px,4vw,34px)" }}>Tableau de bord</h1>
              <p style={{ margin: "5px 0 0", color: "#687386", fontSize: "13px" }}>Espace de travail de la boutique</p>
            </div>
          </div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: "9px 12px", borderRadius: "9px", background: "#fff4e5", color: "#8a4b08", fontSize: "12px", fontWeight: 700 }}>
            <AlertTriangle size={16} /> Mode travail temporaire
          </div>
        </header>

        <section style={{ ...card, marginBottom: "18px", borderColor: "#f0d4a9", background: "#fffaf2" }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: "11px", color: "#80520e" }}>
            <AlertTriangle size={19} style={{ flex: "0 0 auto", marginTop: "2px" }} />
            <div>
              <strong style={{ fontSize: "13px" }}>Accès administrateur provisoirement ouvert</strong>
              <p style={{ margin: "5px 0 0", fontSize: "12px", lineHeight: 1.6 }}>L'authentification est désactivée temporairement à la demande du propriétaire pour poursuivre la construction. Toute personne connaissant l'adresse /admin peut accéder à cet écran. La protection devra être réactivée avant la mise en production publique.</p>
            </div>
          </div>
        </section>

        <section style={{ display: "flex", alignItems: "center", gap: "9px", margin: "28px 0 14px", color: "#14294b" }}>
          <Store size={19} />
          <h2 style={{ margin: 0, fontSize: "18px" }}>Gestion de la boutique</h2>
        </section>

        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,230px),1fr))", gap: "14px" }}>
          {modules.map(({ name, detail, status, icon: Icon }) => (
            <article key={name} style={{ ...card, minHeight: "145px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
                <div style={{ width: "42px", height: "42px", display: "grid", placeItems: "center", borderRadius: "11px", background: "#f7f3eb", color: "#9a7130" }}><Icon size={21} /></div>
                <span style={{ padding: "6px 9px", borderRadius: "20px", background: "#f5f6f8", color: "#687386", fontSize: "10px", fontWeight: 800 }}>{status}</span>
              </div>
              <h3 style={{ margin: "16px 0 5px", color: "#182b49", fontSize: "16px" }}>{name}</h3>
              <p style={{ margin: 0, color: "#687386", fontSize: "12px", lineHeight: 1.5 }}>{detail}</p>
            </article>
          ))}
        </section>

        <section style={{ ...card, marginTop: "18px" }}>
          <strong style={{ color: "#182b49", fontSize: "14px" }}>État du projet</strong>
          <p style={{ margin: "8px 0 0", color: "#687386", fontSize: "13px", lineHeight: 1.7 }}>Le tableau de bord est accessible. Les modules Catalogue, Campagnes, Commandes et Clients restent à développer et à relier à leurs données réelles. Aucun faux produit, chiffre ou commande n'est affiché.</p>
        </section>
      </div>
    </main>
  );
}
