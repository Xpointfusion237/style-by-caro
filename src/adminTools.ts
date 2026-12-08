export type ExportOrder = {
  order_number: string; customer_name: string; customer_phone: string;
  delivery_address: string; delivery_zone: string; status: string;
  payment_status: string; total: number; created_at: string;
  items: Array<{ product_name: string; sku: string; quantity: number; line_total: number }>;
};

const cell = (value: unknown) => '"' + String(value ?? "").replace(/"/g, '""') + '"';

export function downloadCSV(filename: string, rows: unknown[][]) {
  const csv = rows.map(row => row.map(cell).join(";")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function printOrderSlip(order: ExportOrder) {
  const popup = window.open("", "_blank", "width=760,height=900");
  if (!popup) return false;
  const esc = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch] || ch));
  const money = (value: number) => new Intl.NumberFormat("fr-FR", {
    style: "currency", currency: "XOF", maximumFractionDigits: 0
  }).format(Number(value) || 0);
  const rows = (order.items || []).map(item =>
    "<tr><td>" + esc(item.product_name) + "</td><td>" + esc(item.sku || "—") +
    "</td><td>" + esc(item.quantity) + "</td><td>" + money(item.line_total) + "</td></tr>"
  ).join("");
  const html = [
    "<!doctype html><html lang='fr'><head><meta charset='utf-8'><title>Bon ",
    esc(order.order_number),
    "</title><style>body{font:14px Arial,sans-serif;color:#172033;padding:32px}h1{font-size:22px;margin:0}.head{display:flex;justify-content:space-between;border-bottom:2px solid #14294b;padding-bottom:16px}small{color:#667085}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{text-align:left;padding:10px 6px;border-bottom:1px solid #ddd}th{background:#f3f4f6}.meta{margin-top:20px;line-height:1.8}.total{text-align:right;font-size:18px;font-weight:bold;margin-top:20px}.check{margin-top:28px;border:1px solid #ddd;padding:18px;height:80px}@media print{body{padding:0}}</style></head><body>",
    "<div class='head'><div><h1>STYLE BY CARO</h1><small>Bon de préparation / livraison</small></div><div><b>",
    esc(order.order_number), "</b><br><small>",
    esc(new Date(order.created_at + "Z").toLocaleString("fr-FR")),
    "</small></div></div><div class='meta'><b>Client :</b> ", esc(order.customer_name),
    "<br><b>Téléphone :</b> ", esc(order.customer_phone),
    "<br><b>Zone :</b> ", esc(order.delivery_zone || "—"),
    "<br><b>Adresse :</b> ", esc(order.delivery_address || "Retrait boutique"),
    "<br><b>Statut :</b> ", esc(order.status), " · <b>Paiement :</b> ",
    order.payment_status === "paid" ? "Payé" : "À encaisser",
    "</div><table><thead><tr><th>Article</th><th>Référence</th><th>Qté</th><th>Montant</th></tr></thead><tbody>",
    rows, "</tbody></table><div class='total'>Total : ", money(order.total),
    "</div><div class='check'>Contrôle préparation : ☐ Articles vérifiés &nbsp; ☐ Emballage fait &nbsp; ☐ Client livré</div><p><small>Document interne — conserver avec la commande.</small></p></body></html>"
  ].join("");
  popup.document.write(html);
  popup.document.close();
  popup.focus();
  popup.print();
  return true;
}
