export function normalizeBeneficiaireSpeech(value: string): string {
  return value
    .replace(/[.,;:!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isClearBeneficiaireCommand(value: string): boolean {
  const normalized = normalizeBeneficiaireSpeech(value).toLowerCase();
  return ['effacer', 'vider', 'supprimer', 'clear', 'reset'].includes(normalized);
}
