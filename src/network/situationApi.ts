import { getAxiosInstance, hasValidSession, clearSession } from './apiClient';

export interface SituationItem {
  id: string;
  beneficiaire: string;
  date: string;
  be: string;
  beUrl: string;
  dateOp: string;
  numeroOV: string;
  cheque: string;
  montantCheque: string;
  budget: string;
  rubriqueBudg: string;
  numeroOp: string;
  montantOp: string;
  objetDepense: string;
  anneeOrigine: string;
  dateVirement: string;
  projet: string;
  title: string;
  description: string;
  status: string;
}

export type SituationResult =
  | { type: 'Success'; situations: SituationItem[] }
  | { type: 'AuthExpired' }
  | { type: 'Forbidden' }
  | { type: 'RateLimited' }
  | { type: 'Error'; message: string };

function firstString(obj: Record<string, any>, keys: string[]): string | null {
  for (const key of keys) {
    const val = obj[key];
    if (val != null && typeof val === 'string' && val.trim() !== '') return val;
    if (val != null && typeof val === 'number') return String(val);
  }
  return null;
}

function parseSituation(obj: Record<string, any>, index: number): SituationItem {
  return {
    id: firstString(obj, ['id', '_id']) ?? String(index),
    beneficiaire: firstString(obj, ['beneficiaire', 'beneficiary', 'name']) ?? 'Inconnu',
    date: firstString(obj, ['dateOp', 'dateVirement', 'date']) ?? '',
    be: firstString(obj, ['be']) ?? '',
    beUrl: firstString(obj, ['beUrl', 'beURL', 'be_url', 'urlBe', 'urlBE']) ?? '',
    dateOp: firstString(obj, ['dateOp']) ?? '',
    numeroOV: firstString(obj, ['numeroOV', 'numeroOv']) ?? '',
    cheque: firstString(obj, ['cheque']) ?? '',
    montantCheque: firstString(obj, ['montantDvCheque', 'montantDeCheque', 'montantCheque', 'montantOvCheque']) ?? '',
    budget: firstString(obj, ['budget']) ?? '',
    rubriqueBudg: firstString(obj, ['rubriqueBudg', 'rubriqueBudget']) ?? '',
    numeroOp: firstString(obj, ['numeroOp']) ?? '',
    montantOp: firstString(obj, ['montantOp']) ?? '',
    objetDepense: firstString(obj, ['objetDepense']) ?? '',
    anneeOrigine: firstString(obj, ['anneeOrigine']) ?? '',
    dateVirement: firstString(obj, ['dateVirement']) ?? '',
    projet: firstString(obj, ['projet']) ?? '',
    title: firstString(obj, ['title', 'projet', 'situation', 'name']) ?? `Situation ${index + 1}`,
    description: firstString(obj, ['objetDepense', 'description', 'details', 'be', 'budget']) ?? 'Aucune description',
    status: firstString(obj, ['situation', 'status', 'state']) ?? 'Ouvert',
  };
}

function parseSituations(data: any): SituationItem[] {
  let array: any[] = [];
  if (Array.isArray(data)) {
    array = data;
  } else if (data && typeof data === 'object') {
    if (Array.isArray(data.situations)) array = data.situations;
    else if (Array.isArray(data.data)) array = data.data;
    else if (Array.isArray(data.items)) array = data.items;
  }
  return array
    .map((item, i) => (item && typeof item === 'object' ? parseSituation(item, i) : null))
    .filter(Boolean) as SituationItem[];
}

export async function fetchSituations(): Promise<SituationResult> {
  const valid = await hasValidSession();
  if (!valid) return { type: 'AuthExpired' };

  try {
    const api = getAxiosInstance();
    const response = await api.get('api/v1/situations');
    return { type: 'Success', situations: parseSituations(response.data) };
  } catch (error: any) {
    const status = error?.response?.status;
    if (status === 401) { await clearSession(); return { type: 'AuthExpired' }; }
    if (status === 403) return { type: 'Forbidden' };
    if (status === 429) return { type: 'RateLimited' };
    return { type: 'Error', message: 'Impossible de charger les situations. Verifiez la connexion serveur.' };
  }
}
