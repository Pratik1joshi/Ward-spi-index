'use client';

import { Bars } from '@/components/SummaryReport';
import { useT } from '@/lib/i18n';

export function HazardProfileChart({ data }: { data: { name: string; value: number }[] }) {
  const t = useT();
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
      <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{t('Hazard profile')}</p>
      <Bars title="Climate hazards affecting households" note="% of households, more than one answer possible" items={data} max={100} color="#4caf50" wide />
    </section>
  );
}
