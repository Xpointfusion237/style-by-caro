import { useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { ArrowLeft, CheckCircle2, KeyRound, LockKeyhole, LogOut, ShieldCheck } from "lucide-react";

const ADMIN_EMAIL = "xpointfusion.lhd@gmail.com";

type AdminSession = { authenticated: true; email: string };

const page: CSSProperties = {
  minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px",
  background: "radial-gradient(circle at 15% 10%, #f6eddc 0, transparent 35%), #f5f3ef",
  fontFamily: "Arial, Helvetica, sans-serif", color: "#172033",
};
const card: CSSProperties = {
  width: "min(100%, 460px)", padding: "34px", borderRadius: "20px",
  border: "1px solid #e6dcc8", background: "#fff", boxShadow: "0 22px 70px #18233a18",
};
const field: CSSProperties = {
  width: "100%", height: "48px", marginTop: "7px", marginBottom: "17px",
  padding: "0 13px", border: "1px solid #d9dee7", borderRadius: "9px",
  background: "#fff", color: "#172033", fontSize: "14px", boxSizing: "border-box",
};
const primary: CSSProperties = {
  width: "100%", minHeight: "48px", border: 0, borderRadius: "9px",
  background: "#14294b", color: "#fff", fontWeight: 700, cursor: "pointer",
};
const secondary: CSSProperties = {
  width: "100%", minHeight: "44px", marginTop: "12px", border: "1px solid #e3d7c1",
  borderRadius: "9px", background: "#fbf8f1", color: "#765b2b", fontWeight: 700, cursor: "pointer",
};

export default function Admin() {
  const [mode, setMode] = useState<"login" | "setup">("login");
  const [session, setSession] = useState<AdminSession | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/session", { credentials: "same-origin", cache: "no-store" })
      .then(async response => response.ok ? response.json() as Promise<AdminSession> : null)
      .then(data => { if (data?.authenticated) setSession(data); })
      .catch(() => setMessage("Impossible de vérifier la session. Vérifiez votre connexion."));
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      const endpoint = mode === "login" ? "/api/admin/login" : "/api/admin/setup";
      if (mode === "setup" && password !== confirmPassword) {
        setError(true);
        setMessage("Les deux mots de passe ne correspondent pas.");
        setBusy(false);
        return;
      }
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "login"
          ? { email: ADMIN_EMAIL, password }
          : { email: ADMIN_EMAIL, password, setupToken }),
      });
      const data = await response.json() as { success?: boolean; email?: string; error?: string; message?: string };
      if (!response.ok) throw new Error(data.error || "La demande n'a pas abouti.");
      if (mode === "setup") {
        setMode("login");
        setPassword("");
        setConfirmPassword("");
        setSetupToken("");
        setMessage(data.message || "Compte initialisé. Connectez-vous.");
      } else {
        setSession({ authenticated: true, email: data.email || ADMIN_EMAIL });
        setPassword("");
      }
    } catch (caught) {
      setError(true);
      setMessage(caught instanceof Error ? caught.message : "Erreur de connexion.");
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    try {
      await fetch("/api/admin/logout", { method: "POST", credentials: "same-origin" });
    } finally {
      setSession(null);
      setMode("login");
      setBusy(false);
      setMessage("Vous êtes déconnecté.");
    }
  };

  return (
    <main style={page}>
      <section style={card}>
        <a href="/" style={{ display: "inline-flex", alignItems: "center", gap: "7px", color: "#687386", textDecoration: "none", fontSize: "13px", marginBottom: "24px" }}>
          <ArrowLeft size={16} /> Retour à la boutique
        </a>
        <div style={{ width: "54px", height: "54px", display: "grid", placeItems: "center", borderRadius: "50%", border: "1px solid #d8bd83", background: "#fbf7ee", color: "#a77c32", marginBottom: "15px" }}>
          {session ? <CheckCircle2 size={26} /> : mode === "setup" ? <KeyRound size={26} /> : <LockKeyhole size={26} />}
        </div>
        <div style={{ color: "#a77c32", fontSize: "11px", fontWeight: 800, letterSpacing: ".2em" }}>STYLE BY CARO</div>
        <h1 style={{ margin: "8px 0 6px", fontFamily: "Georgia, serif", fontSize: "30px", color: "#14294b" }}>
          {session ? "Accès administrateur" : mode === "setup" ? "Première activation" : "Administration"}
        </h1>
        <p style={{ margin: "0 0 22px", color: "#687386", fontSize: "14px", lineHeight: 1.55 }}>
          {session ? "Votre identité a été vérifiée. La session sécurisée est active." : mode === "setup" ? "Créez le mot de passe du compte propriétaire. Cette opération ne peut être effectuée qu'une seule fois." : "Connectez-vous pour accéder à l'espace privé de la boutique."}
        </p>

        {session ? (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "14px", border: "1px solid #dce9df", borderRadius: "10px", background: "#f3faf5", color: "#245b38", fontSize: "13px", lineHeight: 1.5 }}>
              <ShieldCheck size={21} /> Session authentifiée pour <strong>{session.email}</strong>
            </div>
            <div style={{ marginTop: "22px", display: "grid", gap: "12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <div><div style={{ color: "#a77c32", fontSize: "11px", fontWeight: 800, letterSpacing: ".14em" }}>ESPACE DE GESTION</div><h2 style={{ margin: "5px 0 0", color: "#14294b", fontSize: "21px" }}>Tableau de bord</h2></div>
                <span style={{ padding: "6px 10px", borderRadius: "20px", background: "#edf7ef", color: "#276749", fontSize: "11px", fontWeight: 700 }}>Session sécurisée</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))", gap: "10px" }}>
                {[
                  ["Catalogue", "Produits et catégories", "À configurer"],
                  ["Campagnes", "Visuels et promotions", "À configurer"],
                  ["Commandes", "Suivi des commandes", "À connecter"],
                  ["Clients", "Espace clientèle", "À connecter"],
                ].map(([name, detail, status]) => <div key={name} style={{ padding: "15px", border: "1px solid #e7eaf0", borderRadius: "12px", background: "#fff" }}><strong style={{ display: "block", color: "#182b49", fontSize: "14px" }}>{name}</strong><span style={{ display: "block", margin: "6px 0 10px", color: "#687386", fontSize: "12px" }}>{detail}</span><span style={{ color: "#9a7130", fontSize: "10px", fontWeight: 800, textTransform: "uppercase", letterSpacing: ".06em" }}>{status}</span></div>)}
              </div>
              <div style={{ padding: "15px", borderRadius: "12px", background: "#f7f8fa", border: "1px solid #e7eaf0" }}>
                <strong style={{ color: "#182b49", fontSize: "13px" }}>État de la boutique</strong>
                <p style={{ margin: "7px 0 0", color: "#687386", fontSize: "12px", lineHeight: 1.6 }}>Le panneau d'administration est ouvert. Les données du catalogue, les commandes et les statistiques apparaîtront ici après connexion de leurs modules réels. Aucun chiffre fictif n'est affiché.</p>
              </div>
              <button type="button" style={primary} onClick={() => void logout()} disabled={busy}>
                <LogOut size={16} style={{ verticalAlign: "middle", marginRight: "8px" }} /> Se déconnecter
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit}>
            <label htmlFor="admin-email" style={{ display: "block", fontSize: "13px", fontWeight: 700, color: "#26344b" }}>Adresse administrateur</label>
            <input id="admin-email" type="email" value={ADMIN_EMAIL} readOnly autoComplete="username" style={{ ...field, background: "#f7f8fa", color: "#526078" }} />
            {mode === "setup" && <>
              <label htmlFor="setup-token" style={{ display: "block", fontSize: "13px", fontWeight: 700, color: "#26344b" }}>Code d'initialisation unique</label>
              <input id="setup-token" type="password" value={setupToken} onChange={event => setSetupToken(event.target.value)} autoComplete="off" required style={field} placeholder="Code reçu pour la première activation" />
            </>}
            <label htmlFor="admin-password" style={{ display: "block", fontSize: "13px", fontWeight: 700, color: "#26344b" }}>{mode === "setup" ? "Créer un mot de passe (14 caractères minimum)" : "Mot de passe"}</label>
            <input id="admin-password" type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete={mode === "setup" ? "new-password" : "current-password"} minLength={mode === "setup" ? 14 : 1} maxLength={128} required style={field} placeholder={mode === "setup" ? "Choisissez un mot de passe robuste" : "Votre mot de passe"} />
            {mode === "setup" && <>
              <label htmlFor="admin-confirm" style={{ display: "block", fontSize: "13px", fontWeight: 700, color: "#26344b" }}>Confirmer le mot de passe</label>
              <input id="admin-confirm" type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={14} maxLength={128} required style={field} placeholder="Répétez le mot de passe" />
            </>}
            {message && <p role="alert" style={{ margin: "0 0 15px", color: error ? "#b42318" : "#276749", fontSize: "13px", lineHeight: 1.5 }}>{message}</p>}
            <button type="submit" style={{ ...primary, opacity: busy ? .65 : 1 }} disabled={busy}>
              {busy ? "Vérification..." : mode === "setup" ? "Créer le compte administrateur" : "Se connecter"}
            </button>
            <button type="button" style={secondary} onClick={() => { setMode(mode === "login" ? "setup" : "login"); setMessage(""); setError(false); }}>
              {mode === "login" ? "Première activation du compte" : "Retour à la connexion"}
            </button>
          </form>
        )}
        <div style={{ display: "flex", alignItems: "flex-start", gap: "8px", marginTop: "22px", paddingTop: "17px", borderTop: "1px solid #edf0f4", color: "#7a8493", fontSize: "11px", lineHeight: 1.55 }}>
          <ShieldCheck size={16} style={{ flex: "0 0 auto", color: "#a77c32" }} />
          Connexion protégée côté serveur. Les mots de passe sont hachés et les sessions sont conservées côté base de données.
        </div>
      </section>
    </main>
  );
}
