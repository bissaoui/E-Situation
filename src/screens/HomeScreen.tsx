import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { Colors } from '../theme/colors';
import { fetchStatusKpi, StatusKpi } from '../network/kpiApi';

interface Props {
  username: string;
  onAuthExpired: () => void;
}

type UiState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'success'; kpi: StatusKpi };

const KPI_COLORS = {
  PAYED: '#0E9F6E',
  REJECTED: '#E11D48',
  CANCELED: '#F59E0B',
  OTHER: '#2563EB',
} as const;

type KpiLabel = keyof typeof KPI_COLORS;

interface PieSlice {
  label: KpiLabel;
  count: number;
  percentage: number;
  color: string;
}

function formatScope(scope: string): string {
  if (!scope) return 'UTILISATEUR ACTUEL';
  if (scope === 'ALL') return 'TOUS LES PROJETS';
  if (scope === 'DDZA_ONLY') return 'DDZA UNIQUEMENT';
  if (scope === 'DDZO_ONLY') return 'DDZO UNIQUEMENT';
  return scope.replaceAll('_', ' ');
}

function toFrenchKpiLabel(label: KpiLabel): string {
  if (label === 'PAYED') return 'Paye';
  if (label === 'REJECTED') return 'Rejete';
  if (label === 'CANCELED') return 'Annule';
  return 'TP';
}

function buildPieSlices(kpi: StatusKpi): PieSlice[] {
  const fallback: Record<KpiLabel, { count: number; percentage: number }> = {
    PAYED: { count: kpi.payed, percentage: 0 },
    REJECTED: { count: kpi.rejected, percentage: 0 },
    CANCELED: { count: kpi.canceled, percentage: 0 },
    OTHER: { count: kpi.other, percentage: 0 },
  };

  for (const row of kpi.chart) {
    const key = String(row.label).toUpperCase() as KpiLabel;
    if (key in fallback) {
      fallback[key] = { count: row.count, percentage: row.percentage };
    }
  }

  const total = Math.max(0, kpi.total);
  return (Object.keys(KPI_COLORS) as KpiLabel[]).map((label) => {
    const count = fallback[label].count;
    const percentage = total > 0
      ? Number(((count * 100) / total).toFixed(2))
      : fallback[label].percentage;
    return {
      label,
      count,
      percentage,
      color: KPI_COLORS[label],
    };
  });
}

