import { getAxiosInstance, hasValidSession, clearSession } from './apiClient';

export interface KpiSlice {
  label: string;
  count: number;
  percentage: number;
}

export interface StatusKpi {
  scope: string;
  total: number;
  payed: number;
  rejected: number;
  canceled: number;
  other: number;
  chart: KpiSlice[];
}

export type StatusKpiResult =
  | { type: 'Success'; kpi: StatusKpi }
  | { type: 'AuthExpired' }
  | { type: 'Forbidden' }
  | { type: 'RateLimited' }
  | { type: 'Error'; message: string };

function toStringValue(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function toNumberValue(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function parseSlice(raw: unknown): KpiSlice | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Record<string, unknown>;
  return {
    label: toStringValue(input.label, 'OTHER'),
    count: Math.max(0, Math.round(toNumberValue(input.count, 0))),
    percentage: Math.max(0, toNumberValue(input.percentage, 0)),
  };
}

function parseStatusKpi(raw: unknown): StatusKpi {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const parsedChart = Array.isArray(input.chart)
    ? input.chart.map(parseSlice).filter((item): item is KpiSlice => item !== null)
    : [];

  return {
    scope: toStringValue(input.scope, ''),
    total: Math.max(0, Math.round(toNumberValue(input.total, 0))),
    payed: Math.max(0, Math.round(toNumberValue(input.payed, 0))),
    rejected: Math.max(0, Math.round(toNumberValue(input.rejected, 0))),
    canceled: Math.max(0, Math.round(toNumberValue(input.canceled, 0))),
    other: Math.max(0, Math.round(toNumberValue(input.other, 0))),
    chart: parsedChart,
  };
}

export async function fetchStatusKpi(): Promise<StatusKpiResult> {
  const valid = await hasValidSession();
  if (!valid) return { type: 'AuthExpired' };

  try {
    const api = getAxiosInstance();
    const response = await api.get('api/v1/situations/kpi/status');
    return { type: 'Success', kpi: parseStatusKpi(response.data) };
  } catch (error: any) {
    const status = error?.response?.status;
    if (status === 401) {
      await clearSession();
      return { type: 'AuthExpired' };
    }
    if (status === 403) return { type: 'Forbidden' };
    if (status === 429) return { type: 'RateLimited' };
    return { type: 'Error', message: 'Impossible de charger les donnees KPI. Verifiez la connexion serveur.' };
  }
}
