# Style By Caro

Boutique e-commerce responsive, développée avec React, TypeScript et Vite.

## Stack
- React + TypeScript
- Vite
- Lucide React
- Cloudflare Pages / Workers (publication)
- Cloudflare D1 et R2 prévus pour le backend catalogue, clients et commandes

## Développement
\`\`\`bash
npm install
npm run dev
\`\`\`

## Vérification de production
\`\`\`bash
npm run build
npm run preview
\`\`\`

## Déploiement Cloudflare Pages
Le dossier de publication est \`dist\`. La configuration Cloudflare est dans \`wrangler.jsonc\`.

## État des fonctionnalités
La recherche, le filtrage, les favoris et le panier sont actuellement côté interface et utilisent les données d'exemple de la maquette. Aucun paiement, stock ou commande réelle n'est encore activé. Le backend sera ajouté avant l'ouverture commerciale.