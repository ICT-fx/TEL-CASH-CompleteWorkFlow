import { createAdminClient } from '@/lib/supabase-admin';
import { isAllowedPhone } from '@/lib/catalogModels';
import { colorLabelFr } from '@/lib/colors';
import { prettyModelName } from '@/lib/homeModels';
import { dedupeVariants, itemGroupId, itemGroupTitle, variantOptions } from '@/lib/merchantFeed';
import { resolveProductImage } from '@/lib/productImage';
import { productUrl } from '@/lib/productUrl';
import { displayGradeLabelFr } from '@/lib/products';
import { SHIPPING_FEE_EUR, merchantAvailability, sellToOrderAvailabilityDate } from '@/lib/shipping';
import type { RawProduct } from '@/lib/productVariants';

// Flux RSS 2.0 / Google Merchant Center : une entrée par SKU vendable (prix > 0,
// non grisé fournisseur — la vue v_catalog_products ne contient que source='manual').
//
// 07/12/2026 :
//  - pagination .range() par 1000 (plafond PostgREST) : avant, le flux était
//    tronqué aux 1000 premières lignes (~2 300 SKU en base) ;
//  - disponibilité réelle : « in_stock » si stock boutique > 0, sinon
//    « backorder » + availability_date (vente sur commande, cf. lib/shipping.ts).
//    Spec Google : availability_date obligatoire pour backorder ; la même
//    disponibilité est déclarée dans le JSON-LD de la fiche (cohérence exigée).
//
// 30/12/2026 : variantes regroupées par modèle (item_group_id, cf. lib/merchantFeed.ts).
// Lecture seule, aucune écriture. À brancher dans Merchant Center par Yanis.

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://telandcash.fr';

export const revalidate = 3600;

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function GET() {
  let rows: RawProduct[] = [];
  try {
    const supabase = createAdminClient();
    const PAGE = 1000;
    for (let from = 0; from <= 50_000; from += PAGE) {
      const { data, error } = await supabase
        .from('v_catalog_products')
        .select('*')
        .eq('is_active', true)
        .order('id', { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) throw error;
      rows.push(...((data as RawProduct[]) || []));
      if (!data || data.length < PAGE) break;
    }
  } catch {
    // Panne DB : flux vide plutôt qu'un flux partiel (évite de dépublier des
    // articles à tort dans Merchant Center sur une lecture incomplète).
    rows = [];
  }

  const items: string[] = [];
  const availabilityDate = sellToOrderAvailabilityDate();
  const sellable = rows.filter((p) => {
    const cat = String(p.category || '').toLowerCase();
    if (cat === 'accessoires' || p.category_id === 'a0000000-0000-0000-0000-000000000002') return false;
    if (!isAllowedPhone(p.brand, p.model)) return false;
    const price = Number(p.price);
    return Number.isFinite(price) && price > 0 && !p.greyed_by_supplier;
  });
  for (const p of dedupeVariants(sellable)) {
    const price = Number(p.price);

    const img = resolveProductImage(
      { brand: p.brand, model: p.model, images: p.images || [] },
      p.color,
    );
    if (img.startsWith('data:')) continue; // pas de placeholder dans le flux
    const imageUrl = img.startsWith('http') ? img : `${BASE_URL}${img}`;

    // Même nom et même couleur (en français) que sur la fiche liée.
    const name = `${p.brand} ${prettyModelName(p.model || '')}`.trim();
    const color = p.color ? colorLabelFr(p.color) : null;
    const grade = displayGradeLabelFr(p.grade);
    const title = [name, p.storage_capacity, color, grade !== 'Inconnu' ? grade : null]
      .filter(Boolean)
      .join(' ');
    const description = `${name} reconditionné, testé et certifié en France, garanti 24 mois.`;

    const options = variantOptions(p)
      .map((o) => `
      <g:variant_option>
        <g:name>${esc(o.name)}</g:name>
        <g:value>${esc(o.value)}</g:value>
      </g:variant_option>`)
      .join('');

    items.push(`    <item>
      <g:id>${esc(p.id)}</g:id>
      <g:item_group_id>${esc(itemGroupId(p))}</g:item_group_id>
      <g:item_group_title>${esc(itemGroupTitle(p))}</g:item_group_title>${options}
      <g:title>${esc(`${title} — reconditionné`)}</g:title>
      <g:description>${esc(description)}</g:description>
      <g:link>${esc(`${BASE_URL}${productUrl(p)}`)}</g:link>
      <g:image_link>${esc(imageUrl)}</g:image_link>
      <g:availability>${merchantAvailability(p.stock)}</g:availability>${merchantAvailability(p.stock) === 'backorder' ? `\n      <g:availability_date>${availabilityDate}</g:availability_date>` : ''}
      <g:condition>refurbished</g:condition>
      <g:price>${price.toFixed(2)} EUR</g:price>
      <g:brand>${esc(String(p.brand || ''))}</g:brand>
      <g:identifier_exists>no</g:identifier_exists>${color ? `\n      <g:color>${esc(color)}</g:color>` : ''}
      <g:shipping>
        <g:country>FR</g:country>
        <g:price>${SHIPPING_FEE_EUR.toFixed(2)} EUR</g:price>
      </g:shipping>
    </item>`);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>TEL &amp; CASH</title>
    <link>${esc(BASE_URL)}</link>
    <description>Smartphones reconditionnés — TEL &amp; CASH, Angers</description>
${items.join('\n')}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
