'use client';

import aboutText from '@/lib/about-text.json';
import { resolvePillar } from '@/lib/data';
import { useLang, useT } from '@/lib/i18n';
import reportText from '@/lib/report-text.json';
import { Pillar } from '@/lib/types';

const indexLabels = {
  overall: 'Overall SPI',
  exclusion: 'Exclusion Index',
  poverty: 'Poverty Index',
  vulnerability: 'Vulnerability Index',
};

function Brief({ title, text }: { title: string; text: string }) {
  return (
    <div className="min-w-0 break-inside-avoid">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-slate-700">{text}</p>
    </div>
  );
}

/** A few lines at the top of the dashboard. The summary report says more. */
export function AboutSection({ pillar, municipalityId }: { pillar: Pillar; municipalityId: string }) {
  const t = useT();
  const lang = useLang();
  const index = resolvePillar(pillar);
  return (
    <section className="mb-4 grid gap-x-8 gap-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:mb-6 sm:p-5 lg:grid-cols-3">
      <Brief title={t('About Shared Prosperity Mapping')} text={aboutText[lang].about} />
      <Brief title={t('Summary')} text={reportText[municipalityId as keyof typeof reportText].short[lang]} />
      <Brief title={t('Methodology: {0}', t(indexLabels[index]))} text={aboutText[lang].method[index]} />
    </section>
  );
}

export function AboutText() {
  const { about, project } = aboutText[useLang()];
  return <p className="text-base leading-relaxed">{about} {project}</p>;
}

export function MethodologyText() {
  const t = useT();
  const { method, data } = aboutText[useLang()];
  return (
    <>
      <div className="grid gap-x-10 gap-y-4 sm:grid-cols-2 print:grid-cols-2">
        {(['overall', 'exclusion', 'poverty', 'vulnerability'] as const).map((key) => (
          <Brief key={key} title={t(indexLabels[key])} text={method[key]} />
        ))}
      </div>
      <p className="mt-4 text-sm leading-relaxed text-slate-700">{data}</p>
    </>
  );
}
