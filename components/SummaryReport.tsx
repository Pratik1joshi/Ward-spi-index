'use client';

import { ReactNode } from 'react';
import { FileText, Printer, X } from 'lucide-react';
import { AboutText, MethodologyText } from '@/components/AboutSection';
import { LanguageToggle } from '@/components/LanguageToggle';
import { mpiGroupColor } from '@/components/PillarBreakdownCharts';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { allMunicipalities, componentScore, getCategory, households, municipalities } from '@/lib/data';
import { hazardShares } from '@/lib/households';
import { useLang, useT } from '@/lib/i18n';
import reportData from '@/lib/report-data.json';
import reportText from '@/lib/report-text.json';
import { Municipality } from '@/lib/types';

type Scores = { exclusion: number; poverty: number; vulnerability: number; spi: number };
type ScoreRow = Scores & { id: string; name: string; households?: number; emphasis?: boolean };
type ReportId = keyof typeof reportData;

const MIN_GROUP = 15; // same cut-off as scripts/build-dashboard-data.py
const pillars = [
  { key: 'exclusion', label: 'Exclusion', color: '#3f6f9e' },
  { key: 'poverty', label: 'Poverty', color: '#d97706' },
  { key: 'vulnerability', label: 'Vulnerability', color: '#4caf50' },
] as const;
const exclusionLabels = { socioEconomic: 'Socio-Economic', institutional: 'Institutional', political: 'Political', cultural: 'Cultural', spatial: 'Spatial' };
const povertyGroups = [['health', 'Health'], ['education', 'Education'], ['livingStandards', 'Living standard']] as const;
const vulnerabilityLabels = { environmental: 'Exposure', social: 'Sensitivity', climate: 'Weak adaptive capacity' };

const byProsperity = (a: Scores, b: Scores) => b.spi - a.spi;

const municipalityRow = (m: Municipality): ScoreRow => ({
  id: m.id,
  name: m.name,
  exclusion: m.exclusionPercent ?? 0,
  poverty: m.povertyPercent ?? 0,
  vulnerability: m.vulnerabilityPercent ?? 0,
  spi: m.overallSpi,
});
const municipalityRows = municipalities.map(municipalityRow).sort(byProsperity);

function wardRows(id: string): ScoreRow[] {
  return municipalities
    .filter((m) => id === 'all' || m.id === id)
    .flatMap((m) =>
      m.wards.map((w) => ({
        id: w.id,
        name: id === 'all' ? `${m.name} · ${w.name}` : w.name,
        exclusion: w.exclusionPercent ?? 0,
        poverty: w.povertyPercent ?? 0,
        vulnerability: w.vulnerabilityPercent ?? 0,
        spi: w.spiScore,
      }))
    )
    .sort(byProsperity);
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const t = useT();
  return (
    <section className="mt-8 print:mt-5">
      <h3 className="mb-3 border-b border-slate-300 pb-1.5 text-lg font-semibold break-after-avoid">{t(title)}</h3>
      {children}
    </section>
  );
}

