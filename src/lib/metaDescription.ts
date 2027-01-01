// Meta description tirée d'un texte de fiche : phrases entières tant qu'elles
// tiennent, sinon coupe au dernier mot. Le texte affiché sur la page reste complet.
const MAX = 160;

export function metaDescription(text: string, max = MAX): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  let out = '';
  for (const sentence of clean.split(/(?<=[.!?]) /)) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > max) break;
    out = next;
  }
  if (out) return out;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:—-]+$/, '')}…`;
}
