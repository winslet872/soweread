// FAQPage structured data for the growth article pages. The growth pages build
// their own Organization/WebSite graph in growth-json-ld.tsx.

type FaqItem = { question: string; answer: string };

export function FaqPageJsonLd({ items = [] }: { items?: FaqItem[] }) {
  if (!items.length) return null;

  const schema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
