import { GrowthAnalytics } from "@/components/growth-analytics";
import { parseMeasurementId } from "@/lib/growth/analytics";
import { HREFLANG, type GrowthLocale } from "@/lib/growth/locale";
import "@/app/globals.css";

/**
 * The <html> document shared by the two root layouts, app/(zh)/layout.tsx and
 * app/en/layout.tsx, and by app/global-not-found.tsx.
 *
 * `lang` is fixed per root layout rather than read from the request: reading a
 * request header here made every page render on demand, and the static export
 * has no request at all. The value matches the pages' hreflang (zh-Hant-TW / en).
 */
export function RootDocument({ locale, children }: { locale: GrowthLocale; children: React.ReactNode }) {
  const measurementId = parseMeasurementId(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID);

  return (
    <html lang={HREFLANG[locale]}>
      <body>
        {children}
        {measurementId ? <GrowthAnalytics measurementId={measurementId} /> : null}
      </body>
    </html>
  );
}
