import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ActivityIndicator,
  Modal,
  ScrollView,
  TextInput,
  Platform,
  Pressable,
} from 'react-native';
import { Colors } from '../theme/colors';
import { fetchSituations, SituationItem } from '../network/situationApi';
import { BeDownloadStatus, fetchAndOpenBeFile } from '../network/beFileApi';
import { useBeneficiaireVoiceInput } from '../hooks/useBeneficiaireVoiceInput';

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
  currentUserRole: string;
}

function canSeeRestrictedSituationFields(role: string): boolean {
  const normalizedRole = (role || '').trim().toUpperCase().replace(/^ROLE_/, '');
  return normalizedRole === 'ADMIN' || normalizedRole === 'DG' || normalizedRole === 'DAF';
}

export default function SituationsScreen({ onAuthExpired, currentUserRole }: Props) {
  const [uiState, setUiState] = useState<UiState>({ kind: 'loading' });
  const [currentPage, setCurrentPage] = useState(1);
  const [filterVisible, setFilterVisible] = useState(false);
  const [detailsItem, setDetailsItem] = useState<SituationItem | null>(null);
  const [beDownloadStatus, setBeDownloadStatus] = useState<BeDownloadStatus | null>(null);
  const [downloadClockMs, setDownloadClockMs] = useState(Date.now());
  const [beneficiaireQuery, setBeneficiaireQuery] = useState('');
  const [isBeneficiaireDropdownOpen, setBeneficiaireDropdownOpen] = useState(false);

  const [appliedBeneficiaire, setAppliedBeneficiaire] = useState('');
  const [appliedDate, setAppliedDate] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('Tous');

  const [draftBeneficiaire, setDraftBeneficiaire] = useState('');
  const [draftStatus, setDraftStatus] = useState('Tous');

  const load = useCallback(async () => {
    setUiState({ kind: 'loading' });
    const result = await fetchSituations();
    if (result.type === 'AuthExpired') { onAuthExpired(); return; }
    if (result.type === 'Forbidden') { setUiState({ kind: 'error', message: "Vous n'avez pas l'autorisation de voir les situations (403)." }); return; }
    if (result.type === 'RateLimited') { setUiState({ kind: 'error', message: 'Trop de requetes (429). Merci de patienter puis reessayer.' }); return; }
    if (result.type === 'Error') { setUiState({ kind: 'error', message: result.message }); return; }
    setUiState({ kind: 'success', situations: result.situations });
    setCurrentPage(1);
  }, [onAuthExpired]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!beDownloadStatus) return;
    const timer = setInterval(() => setDownloadClockMs(Date.now()), 500);
    return () => clearInterval(timer);
  }, [beDownloadStatus]);

  const handleBeneficiaireTextChange = useCallback((text: string) => {
    setBeneficiaireQuery(text);
    setDraftBeneficiaire(text.trim());
    setBeneficiaireDropdownOpen(true);
  }, []);

  const {
    status: beneficiaireVoiceStatus,
    message: beneficiaireVoiceMessage,
    isListening: isBeneficiaireVoiceListening,
    isSupported: isBeneficiaireVoiceSupported,
    supportMessage: beneficiaireVoiceSupportMessage,
    toggle: toggleBeneficiaireVoice,
    stop: stopBeneficiaireVoice,
  } = useBeneficiaireVoiceInput({ onText: handleBeneficiaireTextChange });

  const closeFilterModal = useCallback(() => {
    stopBeneficiaireVoice();
    setFilterVisible(false);
    setBeneficiaireDropdownOpen(false);
  }, [stopBeneficiaireVoice]);

  const closeDetailsModal = useCallback(() => {
    setDetailsItem(null);
  }, []);

  const handleOpenBe = useCallback(async (item: SituationItem) => {
    if (beDownloadStatus) return;

    const startedAtMs = Date.now();
    setBeDownloadStatus({
      phase: 'preparing',
      bytesWritten: 0,
      totalBytes: null,
      progress: null,
      startedAtMs,
      elapsedMs: 0,
      estimatedRemainingMs: null,
    });

    try {
      await fetchAndOpenBeFile(
        item.id,
        item.be || item.beUrl,
        onAuthExpired,
        {
          onProgress: setBeDownloadStatus,
        }
      );
    } finally {
      setBeDownloadStatus(null);
    }
  }, [beDownloadStatus, onAuthExpired]);

  if (uiState.kind === 'loading') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.greenPrimary} />
        <Text style={styles.loadingText}>Chargement des situations...</Text>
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
            <Text style={styles.retryBtnText}>Reessayer</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const allSituations = uiState.situations;
  const canSeeRestrictedFields = canSeeRestrictedSituationFields(currentUserRole);
  const statusOptions = ['Tous', ...Array.from(new Set(allSituations.map((s) => s.status.trim()).filter(Boolean)))];
  const beneficiaireOptions = ['Tous', ...Array.from(new Set(allSituations.map((s) => s.beneficiaire.trim()).filter(Boolean)))];
  const normalizedBeneficiaireQuery = beneficiaireQuery.trim().toLowerCase();
  const beneficiaireSuggestions = beneficiaireOptions
    .filter((opt) => {
      if (!normalizedBeneficiaireQuery) return true;
      if (opt === 'Tous') return 'tous'.includes(normalizedBeneficiaireQuery);
      return opt.toLowerCase().includes(normalizedBeneficiaireQuery);
    })
    .slice(0, 15);

  const filtered = allSituations.filter((item) => {
    const okBenef = !appliedBeneficiaire || item.beneficiaire.toLowerCase().includes(appliedBeneficiaire.toLowerCase());
    const okDate = !appliedDate || item.date.includes(appliedDate);
    const okStatus = appliedStatus === 'Tous' || item.status.toLowerCase() === appliedStatus.toLowerCase();
    return okBenef && okDate && okStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(Math.max(currentPage, 1), totalPages);
  const pageItems = filtered.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE);
  const fromNum = filtered.length === 0 ? 0 : (safePage - 1) * ITEMS_PER_PAGE + 1;
  const toNum = Math.min(safePage * ITEMS_PER_PAGE, filtered.length);

  const activeFilters = [appliedBeneficiaire, appliedDate !== '', appliedStatus !== 'Tous'].filter(Boolean).length;

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Situations</Text>

      <View style={styles.filterRow}>
        <TouchableOpacity style={styles.filterBtn} onPress={() => {
          setDraftBeneficiaire(appliedBeneficiaire);
          setBeneficiaireQuery(appliedBeneficiaire);
          setBeneficiaireDropdownOpen(false);
          setDraftStatus(appliedStatus);
          setFilterVisible(true);
        }}>
          <Text style={styles.filterBtnText}>Filtrer{activeFilters > 0 ? ` (${activeFilters})` : ''}</Text>
        </TouchableOpacity>
        {activeFilters > 0 && (
          <TouchableOpacity style={styles.clearBtn} onPress={() => {
            setAppliedBeneficiaire('');
            setAppliedDate('');
            setAppliedStatus('Tous');
            setCurrentPage(1);
          }}>
            <Text style={styles.clearBtnText}>Effacer les filtres</Text>
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.paginationInfo}>
        Affichage {fromNum}-{toNum} sur {filtered.length} (Page {safePage}/{totalPages})
      </Text>

      <FlatList
        data={pageItems}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <SituationCard
            item={item}
            onDetails={() => setDetailsItem(item)}
            onOpenBe={() => handleOpenBe(item)}
          />
        )}
        ListEmptyComponent={<Text style={styles.emptyText}>Aucune situation trouvee</Text>}
        contentContainerStyle={styles.list}
      />

      <View style={styles.pageNav}>
        <TouchableOpacity
          style={[styles.pageBtn, safePage <= 1 && styles.pageBtnDisabled]}
          onPress={() => setCurrentPage((p) => Math.max(1, p - 1))}
          disabled={safePage <= 1}
        >
          <Text style={styles.pageBtnText}>Precedent</Text>
        </TouchableOpacity>
        <Text style={styles.pageLabel}>{safePage} / {totalPages}</Text>
        <TouchableOpacity
          style={[styles.pageBtn, safePage >= totalPages && styles.pageBtnDisabled]}
          onPress={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          disabled={safePage >= totalPages}
        >
          <Text style={styles.pageBtnText}>Suivant</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={filterVisible} animationType="slide" transparent onRequestClose={closeFilterModal}>
        <Pressable style={styles.modalOverlay} onPress={closeFilterModal}>
          <TouchableWithoutFeedback onPress={() => {}}>
            <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Filtre</Text>

            <Text style={styles.filterSectionLabel}>Beneficiaire</Text>
            <View style={styles.dropdownContainer}>
              <View style={styles.voiceInputRow}>
                <TextInput
                  style={[styles.dropdownInput, styles.voiceTextInput]}
                  value={beneficiaireQuery}
                  onFocus={() => setBeneficiaireDropdownOpen(true)}
                  onChangeText={handleBeneficiaireTextChange}
                  placeholder="Ecrire ou parler pour chercher un beneficiaire"
                  placeholderTextColor={Colors.outline}
                />
                <TouchableOpacity
                  style={[
                    styles.voiceBtn,
                    isBeneficiaireVoiceListening && styles.voiceBtnActive,
                    (!isBeneficiaireVoiceSupported || beneficiaireVoiceStatus === 'processing') &&
                      styles.voiceBtnDisabled,
                  ]}
                  onPress={toggleBeneficiaireVoice}
                  disabled={!isBeneficiaireVoiceSupported || beneficiaireVoiceStatus === 'processing'}
                >
                  <Text
                    style={[
                      styles.voiceBtnText,
                      isBeneficiaireVoiceListening && styles.voiceBtnTextActive,
                    ]}
                  >
                    {isBeneficiaireVoiceListening ? 'Stop' : 'Parler'}
                  </Text>
                </TouchableOpacity>
              </View>
              <Text
                style={[
                  styles.voiceHint,
                  beneficiaireVoiceStatus === 'error' && styles.voiceHintError,
                ]}
              >
                {!isBeneficiaireVoiceSupported
                  ? (beneficiaireVoiceSupportMessage ||
                    "Dictee vocale indisponible sur cet appareil.")
                  : beneficiaireVoiceMessage ||
                    (beneficiaireVoiceStatus === 'processing'
                      ? 'Traitement de la voix...'
                      : beneficiaireVoiceStatus === 'listening' || beneficiaireVoiceStatus === 'connecting'
                        ? 'Parlez maintenant, le nom sera ajoute automatiquement.'
                        : 'Tapez le nom ou appuyez sur Parler.')}
              </Text>
              {isBeneficiaireDropdownOpen && (
                <View style={styles.dropdownList}>
                  {beneficiaireSuggestions.length === 0 ? (
                    <Text style={styles.dropdownEmpty}>Aucune suggestion</Text>
                  ) : (
                    beneficiaireSuggestions.map((opt) => {
                      const isSelected =
                        (opt === 'Tous' && draftBeneficiaire === '') ||
                        draftBeneficiaire.toLowerCase() === opt.toLowerCase();
                      return (
                        <TouchableOpacity
                          key={opt}
                          style={[styles.dropdownItem, isSelected && styles.dropdownItemActive]}
                          onPress={() => {
                            if (opt === 'Tous') {
                              setDraftBeneficiaire('');
                              setBeneficiaireQuery('');
                            } else {
                              setDraftBeneficiaire(opt);
                              setBeneficiaireQuery(opt);
                            }
                            setBeneficiaireDropdownOpen(false);
                          }}
                        >
                          <Text style={[styles.dropdownItemText, isSelected && styles.dropdownItemTextActive]}>
                            {opt}
                          </Text>
                        </TouchableOpacity>
                      );
                    })
                  )}
                </View>
              )}
            </View>

            <Text style={styles.filterSectionLabel}>Statut</Text>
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
                setBeneficiaireQuery('');
                setBeneficiaireDropdownOpen(false);
                setDraftStatus('Tous');
              }}>
                <Text style={styles.clearBtnText}>Effacer</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.applyBtn} onPress={() => {
                setAppliedBeneficiaire(draftBeneficiaire);
                setAppliedStatus(draftStatus);
                setCurrentPage(1);
                closeFilterModal();
              }}>
                <Text style={styles.applyBtnText}>Appliquer</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={closeFilterModal} style={styles.dismissBtn}>
              <Text style={styles.dismissBtnText}>Annuler</Text>
            </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </Pressable>
      </Modal>

      <Modal visible={!!detailsItem} animationType="slide" transparent onRequestClose={closeDetailsModal}>
        <Pressable style={styles.modalOverlay} onPress={closeDetailsModal}>
          <TouchableWithoutFeedback onPress={() => {}}>
            <View style={[styles.modalSheet, styles.detailsModalSheet]}>
            <Text style={styles.modalTitle}>Details de la situation</Text>
            <ScrollView
              style={styles.detailsScroll}
              contentContainerStyle={styles.detailsScrollContent}
              showsVerticalScrollIndicator
              nestedScrollEnabled
            >
              {detailsItem && (
              <>
                <DetailRow label="Beneficiaire" value={detailsItem.beneficiaire} />
                <DetailRow label="Statut" value={detailsItem.status} />
                <DetailRow label="Date Virement" value={detailsItem.dateVirement} />
                <DetailRow label="Numero OV" value={detailsItem.numeroOV} />
                <DetailRow label="Cheque" value={detailsItem.cheque} />
                <DetailRow label="Montant OV" value={detailsItem.montantCheque} />
                <DetailRow label="Objet depense" value={detailsItem.objetDepense} />
                <DetailRow label="Projet" value={detailsItem.projet} />

                {canSeeRestrictedFields && (
                  <>
                    <DetailRow label="Date Op" value={detailsItem.dateOp} />
                    <DetailRow label="BE" value={detailsItem.be} />
                    <DetailRow label="Budget" value={detailsItem.budget} />
                    <DetailRow label="Rubrique budget" value={detailsItem.rubriqueBudg} />
                    <DetailRow label="Numero Op" value={detailsItem.numeroOp} />
                    <DetailRow label="Montant Op" value={detailsItem.montantOp} />
                    <DetailRow label="Annee origine" value={detailsItem.anneeOrigine} />
                  </>
                )}
              </>
              )}
            </ScrollView>

            <View style={styles.detailsFooter}>
              {detailsItem && isPaidStatus(detailsItem.status) && (detailsItem.be || detailsItem.beUrl) && (
                <TouchableOpacity
                  style={[styles.applyBtn, styles.detailsFooterBtn]}
                  onPress={() => handleOpenBe(detailsItem)}
                >
                  <Text style={styles.applyBtnText}>Voir/Telecharger BE</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[
                  styles.clearBtn,
                  styles.detailsFooterBtn,
                  !detailsItem || !(isPaidStatus(detailsItem.status) && (detailsItem.be || detailsItem.beUrl))
                    ? styles.detailsFooterBtnFull
                    : null,
                ]}
                onPress={closeDetailsModal}
              >
                <Text style={styles.clearBtnText}>Fermer</Text>
              </TouchableOpacity>
            </View>
            </View>
          </TouchableWithoutFeedback>
        </Pressable>
      </Modal>

      <Modal visible={!!beDownloadStatus} animationType="fade" transparent>
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={Colors.greenPrimary} />
            <Text style={styles.loadingTitle}>
              {beDownloadStatus?.phase === 'opening' ? 'Ouverture du BE...' : 'Telechargement du BE...'}
            </Text>
            <Text style={styles.loadingMessage}>
              {beDownloadStatus?.phase === 'preparing'
                ? 'Preparation du document, merci de patienter.'
                : beDownloadStatus?.phase === 'opening'
                  ? 'Le fichier est pret. Ouverture en cours...'
                  : 'Le fichier est en cours de telechargement.'}
            </Text>

            {beDownloadStatus?.progress != null ? (
              <>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.max(6, Math.round(beDownloadStatus.progress * 100))}%` },
                    ]}
                  />
                </View>
                <Text style={styles.progressPercent}>
                  {Math.round(beDownloadStatus.progress * 100)}%
                </Text>
                <Text style={styles.loadingMeta}>
                  {formatBytes(beDownloadStatus.bytesWritten)} / {formatBytes(beDownloadStatus.totalBytes || 0)}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.loadingMeta}>
                  {beDownloadStatus?.totalBytes != null
                    ? `Taille du fichier: ${formatBytes(beDownloadStatus.totalBytes)}`
                    : 'Taille du fichier inconnue, progression indisponible.'}
                </Text>
                {beDownloadStatus && beDownloadStatus.bytesWritten > 0 && (
                  <Text style={styles.loadingMeta}>
                    Telecharge jusqu'ici: {formatBytes(beDownloadStatus.bytesWritten)}
                  </Text>
                )}
              </>
            )}

            <Text style={styles.loadingMeta}>
              Temps ecoule: {formatDuration(
                Math.max(
                  beDownloadStatus?.elapsedMs || 0,
                  beDownloadStatus ? downloadClockMs - beDownloadStatus.startedAtMs : 0
                )
              )}
            </Text>

            {beDownloadStatus?.estimatedRemainingMs != null && (
              <Text style={styles.loadingMeta}>
                Temps restant estime: {formatDuration(beDownloadStatus.estimatedRemainingMs)}
              </Text>
            )}
          </View>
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
      <Text style={styles.cardStatus}>Statut: {item.status}</Text>
      <View style={styles.cardActions}>
        {isPaidStatus(item.status) && (item.be || item.beUrl) && (
          <TouchableOpacity style={styles.outlineBtn} onPress={onOpenBe}>
            <Text style={styles.outlineBtnText}>Voir/Telecharger BE</Text>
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

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds} s`;

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes} min ${seconds.toString().padStart(2, '0')} s`;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${Math.round(bytes)} B`;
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
    width: '100%',
  },
  detailsModalSheet: {
    paddingBottom: 16,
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
  dropdownContainer: { marginBottom: 6 },
  voiceInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dropdownInput: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 9,
    fontSize: 14,
    color: Colors.onSurface,
    backgroundColor: Colors.white,
  },
  voiceTextInput: {
    flex: 1,
  },
  voiceBtn: {
    borderWidth: 1,
    borderColor: Colors.greenPrimary,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 12 : 9,
    minWidth: 76,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  voiceBtnActive: {
    backgroundColor: Colors.greenPrimary,
  },
  voiceBtnDisabled: {
    opacity: 0.45,
  },
  voiceBtnText: {
    color: Colors.greenPrimary,
    fontWeight: '700',
    fontSize: 13,
  },
  voiceBtnTextActive: {
    color: Colors.white,
  },
  voiceHint: {
    marginTop: 6,
    fontSize: 12,
    color: Colors.outline,
  },
  voiceHintError: {
    color: Colors.error,
  },
  dropdownList: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: 8,
    backgroundColor: Colors.white,
    maxHeight: 180,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ECECEC',
  },
  dropdownItemActive: {
    backgroundColor: Colors.greenContainer,
  },
  dropdownItemText: {
    fontSize: 13,
    color: Colors.onSurface,
  },
  dropdownItemTextActive: {
    color: Colors.greenPrimary,
    fontWeight: '600',
  },
  dropdownEmpty: {
    fontSize: 13,
    color: Colors.outline,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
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
  detailsScroll: {
    flexGrow: 0,
  },
  detailsScrollContent: {
    paddingBottom: 8,
  },
  detailsFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 14,
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#ECECEC',
  },
  detailsFooterBtn: {
    flex: 1,
    justifyContent: 'center',
  },
  detailsFooterBtnFull: {
    flex: 0,
    minWidth: 120,
    marginLeft: 'auto',
  },
  loadingOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.white,
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
  },
  loadingTitle: {
    marginTop: 14,
    fontSize: 18,
    fontWeight: '700',
    color: Colors.onSurface,
    textAlign: 'center',
  },
  loadingMessage: {
    marginTop: 8,
    fontSize: 13,
    color: Colors.outline,
    textAlign: 'center',
    lineHeight: 19,
  },
  progressTrack: {
    width: '100%',
    height: 10,
    borderRadius: 999,
    backgroundColor: Colors.surfaceVariant,
    overflow: 'hidden',
    marginTop: 16,
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Colors.greenPrimary,
  },
  progressPercent: {
    marginTop: 10,
    fontSize: 22,
    fontWeight: '700',
    color: Colors.greenPrimary,
  },
  loadingMeta: {
    marginTop: 8,
    fontSize: 13,
    color: Colors.onSurface,
    textAlign: 'center',
  },
  detailRow: { marginBottom: 10 },
  detailLabel: { fontSize: 12, fontWeight: '600', color: Colors.outline },
  detailValue: { fontSize: 14, color: Colors.onSurface },
});

