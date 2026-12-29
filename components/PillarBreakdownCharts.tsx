'use client';

import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ExclusionComponents, PovertyComponents, VulnerabilityComponents } from '@/lib/types';
import { componentScore } from '@/lib/data';
import { useT } from '@/lib/i18n';
import vulnerabilityIndicators from '@/lib/vulnerability-indicators.json';

const cardClass = 'h-full rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4';
const headerClass = 'mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 sm:text-xs';
const titleClass = 'text-sm font-semibold text-slate-900';

function toPercentScore(rating: number): number {
  return Number(componentScore(rating).toFixed(1));
}

export function ExclusionRadarChart({ components }: { components: ExclusionComponents }) {
  const t = useT();
  const data = [
    { dimension: t('Socio-Economic'), value: toPercentScore(components.socioEconomic) },
    { dimension: t('Institutional'), value: toPercentScore(components.institutional) },
    { dimension: t('Political'), value: toPercentScore(components.political) },
    { dimension: t('Cultural'), value: toPercentScore(components.cultural) },
    { dimension: t('Spatial'), value: toPercentScore(components.spatial) },
  ];

  return (
    <section className={cardClass}>
      <p className={headerClass}>{t('Exclusion Components')}</p>
      <h3 className={titleClass}>{t('Dimensions driving exclusion')}</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data} margin={{ top: 20, right: 8, left: 28, bottom: 8 }} barSize={36}>
          <XAxis
            dataKey="dimension"
            axisLine={false}
            tickLine={false}
            interval={0}
            tick={{ fill: '#64748b', fontSize: 10 }}
            height={48}
            angle={-20}
            textAnchor="end"
          />
          <YAxis hide domain={[0, 100]} />
          <Tooltip
            formatter={(value: number) => [t(value.toFixed(1)), t('Score')]}
            contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }}
          />
          <Bar dataKey="value" fill="#3f6f9e" radius={[6, 6, 0, 0]}>
            <LabelList dataKey="value" position="top" fill="#475569" fontSize={11} formatter={(v: number) => t(v.toFixed(1))} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </section>
  );
}

type VulnerabilityBar = { key: keyof VulnerabilityComponents; dimension: string; value: number };

/** What makes up one vulnerability bar. Item scores exist per area only, so without an area just the names show. */
function VulnerabilityItems({ bar, areaId }: { bar: VulnerabilityBar; areaId?: string }) {
  const t = useT();
  const areas: Record<string, Record<keyof VulnerabilityComponents, number[]>> = vulnerabilityIndicators.areas;
  const ratings = areaId ? areas[areaId]?.[bar.key] : undefined;
  const items = vulnerabilityIndicators.labels[bar.key]
    .map((name, index) => ({ name, value: ratings ? toPercentScore(ratings[index]) : undefined }))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

  return (
    <div className="w-60 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 shadow-md">
      <p className="flex justify-between gap-3 text-sm font-semibold text-slate-900">
        <span>{bar.dimension}</span>
        <span className="tabular-nums">{t(bar.value.toFixed(1))}</span>
      </p>
      <ul className="mt-2 space-y-1.5">
        {items.map(({ name, value }) => (
          <li key={name}>
            <div className="flex justify-between gap-3">
              <span>{t(name)}</span>
              {value === undefined ? null : <span className="font-medium tabular-nums">{t(value.toFixed(1))}</span>}
            </div>
            {value === undefined ? null : (
              <div className="mt-0.5 h-1 bg-slate-100"><div className="h-full bg-[#4caf50]" style={{ width: `${value}%` }} /></div>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] leading-snug text-slate-500">
        {ratings
          ? t('The bar is the average of these. Higher means more vulnerable.')
          : t('Clear the household filters to see a score for each.')}
      </p>
    </div>
  );
}

export function VulnerabilityRadarChart({ components, areaId }: { components: VulnerabilityComponents; areaId?: string }) {
  const t = useT();
  const data: VulnerabilityBar[] = [
    { key: 'environmental', dimension: t('Exposure'), value: toPercentScore(components.environmental) },
    { key: 'social', dimension: t('Sensitivity'), value: toPercentScore(components.social) },
    { key: 'climate', dimension: t('Adaptive Capacity'), value: toPercentScore(components.climate) },
  ];

  return (
    <section className={cardClass}>
      <p className={headerClass}>{t('Vulnerability Index Components')}</p>
      <h3 className={titleClass}>{t('Sources of vulnerability')}</h3>
      <p className="mt-0.5 text-xs text-slate-500">{t('Hover or tap a bar to see what contributes to it.')}</p>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart accessibilityLayer data={data} margin={{ top: 20, right: 8, left: 0, bottom: 8 }} barSize={48}>
          <XAxis dataKey="dimension" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} />
          <YAxis hide domain={[0, 100]} />
          <Tooltip
            cursor={{ fill: '#f1f5f9' }}
            position={{ y: 0 }}
            wrapperStyle={{ zIndex: 10 }}
            content={({ active, payload }) =>
              active && payload?.length ? <VulnerabilityItems bar={payload[0].payload} areaId={areaId} /> : null
            }
          />
          <Bar dataKey="value" fill="#4caf50" radius={[6, 6, 0, 0]}>
            <LabelList dataKey="value" position="top" fill="#475569" fontSize={11} formatter={(v: number) => t(v.toFixed(1))} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </section>
  );
}

export const mpiGroupColor = { health: '#d97706', education: '#2563eb', livingStandards: '#0f766e' };

export function PovertyContributionChart({ components }: { components: PovertyComponents }) {
  const t = useT();
  const data = (['health', 'education', 'livingStandards'] as const)
    .flatMap((group) =>
      components[group].map((item) => ({ name: item.name, value: Number(item.value.toFixed(1)), color: mpiGroupColor[group] }))
    )
    .sort((a, b) => b.value - a.value);

  const hasSignal = data.some((item) => item.value > 0);

  return (
    <section className={`${cardClass} flex min-h-[360px] flex-col sm:min-h-[400px]`}>
      <p className={headerClass}>{t('Poverty Index Components')}</p>
      <div className="mb-2 flex flex-col gap-2 sm:mb-3 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
        <h3 className={titleClass}>{t('What drives poverty here')}</h3>
        <div className="flex flex-wrap gap-2 text-[10px] text-slate-500">
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full" style={{ background: mpiGroupColor.health }} />{t('Health')}</span>
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full" style={{ background: mpiGroupColor.education }} />{t('Education')}</span>
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full" style={{ background: mpiGroupColor.livingStandards }} />{t('Living standard')}</span>
        </div>
      </div>
      {!hasSignal ? (
        <div className="flex flex-1 items-center justify-center py-16 text-sm text-slate-400">
          {t('No poor households in this selection.')}
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <div className="min-w-[300px]">
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={data} layout="vertical" margin={{ top: 4, left: 0, right: 36, bottom: 4 }} barSize={18}>
                <XAxis type="number" hide domain={[0, 'dataMax']} />
                <YAxis type="category" dataKey="name" tickFormatter={(name: string) => t(name)} width={132} axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} />
                <Tooltip cursor={{ fill: '#f1f5f9' }} labelFormatter={(name) => t(name)} formatter={(value: number) => [t(value.toFixed(1)), t('Contribution')]} contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }} />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} label={{ position: 'right', fill: '#64748b', fontSize: 11, formatter: (v: number) => t(v.toFixed(1)) }}>
                  {data.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
}
