import type { Faq } from './localPage';

// FAQ visible des pages locales — même tableau que le JSON-LD FAQPage.
export function LocalFaq({ faq, title = 'Questions fréquentes' }: { faq: Faq[]; title?: string }) {
  return (
    <section aria-labelledby="faq" className="mb-10">
      <h2 id="faq" className="text-2xl font-black text-[#0A0F1E] mb-4">{title}</h2>
      <div className="space-y-5">
        {faq.map((f) => (
          <div key={f.q}>
            <h3 className="font-bold text-[#0A0F1E]">{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
