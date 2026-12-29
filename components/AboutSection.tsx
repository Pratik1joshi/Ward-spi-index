'use client';

import { useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { ChevronDown } from 'lucide-react';
import aboutText from '@/lib/about-text.json';
import { ActivePillar, allMunicipalities, getCategory, municipalities, resolvePillar } from '@/lib/data';
import { useLang, useT } from '@/lib/i18n';
import reportText from '@/lib/report-text.json';
import { Municipality, Pillar } from '@/lib/types';

const indices: { key: ActivePillar; tab: string; score: (place: Municipality) => number }[] = [
  { key: 'overall', tab: 'Composite SPI', score: (place) => place.overallSpi },
  { key: 'exclusion', tab: 'Exclusion', score: (place) => place.exclusionPercent ?? 0 },
  { key: 'poverty', tab: 'Poverty', score: (place) => place.povertyPercent ?? 0 },
  { key: 'vulnerability', tab: 'Vulnerability', score: (place) => place.vulnerabilityPercent ?? 0 },
];
const facts = [
  ['constraint', 'Principal constraint'],
  ['affected', 'Most affected households'],
  ['wards', 'Priority wards'],
  ['focus', 'Recommended focus'],
] as const;
const label = 'text-xs font-semibold uppercase tracking-[0.12em] text-[#87604d]';

/** One index: what it measures, and where this place falls on its 0-100 scale. Always the whole place, never the filtered households. */
function IndexMethod({ index, place }: { index: (typeof indices)[number]; place: Municipality }) {
  const t = useT();
  const lang = useLang();
  const score = index.score(place);
  const category = getCategory(score, index.key);
  const rank = municipalities.filter((item) => item.overallSpi > place.overallSpi).length + 1;
  return (
    <>
      {aboutText[lang].method[index.key].map((text) => (
        <p key={text} className="mt-1.5 text-sm leading-relaxed text-slate-700 print:leading-normal">{text}</p>
      ))}
      <p className="mt-2.5 text-xs text-slate-600">
        {t('Classification')}: {t(score.toFixed(1))}, {t(category)}
        {index.key === 'overall' && place.id !== 'all' ? ` · ${t('Rank {0} of {1} municipalities', rank, municipalities.length)}` : null}
      </p>
      <ol className="mt-1.5 grid grid-cols-5 gap-0.5 text-center text-[11px] leading-snug sm:text-xs">
        {[0, 20, 40, 60, 80].map((from) => {
          const name = getCategory(from, index.key);
          const here = name === category;
          return (
            <li key={from} aria-current={here || undefined} className={`px-0.5 py-1.5 print:py-0.5 ${here ? 'bg-slate-900 font-semibold text-white' : 'bg-slate-100 text-slate-600'}`}>
              {t(`${from}–${from + 20}`)}<br />{t(name)}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** Top of the dashboard: summary of the selected municipality beside the method of the selected index. */
export function AboutSection({ pillar, place, filtered }: { pillar: Pillar; place: Municipality; filtered: boolean }) {
  const t = useT();
  const lang = useLang();
  const panel = reportText[place.id as keyof typeof reportText].panel;
  const index = resolvePillar(pillar);
  const [open, setOpen] = useState(true);
  return (
    <section className="relative mb-4 rounded-xl border border-slate-200 bg-white shadow-sm sm:mb-6 lg:grid lg:grid-cols-[1.35fr_1fr]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="summary-details method-details"
        onClick={() => setOpen(!open)}
        className="absolute top-2.5 right-2.5 z-10 flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50 hover:text-slate-900 sm:top-3.5 sm:right-4"
      >
        {t(open ? 'Show less' : 'Show more')}
        <ChevronDown className={`h-3.5 w-3.5 ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className={`min-w-0 p-4 sm:p-5 ${open ? '' : 'lg:col-span-2'}`}>
        <p className={`${label} pr-28`}>{place.id === 'all' ? t('Overall summary') : t('{0} Summary', t(place.name))}</p>
        <h2 className="mt-2.5 text-lg font-semibold leading-snug sm:mt-1 sm:text-xl">{panel.title[lang]}</h2>
        <div id="summary-details" hidden={!open}>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{panel.text[lang]}</p>
          <dl className="mt-3 divide-y divide-slate-100 border-t border-slate-200 text-sm">
            {facts.map(([key, name]) => (
              <div key={key} className="py-1.5 sm:grid sm:grid-cols-[11.5rem_1fr] sm:gap-3">
                <dt className="text-slate-500">{t(name)}</dt>
                <dd>{panel[key][lang]}</dd>
              </div>
            ))}
          </dl>
          {filtered ? (
            <p className="mt-2 text-xs text-slate-500">
              {t('The summary describes the whole municipality and does not change with the ward or household filters.')}
            </p>
          ) : null}
        </div>
      </div>
      {/* Keyed so that changing the map's index opens its tab; clicking a tab leaves the map alone. */}
      <Tabs.Root key={index} defaultValue={index} id="method-details" hidden={!open} className="min-w-0 border-t border-slate-200 p-4 sm:p-5 lg:border-t-0 lg:border-l">
        <p className={label}>{t('Methodology')}</p>
        <Tabs.List aria-label={t('Methodology')} className="mt-1 flex flex-wrap gap-x-3 border-b border-slate-200 sm:gap-x-5">
          {indices.map(({ key, tab }) => (
            <Tabs.Trigger
              key={key}
              value={key}
              className="-mb-px cursor-pointer border-b-2 border-transparent py-1.5 text-sm text-slate-500 hover:text-slate-900 data-[state=active]:border-slate-900 data-[state=active]:font-semibold data-[state=active]:text-slate-900"
            >
              {t(tab)}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {indices.map((item) => (
          <Tabs.Content key={item.key} value={item.key} className="pt-1"><IndexMethod index={item} place={place} /></Tabs.Content>
        ))}
      </Tabs.Root>
    </section>
  );
}

/** `intro` introduces the dashboard, `about` the project (used in the report). */
export function AboutText({ text, className }: { text: 'intro' | 'about'; className: string }) {
  return <p className={className}>{aboutText[useLang()][text]}</p>;
}

export function MethodologyText({ municipalityId }: { municipalityId: string }) {
  const t = useT();
  const { data } = aboutText[useLang()];
  const place = municipalities.find((item) => item.id === municipalityId) ?? allMunicipalities;
  return (
    <>
      <div className="grid gap-x-10 gap-y-5 sm:grid-cols-2 print:grid-cols-2 print:gap-y-3">
        {indices.map((index) => (
          <div key={index.key} className="min-w-0 break-inside-avoid">
            <h4 className="text-sm font-semibold">{t(index.tab)}</h4>
            <IndexMethod index={index} place={place} />
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm leading-relaxed text-slate-700">{data}</p>
    </>
  );
}
