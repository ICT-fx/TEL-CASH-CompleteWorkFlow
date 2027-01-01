import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { createAdminClient } from '@/lib/supabase-admin';
import { getCatalogModelLinks } from '@/lib/catalogModelLinks';
import {
  UUID_RE,
  modelKeyFromSlug,
  productSlug,
  suffixFromSlug,
  uuidRangeFromSuffix,
} from '@/lib/productUrl';

// Fiche d'une variante retirée du catalogue (URL encore connue de Google ou
// partagée) : on cherche le MÊME modèle encore en vente, à son URL stable (celle
// du sitemap). Jamais d'équivalent approximatif : pas de même modèle → 404.

// Un lien par modèle, gardé 1 h : les robots qui insistent sur d'anciennes URLs
// ne doivent pas relire tout le catalogue à chaque 404.
const getCachedModelPaths = unstable_cache(
  async () => {
    const links = await getCatalogModelLinks();
    // Liste vide = panne de lecture : on lève pour ne pas mettre ce vide en cache.
    if (links.length === 0) throw new Error('catalogue indisponible');
    return links.map((l) => l.href);
  },
  ['retired-product-model-paths'],
  { revalidate: 3600 },
);

// Chemin du même modèle parmi `paths`, ou null. Exclut l'URL demandée (boucle).
export function pickReplacementPath(slug: string, paths: string[]): string | null {
  const key = modelKeyFromSlug(slug);
  if (!key) return null;
  const match = paths.find((p) => modelKeyFromSlug(p.replace('/products/', '')) === key);
  return match && match !== `/products/${slug}` ? match : null;
}

// cache() : generateMetadata et la page attendent la même recherche.
export const findReplacementPath = cache(async (param: string): Promise<string | null> => {
  try {
    const supabase = createAdminClient();
    let slug = param;

    // Une erreur de lecture passagère ne doit jamais produire de redirection
    // permanente : on n'avance que si la base confirme l'absence de la variante.
    if (UUID_RE.test(param)) {
      const { data, error } = await supabase
        .from('products')
        .select('id, brand, model, storage_capacity, grade, is_active')
        .eq('id', param)
        .eq('source', 'manual')
        .maybeSingle();
      if (error || !data || data.is_active) return null;
      slug = productSlug(data);
    } else {
      const suffix = suffixFromSlug(param);
      const range = suffix ? uuidRangeFromSuffix(suffix) : null;
      if (!range) return null;
      let q = supabase
        .from('v_catalog_products')
        .select('id')
        .eq('is_active', true)
        .gte('id', range.lo);
      if (range.hi) q = q.lt('id', range.hi);
      const { data, error } = await q.limit(1);
      if (error || !data || data.length > 0) return null;
    }

    return pickReplacementPath(slug, await getCachedModelPaths());
  } catch {
    return null;
  }
});