function PixelPieChart({
  slices,
  total,
}: {
  slices: PieSlice[];
  total: number;
}) {
  const diameter = 220;
  const cellSize = 3;
  const cellsPerRow = Math.floor(diameter / cellSize);
  const chartSize = cellsPerRow * cellSize;
  const radius = chartSize / 2;
  // Force tiny non-zero slices to stay visible in the donut (TP/Annule).
  const minVisibleAngle = 8;

  const angleSlices = useMemo(() => {
    const nonZero = slices.filter((slice) => slice.count > 0);
    if (nonZero.length === 0) return [] as Array<{ start: number; end: number; color: string }>;
    const safeTotal = total > 0 ? total : nonZero.reduce((sum, slice) => sum + slice.count, 0);
    if (safeTotal <= 0) return [] as Array<{ start: number; end: number; color: string }>;

    const rawAngles = nonZero.map((slice) => (slice.count / safeTotal) * 360);
    let adjustedAngles: number[];

    if (minVisibleAngle * nonZero.length >= 360) {
      adjustedAngles = nonZero.map(() => 360 / nonZero.length);
    } else {
      adjustedAngles = rawAngles.map((angle) => Math.max(angle, minVisibleAngle));
      let overflow = adjustedAngles.reduce((sum, angle) => sum + angle, 0) - 360;

      if (overflow > 0) {
        const flexes = adjustedAngles.map((angle) => Math.max(0, angle - minVisibleAngle));
        const totalFlex = flexes.reduce((sum, flex) => sum + flex, 0);

        if (totalFlex > 0) {
          adjustedAngles = adjustedAngles.map((angle, idx) => {
            const reducible = flexes[idx];
            if (reducible <= 0) return angle;
            const reduction = overflow * (reducible / totalFlex);
            return Math.max(minVisibleAngle, angle - reduction);
          });
        }
      }
    }

    const angleSum = adjustedAngles.reduce((sum, angle) => sum + angle, 0);
    const delta = 360 - angleSum;
    if (Math.abs(delta) > 0.0001) {
      let biggestIdx = 0;
      for (let i = 1; i < adjustedAngles.length; i += 1) {
        if (adjustedAngles[i] > adjustedAngles[biggestIdx]) biggestIdx = i;
      }
      adjustedAngles[biggestIdx] += delta;
    }

    let cumulative = 0;
    return nonZero.map((slice, index) => {
      const start = cumulative;
      const sweep = adjustedAngles[index];
      cumulative += sweep;
      return { start, end: cumulative, color: slice.color };
    });
  }, [slices, total]);

  if (Platform.OS === 'web') {
    const webGradientStyle: any = angleSlices.length === 0
      ? { backgroundColor: Colors.surfaceVariant }
      : {
          backgroundImage: `conic-gradient(from -90deg, ${angleSlices
            .map((slice) => `${slice.color} ${slice.start.toFixed(3)}deg ${slice.end.toFixed(3)}deg`)
            .join(', ')})`,
        };

    const holeSize = Math.round(chartSize * 0.42);

    return (
      <View style={[styles.pieWrap, { width: chartSize, height: chartSize }]}>
        <View
          style={[
            styles.pieWebRing,
            {
              width: chartSize,
              height: chartSize,
              borderRadius: chartSize / 2,
            },
            webGradientStyle,
          ]}
        />
        <View
          style={[
            styles.pieHole,
            {
              width: holeSize,
              height: holeSize,
              borderRadius: holeSize / 2,
            },
          ]}
        >
          <Text style={styles.pieHoleLabel}>TT</Text>
          <Text style={styles.pieHoleValue}>{total}</Text>
        </View>
      </View>
    );
  }

  const cells = useMemo(() => {
    const result: string[] = [];
    for (let row = 0; row < cellsPerRow; row += 1) {
      for (let col = 0; col < cellsPerRow; col += 1) {
        const x = (col + 0.5) * cellSize - radius;
        const y = (row + 0.5) * cellSize - radius;
        if (x * x + y * y > radius * radius) {
          result.push('transparent');
          continue;
        }

        if (angleSlices.length === 0) {
          result.push(Colors.surfaceVariant);
          continue;
        }

        let angle = (Math.atan2(y, x) * 180) / Math.PI;
        if (angle < 0) angle += 360;
        const clockwiseFromTop = (angle + 90) % 360;

        const matching = angleSlices.find((slice) => clockwiseFromTop >= slice.start && clockwiseFromTop < slice.end);
        result.push(matching?.color ?? angleSlices[angleSlices.length - 1].color);
      }
    }
    return result;
  }, [angleSlices, cellSize, cellsPerRow, radius]);

  const holeSize = Math.round(chartSize * 0.42);

  return (
    <View style={[styles.pieWrap, { width: chartSize, height: chartSize }]}>
      <View
        style={[
          styles.pieContainer,
          {
            width: chartSize,
            height: chartSize,
            borderRadius: chartSize / 2,
          },
        ]}
      >
        {cells.map((color, index) => (
          <View
            key={index}
            style={{
              width: cellSize,
              height: cellSize,
              backgroundColor: color,
            }}
          />
        ))}
      </View>
      <View
        style={[
          styles.pieHole,
          {
            width: holeSize,
            height: holeSize,
            borderRadius: holeSize / 2,
          },
        ]}
      >
        <Text style={styles.pieHoleLabel}>TT</Text>
        <Text style={styles.pieHoleValue}>{total}</Text>
      </View>
    </View>
  );
}

