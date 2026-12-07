// Module serveur uniquement (clé service role) : ne jamais l'importer depuis un composant 'use client'.
import { cache } from 'react';
import { createAdminClient } from '@/lib/supabase-admin';
import { isAllowedPhone } from '@/lib/catalogModels';
import { buildModels, type ApiProduct, type HomeModel } from '@/lib/homeModels';

// Catalogue « cartes » lu CÔTÉ SERVEUR, mêmes règles que GET /api/products
// ?limit=all&fields=card (route publique utilisée jusqu'ici par l'accueil en
// client) : vue v_catalog_products, is_active, source='manual', iPhone < 11
// exclus, modèles entièrement grisés fournisseur masqués. Lecture seule.
//
// Sert au rendu initial (HTML) de l'accueil et des pages locales : les liens
// produits et les prix « dès » sont visibles par Google sans JavaScript, et le
// navigateur n'a plus à télécharger ~1,1 Mo de JSON pour afficher 8 cartes.
// Tolérant aux pannes : renvoie [] (les composants retombent alors sur le
// chargement client d'avant).

const CARD_COLUMNS =
  'id,brand,model,storage_capacity,color,grade,price,stock,images,category,greyed_by_supplier';

export const getStorefrontCardProducts = cache(async (): Promise<ApiProduct[]> => {
  try {
    const supabase = createAdminClient();
    const PAGE = 1000;
    const rows: ApiProduct[] = [];
    for (let from = 0; from <= 50_000; from += PAGE) {
      const { data, error } = await supabase
        .from('v_catalog_products')
        .select(CARD_COLUMNS)
        .eq('is_active', true)
        .eq('source', 'manual')
        .order('id', { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) throw error;
      rows.push(...((data as unknown as ApiProduct[]) || []));
      if (!data || data.length < PAGE) break;
    }
    const allowed = rows.filter((p) => isAllowedPhone(p.brand, p.model));
    const modelHasStock = new Set<string>();
    for (const p of allowed) if (!p.greyed_by_supplier) modelHasStock.add(`${p.brand}|||${p.model}`);
    return allowed.filter((p) => modelHasStock.has(`${p.brand}|||${p.model}`));
  } catch {
    return [];
  }
});

/** Modèles vitrine (une entrée par modèle avec vraie photo et prix « dès »). */
export const getStorefrontModels = cache(async (): Promise<HomeModel[]> => {
  return buildModels(await getStorefrontCardProducts());
});
