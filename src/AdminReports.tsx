import React from "react";
import { Boxes, CircleDollarSign, ClipboardList, Crown, Download, Package, TrendingUp, Wallet } from "lucide-react";
import { downloadCSV } from "./adminTools";

type Props = {
  data: any;
  money: (value: number) => string;
  card: React.CSSProperties;
  btn: (primary?: boolean) => React.CSSProperties;
  stat: (title: string, value: string, sub: string, icon: any) => React.ReactNode;
  vipCount: number;
};

export default function AdminReports({ data, money, card, btn, stat, vipCount }: Props) {
  const products = data.products || [];
  const invoices = data.invoices || [];
  const orders = data.orders || [];
  const customers = data.customers || [];
  const movements = data.movements || [];
  const stockCost = products.reduce((sum: number, p: any) => sum + (Number(p.stock) || 0) * (Number(p.purchase_price) || 0), 0);
  const stockRetail = products.reduce((sum: number, p: any) => sum + (Number(p.stock) || 0) * (Number(p.promo_price ?? p.sale_price) || 0), 0);
  const exportProducts = () => downloadCSV("style-by-caro-catalogue.csv", [
    ["Article", "SKU", "Code-barres", "Catégorie", "Taille", "Couleur", "Prix achat", "Prix vente", "Promotion", "Stock", "Seuil", "Fournisseur"],
    ...products.map((p: any) => [p.name, p.sku, p.barcode, p.category, p.size, p.color, p.purchase_price, p.sale_price, p.promo_price, p.stock, p.stock_alert, p.supplier])
  ]);
  const exportInvoices = () => downloadCSV("style-by-caro-factures-chargees.csv", [
    ["Numéro", "Client", "Téléphone", "Date", "Paiement", "Sous-total", "Remise", "Total"],
    ...invoices.map((i: any) => [i.invoice_number, i.customer_name, i.customer_phone, i.created_at, i.payment_method, i.subtotal, i.discount, i.total])
  ]);
  const exportOrders = () => downloadCSV("style-by-caro-commandes.csv", [
    ["Commande", "Client", "Téléphone", "Zone", "Adresse", "Statut", "Paiement", "Total", "Date"],
    ...orders.map((o: any) => [o.order_number, o.customer_name, o.customer_phone, o.delivery_zone, o.delivery_address, o.status, o.payment_status, o.total, o.created_at])
  ]);
  const exportCustomers = () => downloadCSV("style-by-caro-clients-fidelite.csv", [
    ["Nom", "Téléphone", "E-mail", "Niveau", "Points", "Achats cumulés"],
    ...customers.map((c: any) => [c.name, c.phone, c.email, c.loyalty_tier, c.loyalty_points, c.lifetime_spend])
  ]);
  const exportMovements = () => downloadCSV("style-by-caro-mouvements-stock.csv", [
    ["Article", "Type", "Quantité", "Motif", "Date"],
    ...movements.map((m: any) => [m.product_name, m.movement_type, m.quantity, m.note, m.created_at])
  ]);
  const exportExpenses = () => downloadCSV("style-by-caro-depenses-chargees.csv", [
    ["Libellé", "Catégorie", "Montant", "Date"],
    ...(data.expenses || []).map((e: any) => [e.label, e.category, e.amount, e.created_at])
  ]);
  const exportButton = (label: string, count: number, action: () => void) => (
    <button type="button" style={{ ...btn(), justifyContent: "flex-start", width: "100%" }} onClick={action}>
      <Download size={15} /> {label} ({count})
    </button>
  );
  return <>
    <div style={{ marginBottom: 18 }}>
      <h2 style={{ fontSize: 21, color: "#172b49", margin: "0 0 5px" }}>Rapports & exports</h2>
      <p style={{ color: "#758196", fontSize: 12, margin: 0 }}>Pilotage de l'activité, valorisation du stock et extraction des données réellement enregistrées.</p>
    </div>
    <div className="stats">
      {stat("Chiffre d'affaires du mois", money(data.month_summary.revenue), "Factures encaissées", TrendingUp)}
      {stat("Marge brute estimée", money(data.month_summary.gross_profit), "Selon les coûts d'achat saisis", CircleDollarSign)}
      {stat("Valeur du stock au coût", money(stockCost), "Quantité × prix d'achat", Boxes)}
      {stat("Valeur potentielle de vente", money(stockRetail), "Stock × prix public actuel", Package)}
    </div>
    <div className="two" style={{ alignItems: "start", marginTop: 18 }}>
      <div style={card}>
        <h3 style={{ fontSize: 15, margin: "0 0 12px" }}>Meilleures ventes — données chargées</h3>
        {(data.top_products || []).length ? data.top_products.slice(0, 10).map((p: any, i: number) => (
          <div key={p.product_name} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 0", borderBottom: "1px solid #edf0f4", fontSize: 12 }}>
            <span><b>{i + 1}. {p.product_name}</b><small style={{ display: "block", color: "#8792a1" }}>{p.quantity} unité(s) vendue(s)</small></span>
            <b>{money(p.revenue)}</b>
          </div>
        )) : <p style={{ fontSize: 13, color: "#8792a1" }}>Les meilleures ventes apparaîtront après les premiers encaissements.</p>}
        <p style={{ fontSize: 10, color: "#8993a1", lineHeight: 1.5, marginTop: 12 }}>Les marges restent indicatives lorsque les prix d'achat ne sont pas renseignés.</p>
      </div>
      <div style={card}>
        <h3 style={{ fontSize: 15, margin: "0 0 12px" }}>Exporter les données</h3>
        <p style={{ fontSize: 12, color: "#7b8797", lineHeight: 1.5 }}>Fichiers CSV compatibles avec Excel et LibreOffice. Chaque export correspond aux données actuellement chargées dans l'administration.</p>
        <div style={{ display: "grid", gap: 9 }}>
          {exportButton("Catalogue et inventaire", products.length, exportProducts)}
          {exportButton("Factures chargées", invoices.length, exportInvoices)}
          {exportButton("Commandes", orders.length, exportOrders)}
          {exportButton("Clients et fidélité", customers.length, exportCustomers)}
          {exportButton("Mouvements de stock", movements.length, exportMovements)}
          {exportButton("Dépenses chargées", (data.expenses || []).length, exportExpenses)}
        </div>
      </div>
    </div>
    <div style={{ ...card, marginTop: 18 }}>
      <h3 style={{ fontSize: 15, margin: "0 0 12px" }}>Indicateurs de gestion</h3>
      <div className="stats">
        {stat("Dépenses du mois", money(data.month_summary.expenses), "Charges enregistrées", Wallet)}
        {stat("Résultat estimé", money(data.month_summary.gross_profit - data.month_summary.expenses), "Marge brute moins dépenses", CircleDollarSign)}
        {stat("Commandes en attente", String(orders.filter((o: any) => o.status === "pending").length), "À confirmer", ClipboardList)}
        {stat("Clients VIP", String(vipCount), "Seuil d'achats cumulés atteint", Crown)}
      </div>
    </div>
  </>;
}
