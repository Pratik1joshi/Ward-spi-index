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
import { useT } from '@/lib/i18n';

const cardClass = 'rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4';
const headerClass = 'mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 sm:text-xs';
const titleClass = 'text-sm font-semibold text-slate-900';

/** Component scores are on a 1–5 scale; show as 0–100 without a % symbol. */
function toPercentScore(value: number): number {
  return Number(((value / 5) * 100).toFixed(1));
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
        <BarChart data={data} margin={{ top: 20, right: 8, left: 0, bottom: 8 }} barSize={36}>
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
            <LabelList dataKey="value" position="top" fill="#475569" fontSize={11} formatter={(v: number) => t(v)} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </section>
  );
}

export function VulnerabilityRadarChart({ components }: { components: VulnerabilityComponents }) {
  const t = useT();
  const data = [
    { dimension: t('Exposure'), value: toPercentScore(components.environmental) },
    { dimension: t('Sensitivity'), value: toPercentScore(components.social) },
    { dimension: t('Adaptive Capacity'), value: toPercentScore(components.climate) },
  ];

  return (
    <section className={cardClass}>
      <p className={headerClass}>{t('Vulnerability Index Components')}</p>
      <h3 className={titleClass}>{t('Sources of vulnerability')}</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data} margin={{ top: 20, right: 8, left: 0, bottom: 8 }} barSize={48}>
          <XAxis dataKey="dimension" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} />
          <YAxis hide domain={[0, 100]} />
          <Tooltip
            formatter={(value: number) => [t(value.toFixed(1)), t('Score')]}
            contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }}
          />
          <Bar dataKey="value" fill="#4caf50" radius={[6, 6, 0, 0]}>
            <LabelList dataKey="value" position="top" fill="#475569" fontSize={11} formatter={(v: number) => t(v)} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </section>
  );
}

const mpiGroupColor = { health: '#d97706', education: '#2563eb', livingStandards: '#0f766e' };

export function PovertyContributionChart({ components }: { components: PovertyComponents }) {
  const t = useT();
  const data = (['health', 'education', 'livingStandards'] as const)
    .flatMap((group) =>
      components[group].map((item) => ({ name: item.name, value: Number(item.value.toFixed(1)), color: mpiGroupColor[group] }))
    )
    .sort((a, b) => b.value - a.value);

  const hasSignal = data.some((item) => item.value > 0);

  return (
    <section className={`${cardClass} flex h-full min-h-[360px] flex-col sm:min-h-[400px]`}>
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
                <Tooltip cursor={{ fill: '#f1f5f9' }} labelFormatter={(name) => t(name)} formatter={(value: number) => [t(value), t('Contribution')]} contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }} />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} label={{ position: 'right', fill: '#64748b', fontSize: 11, formatter: (v: number) => t(v) }}>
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
