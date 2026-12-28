'use client';

import aboutText from '@/lib/about-text.json';
import { resolvePillar } from '@/lib/data';
import { useLang, useT } from '@/lib/i18n';
import reportText from '@/lib/report-text.json';
import { Pillar } from '@/lib/types';

type Block =
  | { type: 'p' | 'formula'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'table'; rows: string[][] };
type Group = { title: string; blocks: Block[] };
type AboutText = {
  about: Group;
  methodology: { title: string; index: Record<keyof typeof indexLabels, Block[]>; general: Group[] };
};

const indexLabels = {
  overall: 'Overall SPI',
  exclusion: 'Exclusion Index',
  poverty: 'Poverty Index',
  vulnerability: 'Vulnerability Index',
};

export function useAboutText(): AboutText {
  return (aboutText as unknown as Record<string, AboutText>)[useLang()];
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-700">
      {blocks.map((block, index) => {
        if (block.type === 'list') {
          return (
            <ul key={index} className="list-disc space-y-1.5 pl-5">
              {block.items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          );
        }
        if (block.type === 'table') {
          const [head, ...rows] = block.rows;
          const cell = (text: string) => `py-1.5 pr-3 text-left align-top ${/^[\d०-९.]+$/.test(text) ? 'whitespace-nowrap tabular-nums' : ''}`;
          return (
            <div key={index} className="overflow-x-auto">
              <table className={`w-full ${head.length > 3 ? 'min-w-[520px]' : ''}`}>
                <thead>
                  <tr className="border-b border-slate-300 text-xs text-slate-600">
                    {head.map((text, column) => <th key={column} scope="col" className="py-1.5 pr-3 text-left font-medium">{text}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row[0]} className="border-b border-slate-100">
                      {row.map((text, column) => <td key={column} className={cell(text)}>{text}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return block.type === 'formula'
          ? <p key={index} className="break-inside-avoid rounded-md bg-slate-100 px-3 py-2 font-medium text-slate-900">{block.text}</p>
          : <p key={index}>{block.text}</p>;
      })}
    </div>
  );
}

const partTitle = 'mb-2 text-sm font-semibold text-slate-900';

function Part({ title, blocks }: Group) {
  return (
    <div className="min-w-0 break-inside-avoid">
      <h3 className={partTitle}>{title}</h3>
      <Blocks blocks={blocks} />
    </div>
  );
}

/** Project description, the selected municipality's summary, and the method behind the index chosen on the map. */
export function AboutSection({ pillar, municipality }: { pillar: Pillar; municipality: { id: string; name: string } }) {
  const t = useT();
  const lang = useLang();
  const { about, methodology } = useAboutText();
  const index = resolvePillar(pillar);
  const heading = 'text-base font-semibold sm:text-lg';
  const columns = 'mt-2 grid gap-x-10 gap-y-3 lg:grid-cols-2';
  return (
    <section className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:mb-6 sm:p-5">
      <h2 className={heading}>{about.title}</h2>
      <div className={`${columns} text-sm leading-relaxed text-slate-700`}>
        {about.blocks.map((block) => ('text' in block ? <p key={block.text}>{block.text}</p> : null))}
      </div>

      <h2 className={`${heading} mt-5 border-t border-slate-200 pt-4`}>{t('Summary: {0}', t(municipality.name))}</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-700">
        {reportText[municipality.id as keyof typeof reportText].summary[lang]}
      </p>

      <h2 className={`${heading} mt-5 border-t border-slate-200 pt-4`}>{t('Methodology: {0}', t(indexLabels[index]))}</h2>
      <div className={`${columns} gap-y-6`}>
        <div className="min-w-0 space-y-5">
          <Blocks blocks={methodology.index[index]} />
          <div>
            <h3 className={partTitle}>{t('Colours on the map')}</h3>
            <p className="text-sm leading-relaxed text-slate-700">
              {t('Colours compare the wards on the current map. Green is the best score among them and red is the worst, so a red ward can still be in a good category. Point at a ward to see its score and category.')}
            </p>
          </div>
        </div>
        <div className="min-w-0 space-y-5">
          {methodology.general.map((part) => <Part key={part.title} {...part} />)}
        </div>
      </div>
    </section>
  );
}

/** Short version for the summary report: what each index is, its formula and its categories. */
export function MethodologySummary() {
  const t = useT();
  const { methodology } = useAboutText();
  const brief = (blocks: Block[]) => blocks.filter((block, i) => i === 0 || i === blocks.length - 1 || block.type === 'formula');
  return (
    <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2 print:grid-cols-2 print:gap-y-4 print:[&_div]:text-xs print:[&_div]:leading-snug">
      {Object.entries(indexLabels).map(([key, label]) => (
        <Part key={key} title={t(label)} blocks={brief(methodology.index[key as keyof typeof indexLabels])} />
      ))}
      {methodology.general.map((part) => <Part key={part.title} {...part} />)}
    </div>
  );
}