function ScoreTable({ heading, rows, ranked }: { heading: string; rows: ScoreRow[]; ranked?: boolean }) {
  const t = useT();
  const showHouseholds = rows.some((row) => row.households !== undefined);
  const number = 'px-2 py-2 text-right tabular-nums';
  return (
    <div className={`overflow-x-auto ${ranked ? 'break-inside-avoid' : ''}`}>
      <table className="w-full min-w-[480px] text-sm print:min-w-0 print:[&_td]:py-0.5 print:[&_th]:py-0.5">
        <thead>
          <tr className="border-b border-slate-300 text-xs text-slate-600">
            {ranked ? <th scope="col" className="w-12 py-2 pr-2 text-left font-medium">{t('Rank')}</th> : null}
            <th scope="col" className="py-2 pr-2 text-left font-medium">{t(heading)}</th>
            <th scope="col" className={`${number} font-medium`}>{t('Prosperity')}</th>
            {pillars.map((p) => <th key={p.key} scope="col" className={`${number} font-medium`}>{t(p.label)}</th>)}
            {showHouseholds ? <th scope="col" className={`${number} font-medium`}>{t('Households')}</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id} className={`break-inside-avoid border-b border-slate-200 ${row.emphasis ? 'bg-slate-100 font-semibold' : ''}`}>
              {ranked ? <td className="py-2 pr-2 tabular-nums">{t(index + 1)}</td> : null}
              <th scope="row" className={`py-2 pr-2 text-left ${row.emphasis ? 'font-semibold' : 'font-normal'}`}>{t(row.name)}</th>
              <td className={`${number} font-semibold`}>{t(row.spi.toFixed(1))}</td>
              {pillars.map((p) => <td key={p.key} className={number}>{t(row[p.key].toFixed(1))}</td>)}
              {showHouseholds ? <td className={number}>{t((row.households ?? 0).toLocaleString('en-US'))}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Bars({ title, note, items, max, color, legend, wide }: {
  title: string;
  note: string;
  items: { name: string; value: number; color?: string }[];
  max: number;
  color: string;
  legend?: { name: string; color: string }[];
  /** Two columns of bars where there is room. */
  wide?: boolean;
}) {
  const t = useT();
  return (
    <div className="break-inside-avoid">
      <h4 className="text-sm font-semibold">{t(title)}</h4>
      <p className="mb-2 text-xs text-slate-600">{t(note)}</p>
      {legend ? (
        <ul className="mb-2 flex flex-wrap gap-x-4 text-xs text-slate-600">
          {legend.map((item) => (
            <li key={item.name} className="flex items-center gap-1.5">
              <i className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />{t(item.name)}
            </li>
          ))}
        </ul>
      ) : null}
      <ul className={wide ? 'grid gap-x-8 gap-y-2 sm:grid-cols-2' : 'space-y-2'}>
        {items.map((item) => (
          <li key={item.name} className="text-sm">
            <div className="flex justify-between gap-3">
              <span>{t(item.name)}</span>
              <span className="font-semibold tabular-nums">{t(item.value.toFixed(1))}</span>
            </div>
            <div className="mt-1 h-1.5 bg-slate-100">
              <div className="h-full" style={{ width: `${Math.min(100, (item.value / max) * 100)}%`, backgroundColor: item.color ?? color }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReportBody({ id }: { id: ReportId }) {
  const t = useT();
  const lang = useLang();
  const data = reportData[id];
  const text = reportText[id];
  const municipality = municipalities.find((m) => m.id === id);
  const wards = wardRows(id);
  const rank = municipalityRows.findIndex((row) => row.id === id) + 1;
  const place = municipality ?? allMunicipalities;
  const scores: Scores = municipalityRow(place);
  const share = (items: { name: string; households: number }[]) =>
    items.map((item) => ({ name: item.name, value: (100 * item.households) / data.average.households }));
  const components = (values: Record<string, number> = {}, labels: Record<string, string>) =>
    Object.entries(values).map(([key, value]) => ({ name: labels[key], value: componentScore(value) })).sort((a, b) => b.value - a.value);
  const poverty = povertyGroups
    .flatMap(([key]) => (place.povertyComponents?.[key] ?? []).map((item) => ({ ...item, color: mpiGroupColor[key] })))
    .sort((a, b) => b.value - a.value);
  const hazards = hazardShares(households.filter((household) => id === 'all' || household.municipalityId === id));
  const groups: ScoreRow[] = [
    ...data.groups.map((group) => ({ ...group, id: group.name })),
    { ...data.average, id: 'average', name: 'All surveyed households', emphasis: true },
  ].sort((a, b) => a.spi - b.spi);
  const facts = [
    t(municipality ? municipality.district[0] + municipality.district.slice(1).toLowerCase() : 'Koshi River Basin'),
    t('{0} wards', wards.length),
    t('{0} households surveyed', data.average.households.toLocaleString('en-US')),
    t('Population {0} (2021 census)', data.population.toLocaleString('en-US')),
    t('{0} km²', data.areaKm2.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })),
  ];

  return (
    <article className="mx-auto w-full max-w-3xl px-4 pt-6 pb-16 text-slate-900 sm:px-6 sm:pt-10 print:max-w-none print:p-0 print:pt-2">
      <DialogTitle className="text-3xl leading-tight font-semibold sm:text-4xl">{t(municipality?.name ?? 'All Municipalities')}</DialogTitle>
      <DialogDescription className="mt-2 text-sm text-slate-600">
        {t('Shared Prosperity Mapping in six municipalities in Koshi River Basin, Nepal')}
      </DialogDescription>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {facts.map((fact) => <li key={fact}>{fact}</li>)}
      </ul>

      <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-y border-slate-300 py-5 sm:grid-cols-4 print:grid-cols-4">
        <div>
          <p className="text-sm">{t('Prosperity')}</p>
          <p className="mt-1 text-4xl font-semibold tabular-nums">{t(scores.spi.toFixed(1))}</p>
          <p className="mt-1 text-xs text-slate-600">{t(getCategory(scores.spi, 'overall'))}</p>
          {rank > 0 ? <p className="text-xs text-slate-600">{t('Rank {0} of {1} municipalities', rank, municipalities.length)}</p> : null}
        </div>
        {pillars.map((p) => (
          <div key={p.key}>
            <p className="flex items-center gap-1.5 text-sm">
              <i className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
              {t(p.label)}
            </p>
            <p className="mt-1 text-4xl font-semibold tabular-nums">{t(scores[p.key].toFixed(1))}</p>
            <p className="mt-1 text-xs text-slate-600">{t(getCategory(scores[p.key], p.key))}</p>
            {p.key === 'poverty' && place.povertyComponents ? (
              <p className="text-xs text-slate-600">{t('{0}% of households are poor', (place.povertyComponents.headcountRatio * 100).toFixed(1))}</p>
            ) : null}
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-600">
        {t('Scores run from 0 to 100. For prosperity, higher is better. For exclusion, poverty and vulnerability, higher is worse.')}
      </p>

      <Section title="About Shared Prosperity Mapping"><AboutText text="about" className="text-base leading-relaxed" /></Section>

      <Section title="Summary">
        <p className="text-base leading-relaxed">{text.summary[lang]}</p>
      </Section>

      <Section title="Recommendations">
        <ul className="list-disc space-y-2 pl-5 text-base leading-relaxed">
          {text.recommendations[lang].map((item) => <li key={item} className="break-inside-avoid">{item}</li>)}
        </ul>
      </Section>

      {municipality ? (
        <Section title="Ward ranking"><ScoreTable heading="Ward" rows={wards} ranked /></Section>
      ) : (
        <>
          <Section title="Municipality ranking"><ScoreTable heading="Municipality" rows={municipalityRows} ranked /></Section>
          <Section title="Ten lowest-scoring wards"><ScoreTable heading="Ward" rows={wards.slice(-10).reverse()} /></Section>
        </>
      )}
      {id === 'all' || id === 'hanumannagarkankalani' ? (
        <p className="mt-2 text-xs text-slate-600">
          {t('Ward 13 of Hanumannagar Kankalini has only 10 surveyed households. Check its results in the field before acting on them.')}
        </p>
      ) : null}

      <Section title="What drives the scores">
        <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2 print:grid-cols-2">
          <Bars title="Exclusion" note="Score from 0 to 100, higher is worse" items={components(place.exclusionComponents, exclusionLabels)} max={100} color={pillars[0].color} />
          <Bars title="Barriers households mention most" note="% of households, more than one answer possible" items={share(data.barriers)} max={100} color={pillars[0].color} />
          <Bars title="Poverty" note="Share of measured poverty, %" items={poverty} max={50} color={pillars[1].color} legend={povertyGroups.map(([key, name]) => ({ name, color: mpiGroupColor[key] }))} />
          <div className="space-y-7">
            <Bars title="Vulnerability" note="Score from 0 to 100, higher is worse" items={components(place.vulnerabilityComponents, vulnerabilityLabels)} max={100} color={pillars[2].color} />
            <Bars title="Climate hazards affecting households" note="% of households, more than one answer possible" items={hazards} max={100} color={pillars[2].color} />
          </div>
        </div>
      </Section>

      <Section title="Scores by household group">
        <ScoreTable heading="Household group" rows={groups} />
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          {t('Lowest prosperity first. A household is counted in every group it belongs to. Groups with fewer than {0} households are not shown.', MIN_GROUP)}{' '}
          {t('The average of all households can differ slightly from the scores at the top, which are averages of the wards.')}
        </p>
      </Section>

      <Section title="Methodology"><MethodologyText municipalityId={id} /></Section>

      <footer className="mt-10 print:mt-3 border-t border-slate-300 pt-3 print:pt-2 text-xs leading-relaxed text-slate-600">
        <p>{t('Source: Final Report, Shared Prosperity Mapping, 2026. This summary covers all surveyed households and ignores the dashboard filters.')}</p>
        <p>{t('Prepared by Innovative Engineering Services Pvt. Ltd.')}</p>
      </footer>
    </article>
  );
}

export function SummaryReport({ municipalityId, pageTitle }: { municipalityId: string; pageTitle: string }) {
  const t = useT();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="h-10 rounded-full border-slate-200 bg-white px-4 shadow-sm">
          <FileText className="h-4 w-4" />
          {t('Summary report')}
        </Button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="summary-report block h-[85dvh] overflow-y-auto bg-white p-0 sm:max-w-4xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6 print:hidden">
          <span className="truncate text-sm font-semibold">{t('Summary report')}</span>
          <div className="flex shrink-0 items-center gap-2">
            <LanguageToggle pageTitle={pageTitle} />
            <Button type="button" onClick={() => window.print()} aria-label={t('Print or save as PDF')} className="bg-slate-900 text-white hover:bg-slate-700">
              <Printer className="h-4 w-4" />
              <span className="hidden sm:inline">{t('Print or save as PDF')}</span>
            </Button>
            <DialogClose asChild>
              <Button type="button" variant="outline" aria-label={t('Close')}>
                <X className="h-4 w-4" />
                <span className="hidden sm:inline">{t('Close')}</span>
              </Button>
            </DialogClose>
          </div>
        </div>
        <ReportBody id={municipalityId as ReportId} />
      </DialogContent>
    </Dialog>
  );
}
