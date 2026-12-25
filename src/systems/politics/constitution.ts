import type { Constitution, GovernmentType, PoliticalState } from './model';

/** Scenario defaults by government type. These are game rules, not any real country's constitution. */
export function defaultConstitution(type: GovernmentType): Constitution {
  const elected = !['military', 'absolute_monarchy'].includes(type);
  return {
    source: 'scenario',
    dissolution: elected && !['presidential', 'one_party'].includes(type),
    veto: ['presidential', 'semi_presidential'].includes(type),
    emergencyDecrees: ['presidential', 'semi_presidential', 'transitional'].includes(type),
    constitutionalAmendment: elected,
    regionalGovernments: type === 'federal_republic',
  };
}
export const constitutionOf = (s: PoliticalState): Constitution => ({ ...defaultConstitution(s.government.type), ...s.constitution, source: 'scenario' });
