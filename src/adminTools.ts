export type ExportOrder = {
  order_number: string; customer_name: string; customer_phone: string;
  delivery_address: string; delivery_zone: string; status: string;
  payment_status: string; subtotal?: number; delivery_fee?: number;
  total: number; created_at: string; notes?: string;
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

function renderOrderDocument(order: ExportOrder, mode: "preparation" | "delivery") {
  const popup = window.open("", "_blank", "width=820,height=950");
  if (!popup) return false;
  const esc = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch] || ch));
  const money = (value: number) => new Intl.NumberFormat("fr-FR", {
    style: "currency", currency: "XOF", maximumFractionDigits: 0
  }).format(Number(value) || 0);
  const prep = mode === "preparation";
  const rows = (order.items || []).map(item =>
    "<tr><td>" + esc(item.product_name) + "</td><td>" + esc(item.sku || "—") +
    "</td><td class='qty'>" + esc(item.quantity) + "</td>" +
    (prep ? "<td class='check'>☐</td>" : "<td>" + money(item.line_total) + "</td>") + "</tr>"
  ).join("");
  const fee = Number(order.delivery_fee) || 0;
  const html = [
    "<!doctype html><html lang='fr'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>",
    prep ? "Bon de préparation" : "Bon de livraison", " · ", esc(order.order_number),
    "</title><style>*{box-sizing:border-box}body{font:14px Arial,sans-serif;color:#172033;padding:28px;max-width:900px;margin:auto}",
    ".head{display:flex;justify-content:space-between;gap:16px;border-bottom:3px solid #14294b;padding-bottom:16px}",
    "h1{font-size:22px;margin:0 0 5px;color:#14294b}.kind{font-size:12px;font-weight:800;letter-spacing:.12em;color:#9a7435}",
    ".number{font-size:17px;font-weight:800;text-align:right}.muted{color:#667085;font-size:11px;line-height:1.6}",
    ".meta{display:grid;grid-template-columns:1fr 1fr;gap:9px 24px;margin:20px 0;padding:14px;background:#f6f7f9;border-radius:8px;line-height:1.6}",
    ".meta b{color:#14294b}.wide{grid-column:1/-1}table{width:100%;border-collapse:collapse;margin-top:18px}",
    "th,td{text-align:left;padding:11px 8px;border-bottom:1px solid #dfe3e9}th{background:#eef1f5;font-size:11px;text-transform:uppercase}",
    ".qty{text-align:center;font-size:16px;font-weight:800}.check{text-align:center;font-size:20px;width:58px}",
    ".totals{margin:18px 0 0 auto;width:min(320px,100%);line-height:2}.totals div{display:flex;justify-content:space-between;gap:12px}",
    ".grand{border-top:2px solid #14294b;padding-top:7px;font-size:18px;font-weight:800}.checks{margin-top:24px;padding:15px;border:1px solid #d9dee6;border-radius:8px;line-height:2}",
    ".signatures{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-top:35px}.signature{height:90px;border:1px solid #cfd5de;border-radius:7px;padding:10px;font-size:12px;color:#536176}",
    ".foot{margin-top:24px;padding-top:10px;border-top:1px solid #e2e5ea;color:#778194;font-size:10px}@media print{body{padding:0}}",
    "@media(max-width:560px){body{padding:12px}.meta{grid-template-columns:1fr}.wide{grid-column:auto}.head{flex-direction:column}.number{text-align:left}}</style></head><body>",
    "<div class='head'><div><h1>STYLE BY CARO</h1><div class='kind'>", prep ? "BON DE PRÉPARATION" : "BON DE LIVRAISON",
    "</div><div class='muted'>Document de suivi des commandes</div></div><div><div class='number'>", esc(order.order_number),
    "</div><div class='muted'>Émis le ", esc(new Date(order.created_at + "Z").toLocaleString("fr-FR")), "</div></div></div>",
    "<div class='meta'><div><b>Client</b><br>", esc(order.customer_name), "</div><div><b>Téléphone</b><br>", esc(order.customer_phone),
    "</div><div><b>Quartier / zone</b><br>", esc(order.delivery_zone || "Non renseigné"), "</div><div><b>Adresse</b><br>",
    esc(order.delivery_address || "Retrait en boutique"), "</div><div><b>Statut</b><br>", esc(order.status),
    "</div><div><b>Paiement</b><br>", order.payment_status === "paid" ? "Déjà payé" : "À encaisser",
    "</div>", order.notes ? "<div class='wide'><b>Consigne</b><br>" + esc(order.notes) + "</div>" : "", "</div>",
    "<table><thead><tr><th>Article</th><th>Référence</th><th>Quantité</th><th>", prep ? "Contrôle" : "Montant",
    "</th></tr></thead><tbody>", rows, "</tbody></table>",
    prep
      ? "<div class='checks'><b>Contrôle de préparation</b><br>☐ Référence et variante vérifiées<br>☐ Quantités vérifiées<br>☐ Articles sans défaut<br>☐ Emballage terminé<br>☐ Commande complète avant remise</div>"
      : "<div class='totals'><div><span>Sous-total articles</span><b>" + money(order.subtotal ?? (order.total - fee)) +
        "</b></div><div><span>Frais de livraison</span><b>" + money(fee) +
        "</b></div><div class='grand'><span>Total à régler</span><b>" + money(order.total) +
        "</b></div><div><span>Situation</span><b>" + (order.payment_status === "paid" ? "DÉJÀ PAYÉ" : "À ENCAISSER") +
        "</b></div></div><div class='checks'><b>Confirmation de remise</b><br>☐ Colis remis au destinataire<br>☐ Montant reçu si paiement à la livraison<br>☐ Client informé</div>",
    "<div class='signatures'><div class='signature'>", prep ? "Préparé par :" : "Livreur :", "<br><br>Nom et signature</div><div class='signature'>",
    prep ? "Contrôlé par :" : "Client / destinataire :", "<br><br>Nom, signature et date</div></div>",
    "<div class='foot'>Style By Caro · Document ", prep ? "de préparation interne" : "de livraison", " · ", esc(order.order_number),
    "</div><script>window.addEventListener('load',()=>{window.focus();window.print()})</script></body></html>"
  ].join("");
  popup.document.open(); popup.document.write(html); popup.document.close();
  return true;
}

export function printPreparationSlip(order: ExportOrder) {
  return renderOrderDocument(order, "preparation");
}

export function printDeliverySlip(order: ExportOrder) {
  return renderOrderDocument(order, "delivery");
}
