import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  ScrollView,
  Platform,
  Alert,
} from 'react-native';
import { Colors } from '../theme/colors';
import { fetchSituations, SituationItem } from '../network/situationApi';
import { fetchAndOpenBeFile } from '../network/beFileApi';

const ITEMS_PER_PAGE = 25;

type UiState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'success'; situations: SituationItem[] };

function isPaidStatus(status: string): boolean {
  const lower = status.toLowerCase();
  return lower.includes('pay') || lower.includes('vir') || lower.includes('regl');
}

interface Props {
  onAuthExpired: () => void;
}

export default function SituationsScreen({ onAuthExpired }: Props) {
  const [uiState, setUiState] = useState<UiState>({ kind: 'loading' });
  const [currentPage, setCurrentPage] = useState(1);
  const [filterVisible, setFilterVisible] = useState(false);
  const [detailsItem, setDetailsItem] = useState<SituationItem | null>(null);

  const [appliedBeneficiaire, setAppliedBeneficiaire] = useState('');
  const [appliedDate, setAppliedDate] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('All');

  const [draftBeneficiaire, setDraftBeneficiaire] = useState('');
  const [draftStatus, setDraftStatus] = useState('All');

  const load = useCallback(async () => {
    setUiState({ kind: 'loading' });
    const result = await fetchSituations();
    if (result.type === 'AuthExpired') { onAuthExpired(); return; }
    if (result.type === 'Forbidden') { setUiState({ kind: 'error', message: 'You are not allowed to view situations (403).' }); return; }
    if (result.type === 'RateLimited') { setUiState({ kind: 'error', message: 'Too many requests (429). Please wait and retry.' }); return; }
    if (result.type === 'Error') { setUiState({ kind: 'error', message: result.message }); return; }
    setUiState({ kind: 'success', situations: result.situations });
    setCurrentPage(1);
  }, [onAuthExpired]);

  useEffect(() => { load(); }, [load]);

  if (uiState.kind === 'loading') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.greenPrimary} />
        <Text style={styles.loadingText}>Loading situations...</Text>
      </View>
    );
  }

  if (uiState.kind === 'error') {
    return (
      <View style={styles.container}>
        <Text style={styles.heading}>Situations</Text>
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{uiState.message}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={load}>
            <Text style={styles.retryBtnText}>Try again</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const allSituations = uiState.situations;
  const statusOptions = ['All', ...Array.from(new Set(allSituations.map((s) => s.status.trim()).filter(Boolean)))];
  const beneficiaireOptions = ['All', ...Array.from(new Set(allSituations.map((s) => s.beneficiaire.trim()).filter(Boolean)))];

  const filtered = allSituations.filter((item) => {
    const okBenef = !appliedBeneficiaire || item.beneficiaire.toLowerCase().includes(appliedBeneficiaire.toLowerCase());
    const okDate = !appliedDate || item.date.includes(appliedDate);
    const okStatus = appliedStatus === 'All' || item.status.toLowerCase() === appliedStatus.toLowerCase();
    return okBenef && okDate && okStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(Math.max(currentPage, 1), totalPages);
  const pageItems = filtered.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE);
  const fromNum = filtered.length === 0 ? 0 : (safePage - 1) * ITEMS_PER_PAGE + 1;
  const toNum = Math.min(safePage * ITEMS_PER_PAGE, filtered.length);

  const activeFilters = [appliedBeneficiaire, appliedDate !== '', appliedStatus !== 'All'].filter(Boolean).length;

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Situations</Text>

      <View style={styles.filterRow}>
        <TouchableOpacity style={styles.filterBtn} onPress={() => {
          setDraftBeneficiaire(appliedBeneficiaire);
          setDraftStatus(appliedStatus);
          setFilterVisible(true);
        }}>
          <Text style={styles.filterBtnText}>Filter{activeFilters > 0 ? ` (${activeFilters})` : ''}</Text>
        </TouchableOpacity>
        {activeFilters > 0 && (
          <TouchableOpacity style={styles.clearBtn} onPress={() => {
            setAppliedBeneficiaire('');
            setAppliedDate('');
            setAppliedStatus('All');
            setCurrentPage(1);
          }}>
            <Text style={styles.clearBtnText}>Clear filters</Text>
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.paginationInfo}>
        Showing {fromNum}–{toNum} of {filtered.length} (Page {safePage}/{totalPages})
      </Text>

      <FlatList
        data={pageItems}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <SituationCard
            item={item}
            onDetails={() => setDetailsItem(item)}
            onOpenBe={() => fetchAndOpenBeFile(item.id, item.be || item.beUrl, onAuthExpired)}
          />
        )}
        ListEmptyComponent={<Text style={styles.emptyText}>No situations found</Text>}
        contentContainerStyle={styles.list}
      />

      <View style={styles.pageNav}>
        <TouchableOpacity
          style={[styles.pageBtn, safePage <= 1 && styles.pageBtnDisabled]}
          onPress={() => setCurrentPage((p) => Math.max(1, p - 1))}
          disabled={safePage <= 1}
        >
          <Text style={styles.pageBtnText}>Previous</Text>
        </TouchableOpacity>
        <Text style={styles.pageLabel}>{safePage} / {totalPages}</Text>
        <TouchableOpacity
          style={[styles.pageBtn, safePage >= totalPages && styles.pageBtnDisabled]}
          onPress={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          disabled={safePage >= totalPages}
        >
          <Text style={styles.pageBtnText}>Next</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={filterVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Filter</Text>

            <Text style={styles.filterSectionLabel}>Beneficiaire</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {beneficiaireOptions.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  style={[styles.chip, draftBeneficiaire === (opt === 'All' ? '' : opt) && styles.chipActive]}
                  onPress={() => setDraftBeneficiaire(opt === 'All' ? '' : opt)}
                >
                  <Text style={[styles.chipText, draftBeneficiaire === (opt === 'All' ? '' : opt) && styles.chipTextActive]}>
                    {opt}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.filterSectionLabel}>Status</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {statusOptions.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  style={[styles.chip, draftStatus === opt && styles.chipActive]}
                  onPress={() => setDraftStatus(opt)}
                >
                  <Text style={[styles.chipText, draftStatus === opt && styles.chipTextActive]}>{opt}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.clearBtn} onPress={() => {
                setDraftBeneficiaire('');
                setDraftStatus('All');
              }}>
                <Text style={styles.clearBtnText}>Clear</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.applyBtn} onPress={() => {
                setAppliedBeneficiaire(draftBeneficiaire);
                setAppliedStatus(draftStatus);
                setCurrentPage(1);
                setFilterVisible(false);
              }}>
                <Text style={styles.applyBtnText}>Apply</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => setFilterVisible(false)} style={styles.dismissBtn}>
              <Text style={styles.dismissBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={!!detailsItem} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <ScrollView style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Situation details</Text>
            {detailsItem && (
              <>
                <DetailRow label="Beneficiaire" value={detailsItem.beneficiaire} />
                <DetailRow label="Status" value={detailsItem.status} />
                <DetailRow label="Date Op" value={detailsItem.dateOp} />
                <DetailRow label="Date Virement" value={detailsItem.dateVirement} />
                <DetailRow label="BE" value={detailsItem.be} />
                <DetailRow label="Numero OV" value={detailsItem.numeroOV} />
                <DetailRow label="Cheque" value={detailsItem.cheque} />
                <DetailRow label="Montant cheque" value={detailsItem.montantCheque} />
                <DetailRow label="Budget" value={detailsItem.budget} />
                <DetailRow label="Rubrique budget" value={detailsItem.rubriqueBudg} />
                <DetailRow label="Numero Op" value={detailsItem.numeroOp} />
                <DetailRow label="Montant Op" value={detailsItem.montantOp} />
                <DetailRow label="Objet depense" value={detailsItem.objetDepense} />
                <DetailRow label="Annee origine" value={detailsItem.anneeOrigine} />
                <DetailRow label="Projet" value={detailsItem.projet} />
                <DetailRow label="Title" value={detailsItem.title} />
                <DetailRow label="Description" value={detailsItem.description} />

                {isPaidStatus(detailsItem.status) && (detailsItem.be || detailsItem.beUrl) && (
                  <TouchableOpacity
                    style={[styles.applyBtn, { marginTop: 12 }]}
                    onPress={() => {
                      setDetailsItem(null);
                      fetchAndOpenBeFile(detailsItem.id, detailsItem.be || detailsItem.beUrl, onAuthExpired);
                    }}
                  >
                    <Text style={styles.applyBtnText}>View/Download BE</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity style={[styles.applyBtn, { marginTop: 10, marginBottom: 24 }]} onPress={() => setDetailsItem(null)}>
                  <Text style={styles.applyBtnText}>Close</Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function SituationCard({
  item,
  onDetails,
  onOpenBe,
}: {
  item: SituationItem;
  onDetails: () => void;
  onOpenBe: () => void;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{item.title}</Text>
      <Text style={styles.cardSub}>Beneficiaire: {item.beneficiaire}</Text>
      <Text style={styles.cardSub}>{item.description}</Text>
      <Text style={styles.cardStatus}>Status: {item.status}</Text>
      <View style={styles.cardActions}>
        {isPaidStatus(item.status) && (item.be || item.beUrl) && (
          <TouchableOpacity style={styles.outlineBtn} onPress={onOpenBe}>
            <Text style={styles.outlineBtnText}>View/Download BE</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.detailsBtn} onPress={onDetails}>
          <Text style={styles.detailsBtnText}>Details</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.lightBackground, padding: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: Colors.onSurface },
  heading: { fontSize: 26, fontWeight: 'bold', color: Colors.onSurface, marginBottom: 10 },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  filterBtn: {
    borderWidth: 1,
    borderColor: Colors.greenPrimary,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  filterBtnText: { color: Colors.greenPrimary, fontWeight: '600' },
  clearBtn: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  clearBtnText: { color: Colors.outline },
  paginationInfo: { fontSize: 12, color: Colors.outline, marginBottom: 10 },
  list: { paddingBottom: 8 },
  emptyText: { color: Colors.outline, textAlign: 'center', marginTop: 24 },
  card: {
    backgroundColor: Colors.greenContainer,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: '600', color: Colors.onSurface },
  cardSub: { fontSize: 13, color: Colors.onSurface, marginTop: 4 },
  cardStatus: { fontSize: 13, fontWeight: '600', color: Colors.greenPrimary, marginTop: 6 },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: Colors.greenPrimary,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  outlineBtnText: { color: Colors.greenPrimary, fontSize: 13 },
  detailsBtn: {
    backgroundColor: Colors.greenPrimary,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  detailsBtnText: { color: Colors.white, fontSize: 13 },
  pageNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  pageBtn: {
    backgroundColor: Colors.greenPrimary,
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  pageBtnDisabled: { opacity: 0.4 },
  pageBtnText: { color: Colors.white, fontWeight: '600' },
  pageLabel: { fontSize: 13, color: Colors.onSurface },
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '80%',
  },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: Colors.onSurface, marginBottom: 16 },
  filterSectionLabel: { fontSize: 13, fontWeight: '600', color: Colors.outline, marginBottom: 6, marginTop: 10 },
  chipRow: { flexDirection: 'row', marginBottom: 4 },
  chip: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginRight: 6,
  },
  chipActive: { backgroundColor: Colors.greenPrimary, borderColor: Colors.greenPrimary },
  chipText: { fontSize: 13, color: Colors.onSurface },
  chipTextActive: { color: Colors.white },
  modalActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  applyBtn: {
    backgroundColor: Colors.greenPrimary,
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    alignItems: 'center',
  },
  applyBtnText: { color: Colors.white, fontWeight: '600' },
  dismissBtn: { alignItems: 'center', marginTop: 10, padding: 10 },
  dismissBtnText: { color: Colors.outline },
  detailRow: { marginBottom: 10 },
  detailLabel: { fontSize: 12, fontWeight: '600', color: Colors.outline },
  detailValue: { fontSize: 14, color: Colors.onSurface },
});
