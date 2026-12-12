import React, { useState } from "react";
import { Boxes, CircleDollarSign, ClipboardList, Crown, Download, Package, TrendingUp, Wallet } from "lucide-react";
import { downloadCSV } from "./adminTools";

type Props = {
  data: any;
  canViewFinance: boolean;
  money: (value: number) => string;
  card: React.CSSProperties;
  btn: (primary?: boolean) => React.CSSProperties;
  stat: (title: string, value: string, sub: string, icon: any) => React.ReactNode;
  vipCount: number;
};

export default function AdminReports({ data, canViewFinance, money, card, btn, stat, vipCount }: Props) {
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));

  const products = data.products || [];
  const invoices = data.invoices || [];
  const orders = data.orders || [];
  const customers = data.customers || [];
  const movements = data.movements || [];
  const monthInvoices = invoices.filter((i: any) => i.status === "paid" && String(i.created_at || "").slice(0, 7) === selectedMonth);
  const monthExpenses = (data.expenses || []).filter((e: any) => String(e.created_at || "").slice(0, 7) === selectedMonth);
  const monthRevenue = monthInvoices.reduce((sum: number, i: any) => sum + (Number(i.total) || 0), 0);
  const monthExpensesTotal = monthExpenses.reduce((sum: number, e: any) => sum + (Number(e.amount) || 0), 0);
  const monthGrossProfit = monthInvoices.reduce((sum: number, invoice: any) => sum + (invoice.items || []).reduce((v: number, item: any) => v + (Number(item.line_total) || 0) - (Number(item.unit_cost) || 0) * (Number(item.quantity) || 0), 0), 0);
  const monthNetEstimate = monthGrossProfit - monthExpensesTotal;
  const expenseTotals = new Map<string, number>();
  monthExpenses.forEach((expense: any) => {
    const category = String(expense.category || "Autre");
    expenseTotals.set(category, (expenseTotals.get(category) || 0) + (Number(expense.amount) || 0));
  });
  const expenseCategories: [string, number][] = Array.from(expenseTotals.entries()).sort((a: [string, number], b: [string, number]) => b[1] - a[1]);
  const exportMonthlyBalance = () => downloadCSV("style-by-caro-bilan-" + selectedMonth + ".csv", [
    ["Mois", "Chiffre d'affaires encaissé", "Nombre de factures encaissées", "Marge brute estimée", "Dépenses enregistrées", "Résultat estimé"],
    [selectedMonth, monthRevenue, monthInvoices.length, monthGrossProfit, monthExpensesTotal, monthNetEstimate]
  ]);
  const exportMonthlyExpenses = () => downloadCSV("style-by-caro-detail-depenses-" + selectedMonth + ".csv", [
    ["Date", "Libellé", "Catégorie", "Montant FCFA"],
    ...monthExpenses.slice().sort((a: any, b: any) => String(b.created_at).localeCompare(String(a.created_at))).map((e: any) => [e.created_at, e.label, e.category, e.amount])
  ]);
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
  return <div className="report-root"><style>{`.report-root{min-width:0}.report-root h2,.report-root h3{letter-spacing:-.02em}.report-root input{max-width:100%;border-color:#e1e5eb!important;border-radius:7px!important;box-shadow:none!important}.report-root input:focus{outline:2px solid #d8b66f55;border-color:#c6a35d!important}.report-root button{border-radius:7px!important;transition:background .15s ease,border-color .15s ease,transform .15s ease}.report-root button:active{transform:translateY(1px)}.report-root table{min-width:520px;border-collapse:separate!important;border-spacing:0!important}.report-root th{background:#f8f9fb;color:#778397!important;font-size:10px;font-weight:750;letter-spacing:.04em;text-transform:uppercase;border-bottom:1px solid #e5e9ef}.report-root td{border-bottom:1px solid #eef1f4}.report-root .two>div{min-width:0}@media(max-width:640px){.report-root .two{grid-template-columns:1fr}.report-root button{max-width:100%;white-space:normal}}`}</style>
    <div style={{ marginBottom: 18 }}>
      <h2 style={{ fontSize: 21, color: "#172b49", margin: "0 0 5px" }}>Rapports & exports</h2>
      <p style={{ color: "#758196", fontSize: 12, margin: 0 }}>Pilotage de l'activité, valorisation du stock et extraction des données réellement enregistrées.</p>
    </div>
    {canViewFinance && <div style={{ ...card, marginBottom: 14, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
      <div><b style={{ color: "#172b49", fontSize: 13 }}>Période du bilan</b><small style={{ display: "block", color: "#8792a1", marginTop: 4 }}>Les calculs utilisent les factures encaissées et dépenses chargées pour ce mois.</small></div>
      <input aria-label="Mois du bilan" type="month" value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)} style={{ border: "1px solid #dce2e9", borderRadius: 8, padding: "9px 11px", font: "inherit", color: "#172b49" }} />
    </div>}
    {canViewFinance && <div className="stats">
      {stat("Chiffre d'affaires encaissé", money(monthRevenue), monthInvoices.length + " facture(s)", TrendingUp)}
      {stat("Marge brute estimée", money(monthGrossProfit), "Selon les coûts d'achat saisis", CircleDollarSign)}
      {stat("Dépenses enregistrées", money(monthExpensesTotal), monthExpenses.length + " dépense(s)", Wallet)}
      {stat("Résultat estimé", money(monthNetEstimate), "Marge brute moins dépenses", CircleDollarSign)}
      {stat("Valeur du stock au coût", money(stockCost), "Quantité × prix d'achat", Boxes)}
      {stat("Valeur potentielle de vente", money(stockRetail), "Stock × prix public actuel", Package)}
    </div>}
    {canViewFinance && <div style={{ ...card, marginTop: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <h3 style={{ fontSize: 15, margin: 0 }}>Bilan mensuel — {selectedMonth}</h3>
        <button type="button" style={btn(true)} onClick={exportMonthlyBalance}><Download size={15} /> Exporter le bilan CSV</button>
      </div>
      <p style={{ fontSize: 11, color: "#8792a1", margin: "8px 0 12px" }}>Ce résultat est une estimation de gestion, pas un bilan comptable certifié. Les factures non encaissées sont exclues du chiffre d'affaires.</p>
      <div style={{ display: "grid", gap: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><span>Chiffre d'affaires encaissé</span><b>{money(monthRevenue)}</b></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><span>Marge brute estimée</span><b>{money(monthGrossProfit)}</b></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><span>Dépenses enregistrées</span><b>{money(monthExpensesTotal)}</b></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, borderTop: "1px solid #e8edf2", paddingTop: 10 }}><b>Résultat estimé</b><b>{money(monthNetEstimate)}</b></div>
      </div>
    </div>}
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
    {canViewFinance && <div style={{ ...card, marginTop: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <h3 style={{ fontSize: 15, margin: 0 }}>Détail des dépenses — {selectedMonth}</h3>
        <button type="button" style={btn()} onClick={exportMonthlyExpenses} disabled={!monthExpenses.length}><Download size={15} /> Exporter les dépenses CSV</button>
      </div>
      {expenseCategories.length ? <div style={{ display: "grid", gap: 7, margin: "12px 0" }}>{expenseCategories.map(([category, amount]) => <div key={category} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12 }}><span>{category}</span><b>{money(amount)}</b></div>)}</div> : <p style={{ fontSize: 12, color: "#8792a1", margin: "12px 0" }}>Aucune dépense enregistrée pour ce mois dans les données chargées.</p>}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
          <thead><tr style={{ textAlign: "left", color: "#8792a1" }}><th style={{ padding: "8px 5px" }}>Date</th><th style={{ padding: "8px 5px" }}>Libellé</th><th style={{ padding: "8px 5px" }}>Catégorie</th><th style={{ padding: "8px 5px", textAlign: "right" }}>Montant</th></tr></thead>
          <tbody>{monthExpenses.slice().sort((a: any, b: any) => String(b.created_at).localeCompare(String(a.created_at))).map((e: any) => <tr key={e.id} style={{ borderTop: "1px solid #edf0f4" }}><td style={{ padding: "8px 5px", whiteSpace: "nowrap" }}>{e.created_at ? new Date(e.created_at).toLocaleDateString("fr-FR") : "—"}</td><td style={{ padding: "8px 5px" }}>{e.label}</td><td style={{ padding: "8px 5px" }}>{e.category}</td><td style={{ padding: "8px 5px", textAlign: "right", whiteSpace: "nowrap" }}>{money(Number(e.amount) || 0)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>}
    {canViewFinance && <div style={{ ...card, marginTop: 18 }}>
      <h3 style={{ fontSize: 15, margin: "0 0 12px" }}>Indicateurs de gestion</h3>
      <div className="stats">
        {stat("Dépenses du mois", money(data.month_summary.expenses), "Charges enregistrées", Wallet)}
        {stat("Résultat estimé", money(data.month_summary.gross_profit - data.month_summary.expenses), "Marge brute moins dépenses", CircleDollarSign)}
        {stat("Commandes en attente", String(orders.filter((o: any) => o.status === "pending").length), "À confirmer", ClipboardList)}
        {stat("Clients VIP", String(vipCount), "Seuil d'achats cumulés atteint", Crown)}
      </div>
    </div>}
  </div>;
}
