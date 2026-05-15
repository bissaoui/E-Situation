import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import {
  createAdminUser,
  deleteAdminUser,
  fetchAdminUsers,
  resetAdminUserMfa,
  updateAdminUser,
} from '../network/usersApi';
import type { AdminUser, AdminUserRole } from '../network/usersApi';
import { Colors } from '../theme/colors';
import { InputSecurity } from '../utils/inputSecurity';

interface Props {
  onAuthExpired: () => void;
  currentUserRole: string;
}

const ROLE_OPTIONS: AdminUserRole[] = ['ADMIN', 'USER', 'DG', 'DAF', 'DDZA', 'DDZO'];

function isAdminRole(role: string): boolean {
  return (role || '').trim().toUpperCase().replace(/^ROLE_/, '') === 'ADMIN';
}

function sortUsers(users: AdminUser[]): AdminUser[] {
  return [...users].sort((left, right) =>
    left.username.localeCompare(right.username, 'fr', { sensitivity: 'base' })
  );
}

function formatDateTime(value: string | null): string {
  if (!value) return '';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString('fr-FR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toRoleLabel(role: AdminUserRole): string {
  if (role === 'ADMIN') return 'Admin';
  if (role === 'USER') return 'User';
  return role;
}

function roleRequiresMfa(role: AdminUserRole): boolean {
  return role !== 'USER';
}

export default function AdminUsersScreen({ onAuthExpired, currentUserRole }: Props) {
  const canManageUsers = useMemo(() => isAdminRole(currentUserRole), [currentUserRole]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [screenError, setScreenError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [draftUsername, setDraftUsername] = useState('');
  const [draftRole, setDraftRole] = useState<AdminUserRole>('USER');
  const [draftPassword, setDraftPassword] = useState('');
  const [draftConfirmPassword, setDraftConfirmPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState<number | null>(null);
  const [resettingUserId, setResettingUserId] = useState<number | null>(null);
  const passwordRuleChecks = useMemo(
    () => InputSecurity.getPasswordRuleChecks(draftPassword, draftUsername),
    [draftPassword, draftUsername]
  );

  const load = useCallback(async (showLoading: boolean) => {
    if (!canManageUsers) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (showLoading) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    setScreenError(null);

    const result = await fetchAdminUsers();

    if (showLoading) {
      setLoading(false);
    } else {
      setRefreshing(false);
    }

    if (result.type === 'AuthExpired') {
      onAuthExpired();
      return;
    }
    if (result.type === 'Forbidden') {
      setScreenError("Vous n'avez pas l'autorisation d'administrer les utilisateurs (403).");
      return;
    }
    if (result.type === 'RateLimited') {
      setScreenError('Trop de requetes (429). Merci de patienter puis reessayer.');
      return;
    }
    if (result.type === 'Error') {
      setScreenError(result.message);
      return;
    }

    setUsers(result.users);
  }, [canManageUsers, onAuthExpired]);

  useEffect(() => {
    if (!canManageUsers) {
      setLoading(false);
      return;
    }

    void load(true);
  }, [canManageUsers, load]);

  const filteredUsers = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    if (!normalizedQuery) return users;

    return users.filter((user) => {
      return (
        user.username.toLowerCase().includes(normalizedQuery) ||
        user.role.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [searchQuery, users]);

  const totalAdmins = useMemo(
    () => users.filter((user) => user.role === 'ADMIN').length,
    [users]
  );
  const totalWithMfa = useMemo(
    () => users.filter((user) => user.mfaEnabled).length,
    [users]
  );

  const resetForm = useCallback(() => {
    setEditingUser(null);
    setDraftUsername('');
    setDraftRole('USER');
    setDraftPassword('');
    setDraftConfirmPassword('');
    setFormError(null);
  }, []);

  const closeModal = useCallback(() => {
    if (submitting) return;
    setModalVisible(false);
    resetForm();
  }, [resetForm, submitting]);

  const openCreateModal = useCallback(() => {
    resetForm();
    setSuccessMessage(null);
    setModalVisible(true);
  }, [resetForm]);

  const openEditModal = useCallback((user: AdminUser) => {
    setEditingUser(user);
    setDraftUsername(user.username);
    setDraftRole(user.role);
    setDraftPassword('');
    setDraftConfirmPassword('');
    setFormError(null);
    setSuccessMessage(null);
    setModalVisible(true);
  }, []);

  const handleSubmit = useCallback(async () => {
    setFormError(null);
    setScreenError(null);
    setSuccessMessage(null);

    const username = draftUsername.trim();
    const password = draftPassword;
    const confirmPassword = draftConfirmPassword;

    if (!InputSecurity.isValidUsername(username)) {
      setFormError("Le nom d'utilisateur doit contenir 3 a 30 caracteres valides.");
      return;
    }

    if (!ROLE_OPTIONS.includes(draftRole)) {
      setFormError('Role utilisateur invalide.');
      return;
    }

    if (!editingUser && !password) {
      setFormError('Le mot de passe est obligatoire pour un nouvel utilisateur.');
      return;
    }

    if (password || confirmPassword) {
      const validationMessage = InputSecurity.getPasswordValidationMessage(password, username);
      if (validationMessage) {
        setFormError(validationMessage);
        return;
      }
      if (password !== confirmPassword) {
        setFormError('La confirmation du mot de passe ne correspond pas.');
        return;
      }
    }

    setSubmitting(true);

    const payload = {
      username,
      role: draftRole,
      ...(password ? { password } : {}),
    };

    const result = editingUser
      ? await updateAdminUser(editingUser.id, payload)
      : await createAdminUser(payload);

    setSubmitting(false);

    if (result.type === 'AuthExpired') {
      closeModal();
      onAuthExpired();
      return;
    }
    if (result.type === 'Forbidden') {
      setFormError("Vous n'avez pas l'autorisation d'effectuer cette action.");
      return;
    }
    if (result.type === 'RateLimited') {
      setFormError('Trop de requetes. Merci de patienter puis reessayer.');
      return;
    }
    if (result.type === 'Error') {
      setFormError(result.message);
      return;
    }

    setUsers((current) => {
      const withoutEdited = editingUser
        ? current.filter((user) => user.id !== editingUser.id)
        : current;
      return sortUsers([...withoutEdited, result.user]);
    });
    setSuccessMessage(editingUser ? 'Utilisateur modifie avec succes.' : 'Utilisateur cree avec succes.');
    closeModal();
  }, [
    closeModal,
    draftConfirmPassword,
    draftPassword,
    draftRole,
    draftUsername,
    editingUser,
    onAuthExpired,
  ]);

  const executeDelete = useCallback(async (user: AdminUser) => {
    setDeletingUserId(user.id);
    setScreenError(null);
    setSuccessMessage(null);

    const result = await deleteAdminUser(user.id);

    setDeletingUserId(null);

    if (result.type === 'AuthExpired') {
      onAuthExpired();
      return;
    }
    if (result.type === 'Forbidden') {
      setScreenError("Vous n'avez pas l'autorisation de supprimer cet utilisateur.");
      return;
    }
    if (result.type === 'RateLimited') {
      setScreenError('Trop de requetes. Merci de patienter puis reessayer.');
      return;
    }
    if (result.type === 'Error') {
      setScreenError(result.message);
      return;
    }

    setUsers((current) => current.filter((item) => item.id !== user.id));
    setSuccessMessage(`Utilisateur ${user.username} supprime avec succes.`);
  }, [onAuthExpired]);

  const confirmDelete = useCallback((user: AdminUser) => {
    const message = `Supprimer l'utilisateur ${user.username} ?`;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(message)) {
        void executeDelete(user);
      }
      return;
    }

    Alert.alert('Suppression', message, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void executeDelete(user);
        },
      },
    ]);
  }, [executeDelete]);

  const executeResetMfa = useCallback(async (user: AdminUser) => {
    setResettingUserId(user.id);
    setScreenError(null);
    setSuccessMessage(null);

    const result = await resetAdminUserMfa(user.id);

    setResettingUserId(null);

    if (result.type === 'AuthExpired') {
      onAuthExpired();
      return;
    }
    if (result.type === 'Forbidden') {
      setScreenError("Vous n'avez pas l'autorisation de reinitialiser la MFA de cet utilisateur.");
      return;
    }
    if (result.type === 'RateLimited') {
      setScreenError('Trop de requetes. Merci de patienter puis reessayer.');
      return;
    }
    if (result.type === 'Error') {
      setScreenError(result.message);
      return;
    }

    setUsers((current) =>
      sortUsers(current.map((item) => (item.id === result.user.id ? result.user : item)))
    );
    setSuccessMessage(
      `QR code MFA reinitialise pour ${user.username}. Il devra configurer un nouveau QR code a la prochaine connexion.`
    );
  }, [onAuthExpired]);

  const confirmResetMfa = useCallback((user: AdminUser) => {
    const message =
      `Reinitialiser le QR code MFA de ${user.username} ? ` +
      `Ses sessions de connexion seront invalidees et il devra reconfigurer son OTP.`;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(message)) {
        void executeResetMfa(user);
      }
      return;
    }

    Alert.alert('Reset QR code', message, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Reinitialiser',
        style: 'destructive',
        onPress: () => {
          void executeResetMfa(user);
        },
      },
    ]);
  }, [executeResetMfa]);

  if (!canManageUsers) {
    return (
      <View style={styles.container}>
        <Text style={styles.heading}>Administration utilisateurs</Text>
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>
            Cette interface est reservee aux comptes admin.
          </Text>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.greenPrimary} />
        <Text style={styles.loadingText}>Chargement des utilisateurs...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Administration utilisateurs</Text>
      <Text style={styles.subheading}>
        Creez, modifiez et supprimez les comptes applicatifs depuis cette zone admin.
      </Text>

      <View style={styles.summaryRow}>
        <SummaryBadge label="Total" value={String(users.length)} />
        <SummaryBadge label="Admins" value={String(totalAdmins)} />
        <SummaryBadge label="MFA active" value={String(totalWithMfa)} />
      </View>

      <View style={styles.toolbarCard}>
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={(text) => setSearchQuery(InputSecurity.sanitizeUsernameInput(text))}
          placeholder="Rechercher par username ou role"
          placeholderTextColor={Colors.outline}
        />

        <View style={styles.toolbarActions}>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => {
              void load(false);
            }}
            disabled={refreshing}
          >
            {refreshing ? (
              <ActivityIndicator color={Colors.greenPrimary} />
            ) : (
              <Text style={styles.secondaryButtonText}>Actualiser</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.primaryButton} onPress={openCreateModal}>
            <Text style={styles.primaryButtonText}>Nouvel utilisateur</Text>
          </TouchableOpacity>
        </View>
      </View>

      {screenError ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{screenError}</Text>
        </View>
      ) : null}

      {successMessage ? (
        <View style={styles.successCard}>
          <Text style={styles.successText}>{successMessage}</Text>
        </View>
      ) : null}

      <FlatList
        data={filteredUsers}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {users.length === 0
              ? 'Aucun utilisateur trouve.'
              : 'Aucun utilisateur ne correspond a votre recherche.'}
          </Text>
        }
        renderItem={({ item }) => {
          const isDeleting = deletingUserId === item.id;
          const isResetting = resettingUserId === item.id;
          const isBusy = isDeleting || isResetting;
          const canResetMfa = roleRequiresMfa(item.role);
          return (
            <View style={styles.userCard}>
              <View style={styles.userHeaderRow}>
                <View style={styles.userHeadingWrap}>
                  <Text style={styles.userTitle}>{item.username}</Text>
                  <Text style={styles.userMeta}>ID #{item.id}</Text>
                </View>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>{toRoleLabel(item.role)}</Text>
                </View>
              </View>

              <View style={styles.userBadgeRow}>
                <InlineBadge
                  text={item.mfaEnabled ? 'MFA active' : 'MFA inactive'}
                  tone={item.mfaEnabled ? 'success' : 'neutral'}
                />
                <InlineBadge
                  text={`Echecs login: ${item.failedLoginAttempts}`}
                  tone={item.failedLoginAttempts > 0 ? 'warning' : 'neutral'}
                />
                {item.lockedUntil ? (
                  <InlineBadge
                    text={`Verrouille jusqu'au ${formatDateTime(item.lockedUntil)}`}
                    tone="danger"
                  />
                ) : null}
              </View>

              <View style={styles.infoBlock}>
                <Text style={styles.infoLine}>
                  Notice privacy: {item.privacyNoticeVersion || 'Aucune'}
                </Text>
                <Text style={styles.infoLine}>
                  Lecture notice: {formatDateTime(item.privacyNoticeAcceptedAt) || 'Non enregistree'}
                </Text>
                <Text style={styles.infoLine}>
                  Demande suppression: {formatDateTime(item.deletionRequestedAt) || 'Aucune'}
                </Text>
                {item.deletionRequestReason ? (
                  <Text style={styles.infoLine}>
                    Motif suppression: {item.deletionRequestReason}
                  </Text>
                ) : null}
              </View>

              <View style={styles.userActions}>
                {canResetMfa && (
                  <TouchableOpacity
                    style={[styles.warningButton, isBusy && styles.buttonDisabled]}
                    onPress={() => confirmResetMfa(item)}
                    disabled={isBusy}
                  >
                    {isResetting ? (
                      <ActivityIndicator color={Colors.white} />
                    ) : (
                      <Text style={styles.warningButtonText}>Reset QR code</Text>
                    )}
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={() => openEditModal(item)}
                  disabled={isBusy}
                >
                  <Text style={styles.secondaryButtonText}>Modifier</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.dangerButton, isBusy && styles.buttonDisabled]}
                  onPress={() => confirmDelete(item)}
                  disabled={isBusy}
                >
                  {isDeleting ? (
                    <ActivityIndicator color={Colors.white} />
                  ) : (
                    <Text style={styles.dangerButtonText}>Supprimer</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={closeModal}>
        <Pressable style={styles.modalOverlay} onPress={closeModal}>
          <TouchableWithoutFeedback onPress={() => {}}>
            <View style={styles.modalSheet}>
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.modalTitle}>
                  {editingUser ? 'Modifier utilisateur' : 'Creer utilisateur'}
                </Text>
                <Text style={styles.modalHelp}>
                  {editingUser
                    ? 'Modifiez le username, le role, et laissez le mot de passe vide si vous ne voulez pas le changer.'
                    : 'Renseignez un username, un role et un mot de passe fort.'}
                </Text>

                <View style={styles.field}>
                  <Text style={styles.label}>Nom utilisateur</Text>
                  <TextInput
                    style={styles.input}
                    value={draftUsername}
                    onChangeText={(text) => setDraftUsername(InputSecurity.sanitizeUsernameInput(text))}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!submitting}
                    placeholder="ex: admin_bis"
                    placeholderTextColor={Colors.outline}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Role</Text>
                  <View style={styles.roleOptionsRow}>
                    {ROLE_OPTIONS.map((role) => {
                      const active = draftRole === role;
                      return (
                        <TouchableOpacity
                          key={role}
                          style={[styles.roleOption, active && styles.roleOptionActive]}
                          onPress={() => setDraftRole(role)}
                          disabled={submitting}
                        >
                          <Text
                            style={[
                              styles.roleOptionText,
                              active && styles.roleOptionTextActive,
                            ]}
                          >
                            {toRoleLabel(role)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>
                    {editingUser ? 'Nouveau mot de passe' : 'Mot de passe'}
                  </Text>
                  <TextInput
                    style={styles.input}
                    value={draftPassword}
                    onChangeText={(text) => setDraftPassword(InputSecurity.sanitizePasswordInput(text))}
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry
                    editable={!submitting}
                    placeholder={editingUser ? 'Laisser vide pour conserver' : 'Au moins 12 caracteres'}
                    placeholderTextColor={Colors.outline}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Confirmer le mot de passe</Text>
                  <TextInput
                    style={styles.input}
                    value={draftConfirmPassword}
                    onChangeText={(text) => setDraftConfirmPassword(InputSecurity.sanitizePasswordInput(text))}
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry
                    editable={!submitting}
                    placeholder="Retaper le mot de passe"
                    placeholderTextColor={Colors.outline}
                  />
                </View>

                <View style={styles.passwordRulesCard}>
                  <Text style={styles.passwordRulesTitle}>Verification du mot de passe</Text>
                  {passwordRuleChecks.map((rule) => (
                    <View key={rule.key} style={styles.passwordRuleRow}>
                      <View
                        style={[
                          styles.passwordRuleDot,
                          rule.isValid ? styles.passwordRuleDotOk : styles.passwordRuleDotPending,
                        ]}
                      />
                      <Text
                        style={[
                          styles.passwordRuleText,
                          rule.isValid ? styles.passwordRuleTextOk : styles.passwordRuleTextPending,
                        ]}
                      >
                        {rule.label} ({rule.isValid ? 'OK' : 'A corriger'})
                      </Text>
                    </View>
                  ))}
                </View>

                {formError ? <Text style={styles.formErrorText}>{formError}</Text> : null}

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={closeModal}
                    disabled={submitting}
                  >
                    <Text style={styles.secondaryButtonText}>Annuler</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.primaryButton, submitting && styles.buttonDisabled]}
                    onPress={() => {
                      void handleSubmit();
                    }}
                    disabled={submitting}
                  >
                    {submitting ? (
                      <ActivityIndicator color={Colors.white} />
                    ) : (
                      <Text style={styles.primaryButtonText}>
                        {editingUser ? 'Enregistrer' : 'Creer'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </Pressable>
      </Modal>
    </View>
  );
}

function SummaryBadge({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryBadge}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

function InlineBadge({
  text,
  tone,
}: {
  text: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
}) {
  return (
    <View
      style={[
        styles.inlineBadge,
        tone === 'success' && styles.inlineBadgeSuccess,
        tone === 'warning' && styles.inlineBadgeWarning,
        tone === 'danger' && styles.inlineBadgeDanger,
      ]}
    >
      <Text style={styles.inlineBadgeText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.lightBackground,
    padding: 20,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.lightBackground,
  },
  loadingText: {
    marginTop: 12,
    color: Colors.onSurface,
  },
  heading: {
    fontSize: 26,
    fontWeight: 'bold',
    color: Colors.onSurface,
  },
  subheading: {
    marginTop: 6,
    marginBottom: 14,
    fontSize: 13,
    color: Colors.outline,
    lineHeight: 19,
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  summaryBadge: {
    minWidth: 92,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: '#D8DFD5',
  },
  summaryLabel: {
    fontSize: 12,
    color: Colors.outline,
  },
  summaryValue: {
    marginTop: 3,
    fontSize: 18,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  toolbarCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D8DFD5',
    marginBottom: 12,
    gap: 12,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    fontSize: 14,
    color: Colors.onSurface,
    backgroundColor: Colors.white,
  },
  toolbarActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  primaryButton: {
    backgroundColor: Colors.greenPrimary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 150,
  },
  primaryButtonText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 13,
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: Colors.greenPrimary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
    minWidth: 120,
  },
  secondaryButtonText: {
    color: Colors.greenPrimary,
    fontWeight: '700',
    fontSize: 13,
  },
  dangerButton: {
    backgroundColor: Colors.error,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 120,
  },
  dangerButtonText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 13,
  },
  warningButton: {
    backgroundColor: Colors.goldSecondary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 140,
  },
  warningButtonText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 13,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  errorCard: {
    backgroundColor: Colors.goldContainer,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  successCard: {
    backgroundColor: Colors.greenContainer,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  errorText: {
    color: Colors.onSurface,
    lineHeight: 20,
  },
  successText: {
    color: Colors.greenPrimary,
    fontWeight: '700',
    lineHeight: 20,
  },
  listContent: {
    paddingBottom: 18,
  },
  emptyText: {
    marginTop: 40,
    textAlign: 'center',
    color: Colors.outline,
  },
  userCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D8DFD5',
    marginBottom: 12,
  },
  userHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  userHeadingWrap: {
    flex: 1,
  },
  userTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  userMeta: {
    marginTop: 4,
    fontSize: 12,
    color: Colors.outline,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.goldContainer,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  roleBadgeText: {
    color: Colors.goldSecondary,
    fontWeight: '700',
    fontSize: 12,
  },
  userBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  inlineBadge: {
    backgroundColor: '#EFF1F2',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  inlineBadgeSuccess: {
    backgroundColor: '#DDF4E8',
  },
  inlineBadgeWarning: {
    backgroundColor: '#F6E7C6',
  },
  inlineBadgeDanger: {
    backgroundColor: '#F8D7DA',
  },
  inlineBadgeText: {
    color: Colors.onSurface,
    fontSize: 12,
    fontWeight: '600',
  },
  infoBlock: {
    marginTop: 12,
    gap: 5,
  },
  infoLine: {
    color: Colors.onSurface,
    fontSize: 13,
    lineHeight: 18,
  },
  userActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    maxHeight: '85%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  modalHelp: {
    marginTop: 8,
    marginBottom: 16,
    color: Colors.outline,
    fontSize: 13,
    lineHeight: 19,
  },
  field: {
    marginBottom: 14,
  },
  label: {
    marginBottom: 6,
    fontSize: 13,
    color: Colors.outline,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    fontSize: 14,
    color: Colors.onSurface,
    backgroundColor: Colors.white,
  },
  roleOptionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleOption: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: Colors.white,
  },
  roleOptionActive: {
    backgroundColor: Colors.greenPrimary,
    borderColor: Colors.greenPrimary,
  },
  roleOptionText: {
    color: Colors.onSurface,
    fontSize: 13,
    fontWeight: '600',
  },
  roleOptionTextActive: {
    color: Colors.white,
  },
  passwordRule: {
    marginTop: -4,
    marginBottom: 12,
    color: Colors.outline,
    fontSize: 12,
  },
  passwordRulesCard: {
    marginTop: -2,
    marginBottom: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8F7F2',
    borderWidth: 1,
    borderColor: '#E2DDD3',
    gap: 8,
  },
  passwordRulesTitle: {
    color: Colors.onSurface,
    fontSize: 13,
    fontWeight: '700',
  },
  passwordRuleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  passwordRuleDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  passwordRuleDotOk: {
    backgroundColor: Colors.greenPrimary,
  },
  passwordRuleDotPending: {
    backgroundColor: Colors.error,
  },
  passwordRuleText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  passwordRuleTextOk: {
    color: Colors.greenPrimary,
    fontWeight: '600',
  },
  passwordRuleTextPending: {
    color: Colors.outline,
  },
  formErrorText: {
    color: Colors.error,
    marginBottom: 12,
    lineHeight: 19,
  },
  modalActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
    paddingTop: 4,
    paddingBottom: 8,
  },
});
