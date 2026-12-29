import sourceData from './dashboard-data.json';
import { Household, Municipality, Pillar, Ward } from './types';

// Generated from the raw survey workbook with `scripts/build-dashboard-data.py`.
// That workbook holds personal data: keep it out of this repository.
const data = sourceData as { all: Omit<Municipality, 'id' | 'name' | 'district' | 'wards'>; municipalities: Municipality[]; households: Household[] };
export const municipalities = data.municipalities;
export const households = data.households;

/** The six municipalities as one place. Its scores are averages of the 54 wards, like each municipality's. */
export const allMunicipalities: Municipality = {
  ...data.all,
  id: 'all',
  name: 'All Municipalities',
  district: 'Koshi River Basin',
  wards: municipalities.flatMap((municipality) =>
    municipality.wards.map((ward) => ({ ...ward, name: `${municipality.name} · ${ward.name}` }))
  ),
};

export function getMunicipalityById(id: string): Municipality | undefined {
  return municipalities.find((municipality) => municipality.id === id);
}

export function getMunicipalityByDistrictAndName(district: string, name: string): Municipality | undefined {
  return municipalities.find((municipality) => municipality.district === district && municipality.name === name);
}

export function getTopWards(municipality: Municipality, limit = 5) {
  return [...municipality.wards].sort((a, b) => b.spiScore - a.spiScore).slice(0, limit);
}

export type ActivePillar = Exclude<Pillar, 'none'>;

/** Map "none" (uncoloured) to Overall SPI for charts / rankings. */
export function resolvePillar(pillar: Pillar): ActivePillar {
  return pillar === 'none' ? 'overall' : pillar;
}

export function getScoreByPillar(ward: Ward, pillar: Pillar): number {
  const active = resolvePillar(pillar);
  if (active === 'exclusion') return ward.exclusionIndex;
  if (active === 'poverty') return ward.povertyIndex;
  if (active === 'vulnerability') return ward.vulnerabilityIndex;
  return ward.spiScore;
}

// Percent-scale (0-100) version, used for map colouring and the diverging average chart
// so every pillar sits on the same axis regardless of its native units.
export function getPercentByPillar(ward: Ward, pillar: Pillar): number {
  const active = resolvePillar(pillar);
  if (active === 'exclusion') return ward.exclusionPercent ?? ward.exclusionIndex * 100;
  if (active === 'poverty') return ward.povertyPercent ?? ward.povertyIndex * 100;
  if (active === 'vulnerability') return ward.vulnerabilityPercent ?? ward.vulnerabilityIndex * 100;
  return ward.spiScore;
}

// SPI is higher-is-better; exclusion/poverty/vulnerability are higher-is-worse.
export function isHigherBetter(pillar: Pillar): boolean {
  return resolvePillar(pillar) === 'overall';
}

/** Component rating (1 to 5) as a 0-100 score, the same formula as the indices, so components average to their index. */
export function componentScore(rating: number): number {
  return (rating - 1) * 25;
}

const categories = ['Very low', 'Low', 'Moderate', 'High', 'Very high'];
const povertyCategories = ['Low / minimal', 'Moderate', 'High', 'Severe', 'Very severe'];

/** Category of a 0-100 score, in steps of 20 (see Methodology). Uses the score as displayed, so 59.96 shown as 60.0 is High. */
export function getCategory(score: number, pillar: Pillar): string {
  const step = Math.min(4, Math.floor(Number(score.toFixed(1)) / 20));
  return (pillar === 'poverty' ? povertyCategories : categories)[step];
}