export default function HomeScreen({ username, onAuthExpired }: Props) {
  const [uiState, setUiState] = useState<UiState>({ kind: 'loading' });

  const load = useCallback(async () => {
    setUiState({ kind: 'loading' });
    const result = await fetchStatusKpi();
    if (result.type === 'AuthExpired') {
      onAuthExpired();
      return;
    }
    if (result.type === 'Forbidden') {
      setUiState({ kind: 'error', message: "Vous n'avez pas l'autorisation de voir les KPI (403)." });
      return;
    }
    if (result.type === 'RateLimited') {
      setUiState({ kind: 'error', message: 'Trop de requetes (429). Merci de patienter puis reessayer.' });
      return;
    }
    if (result.type === 'Error') {
      setUiState({ kind: 'error', message: result.message });
      return;
    }

    setUiState({ kind: 'success', kpi: result.kpi });
  }, [onAuthExpired]);

  useEffect(() => {
    load();
  }, [load]);

  if (uiState.kind === 'loading') {
    return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.greenPrimary} />
        <Text style={styles.loadingText}>Chargement du tableau de bord...</Text>
      </View>
    );
  }

  if (uiState.kind === 'error') {
    return (
      <View style={styles.container}>
        <Text style={styles.heading}>Accueil</Text>
        <Text style={styles.welcome}>Bienvenue, {username}</Text>
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{uiState.message}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={load}>
            <Text style={styles.retryBtnText}>Reessayer</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const { kpi } = uiState;
  const slices = buildPieSlices(kpi);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <Text style={styles.heading}>Accueil</Text>
      <Text style={styles.welcome}>Bienvenue, {username}</Text>
      <Text style={styles.scopeText}>Perimetre: {formatScope(kpi.scope)}</Text>

      <View style={styles.kpiCard}>
        <View style={styles.kpiTopRow}>
          <Text style={styles.kpiTitle}>Repartition des statuts</Text>
          <TouchableOpacity style={styles.refreshBtn} onPress={load}>
            <Text style={styles.refreshBtnText}>Actualiser</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.kpiSummaryRow}>
          <SummaryBadge label="Paye" value={kpi.payed} color={KPI_COLORS.PAYED} />
          <SummaryBadge label="Rejete" value={kpi.rejected} color={KPI_COLORS.REJECTED} />
          <SummaryBadge label="Annule" value={kpi.canceled} color={KPI_COLORS.CANCELED} />
          <SummaryBadge label="TP" value={kpi.other} color={KPI_COLORS.OTHER} />
        </View>

        <View style={styles.chartRow}>
          <PixelPieChart slices={slices} total={kpi.total} />
          <View style={styles.legendWrap}>
            {slices.map((slice) => (
              <View key={slice.label} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: slice.color }]} />
                <View style={styles.legendTextWrap}>
                  <Text style={styles.legendLabel}>{toFrenchKpiLabel(slice.label)}</Text>
                  <Text style={styles.legendValue}>
                    {slice.count} ({slice.percentage.toFixed(1)}%)
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <Text style={styles.totalText}>Total des dossiers: {kpi.total}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardText}>Utilisez le menu pour ouvrir les situations, les parametres ou vous deconnecter.</Text>
      </View>
    </ScrollView>
  );
}

function SummaryBadge({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.summaryBadge}>
      <View style={[styles.summaryDot, { backgroundColor: color }]} />
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.lightBackground,
    padding: 20,
  },
  contentContainer: {
    paddingBottom: 22,
  },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: Colors.onSurface },
  heading: {
    fontSize: 26,
    fontWeight: 'bold',
    color: Colors.onSurface,
    marginBottom: 8,
  },
  welcome: {
    fontSize: 20,
    color: Colors.onSurface,
    marginBottom: 4,
  },
  scopeText: {
    fontSize: 12,
    color: Colors.outline,
    marginBottom: 16,
  },
  kpiCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DCE3DB',
    marginBottom: 14,
  },
  kpiTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  kpiTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  refreshBtn: {
    borderWidth: 1,
    borderColor: Colors.greenPrimary,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  refreshBtnText: {
    color: Colors.greenPrimary,
    fontWeight: '600',
    fontSize: 12,
  },
  kpiSummaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  summaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 6,
  },
  summaryDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  summaryLabel: {
    fontSize: 12,
    color: Colors.onSurface,
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 12,
    color: Colors.onSurface,
  },
  chartRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  pieWrap: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  pieContainer: {
    overflow: 'hidden',
    backgroundColor: Colors.surfaceVariant,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  pieWebRing: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  pieHole: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pieHoleLabel: {
    fontSize: 11,
    color: Colors.outline,
    fontWeight: '600',
  },
  pieHoleValue: {
    fontSize: 20,
    color: Colors.onSurface,
    fontWeight: '700',
  },
  legendWrap: {
    minWidth: 145,
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendTextWrap: {
    flexDirection: 'column',
  },
  legendLabel: {
    fontSize: 12,
    color: Colors.onSurface,
    fontWeight: '700',
  },
  legendValue: {
    fontSize: 12,
    color: Colors.outline,
  },
  totalText: {
    marginTop: 12,
    fontSize: 13,
    color: Colors.onSurface,
    fontWeight: '600',
    textAlign: 'center',
  },
  card: {
    backgroundColor: Colors.greenContainer,
    borderRadius: 12,
    padding: 16,
  },
  cardText: {
    fontSize: 15,
    color: Colors.onSurface,
    lineHeight: 22,
  },
  errorCard: {
    backgroundColor: Colors.goldContainer,
    borderRadius: 12,
    padding: 16,
  },
  errorText: { color: Colors.onSurface, marginBottom: 12 },
  retryBtn: {
    backgroundColor: Colors.greenPrimary,
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  retryBtnText: { color: Colors.white, fontWeight: '600' },
});
