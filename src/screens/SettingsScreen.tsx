import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Linking,
} from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Colors } from '../theme/colors';
import { InputSecurity } from '../utils/inputSecurity';
import {
  acknowledgePrivacy,
  changePassword,
  exportMyData,
  requestDeletion,
} from '../network/accountApi';
import { getApiBaseUrl } from '../network/apiClient';

interface Props {
  onAuthExpired: () => void;
}

const PRIVACY_NOTICE_VERSION = '2026-05';

export default function SettingsScreen({ onAuthExpired }: Props) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    return (
      !loading &&
      currentPassword.length > 0 &&
      newPassword.length >= 12 &&
      confirmPassword.length >= 12
    );
  }, [loading, currentPassword, newPassword, confirmPassword]);

  async function handleChangePassword() {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMessage('Tous les champs sont obligatoires.');
      return;
    }
    if (newPassword.length < 12) {
      setErrorMessage('Le nouveau mot de passe doit contenir au moins 12 caracteres.');
      return;
    }
    if (!InputSecurity.isStrongPassword(newPassword)) {
      setErrorMessage('Le mot de passe doit contenir majuscules, minuscules, chiffres et symbole.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('La confirmation du nouveau mot de passe ne correspond pas.');
      return;
    }

    setLoading(true);
    const result = await changePassword(currentPassword, newPassword, confirmPassword);
    setLoading(false);

    if (result.type === 'AuthExpired') {
      onAuthExpired();
      return;
    }
    if (result.type === 'RateLimited') {
      setErrorMessage('Trop de requetes (429). Merci de patienter puis reessayer.');
      return;
    }
    if (result.type === 'Forbidden') {
      setErrorMessage("Vous n'avez pas l'autorisation de changer le mot de passe (403).");
      return;
    }
    if (result.type === 'Error') {
      setErrorMessage(result.message);
      return;
    }

    setSuccessMessage(result.message);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
  }

  async function openPrivacyNotice() {
    setErrorMessage(null);
    const url = `${getApiBaseUrl().replace(/\/$/, '')}/privacy`;
    try {
      await Linking.openURL(url);
    } catch {
      setErrorMessage("Impossible d'ouvrir la notice de confidentialite.");
    }
  }

  async function handleAcknowledgePrivacy() {
    setActionLoading('privacy');
    setErrorMessage(null);
    setSuccessMessage(null);
    const result = await acknowledgePrivacy(PRIVACY_NOTICE_VERSION);
    setActionLoading(null);
    if (result.type === 'AuthExpired') {
      onAuthExpired();
      return;
    }
    if (result.type === 'Error') {
      setErrorMessage(result.message);
      return;
    }
    setSuccessMessage('Notice de confidentialite accusee avec succes.');
  }

  async function handleDeletionRequest() {
    setActionLoading('delete');
    setErrorMessage(null);
    setSuccessMessage(null);
    const result = await requestDeletion('');
    setActionLoading(null);
    if (result.type === 'AuthExpired') {
      onAuthExpired();
      return;
    }
    if (result.type === 'Error') {
      setErrorMessage(result.message);
      return;
    }
    setSuccessMessage('Votre demande de suppression a ete enregistree.');
  }

  async function handleExportMyData() {
    setActionLoading('export');
    setErrorMessage(null);
    setSuccessMessage(null);
    const result = await exportMyData();
    setActionLoading(null);
    if (result.type === 'AuthExpired') {
      onAuthExpired();
      return;
    }
    if (result.type === 'Error') {
      setErrorMessage(result.message);
      return;
    }

    const payload = JSON.stringify(result.data, null, 2);
    const filename = `my-data-${Date.now()}.json`;

    try {
      if (Platform.OS === 'web') {
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);
      } else {
        const fileUri = `${FileSystem.cacheDirectory || ''}${filename}`;
        await FileSystem.writeAsStringAsync(fileUri, payload, {
          encoding: FileSystem.EncodingType.UTF8,
        });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, { mimeType: 'application/json' });
        }
      }
      setSuccessMessage('Export de vos donnees cree avec succes.');
    } catch {
      setErrorMessage("Impossible d'exporter vos donnees localement.");
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <Text style={styles.heading}>Parametres</Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Confidentialite et droits</Text>
        <Text style={styles.helperText}>
          Vous pouvez consulter la notice de confidentialite, enregistrer votre lecture,
          exporter vos donnees de compte et envoyer une demande de suppression.
        </Text>

        <TouchableOpacity style={styles.secondaryButton} onPress={openPrivacyNotice}>
          <Text style={styles.secondaryButtonText}>Voir la notice de confidentialite</Text>
        </TouchableOpacity>
{/* 
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={handleAcknowledgePrivacy}
          disabled={actionLoading === 'privacy'}
        >
          {actionLoading === 'privacy' ? (
            <ActivityIndicator color={Colors.greenPrimary} />
          ) : (
            <Text style={styles.secondaryButtonText}>Accuser reception de la notice</Text>
          )}
        </TouchableOpacity> */}

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={handleExportMyData}
          disabled={actionLoading === 'export'}
        >
          {actionLoading === 'export' ? (
            <ActivityIndicator color={Colors.greenPrimary} />
          ) : (
            <Text style={styles.secondaryButtonText}>Exporter mes donnees</Text>
          )}
        </TouchableOpacity>

        {/* <TouchableOpacity
          style={styles.secondaryButton}
          onPress={handleDeletionRequest}
          disabled={actionLoading === 'delete'}
        >
          {actionLoading === 'delete' ? (
            <ActivityIndicator color={Colors.greenPrimary} />
          ) : (
            <Text style={styles.secondaryButtonText}>Demander la suppression</Text>
          )}
        </TouchableOpacity> */}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Changer le mot de passe</Text>
        <Text style={styles.helperText}>
          Minimum 12 caracteres avec majuscule, minuscule, chiffre et symbole.
        </Text>

        <View style={styles.field}>
          <Text style={styles.label}>Mot de passe actuel</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={[styles.input, styles.passwordInput]}
              value={currentPassword}
              onChangeText={(t) => {
                setCurrentPassword(InputSecurity.sanitizePasswordInput(t));
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={!showCurrent}
              editable={!loading}
              placeholder="Saisir le mot de passe actuel"
              placeholderTextColor={Colors.outline}
            />
            <TouchableOpacity
              style={styles.toggleButton}
              onPress={() => setShowCurrent((v) => !v)}
              disabled={loading}
            >
              <Text style={styles.toggleText}>{showCurrent ? 'Masquer' : 'Afficher'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Nouveau mot de passe</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={[styles.input, styles.passwordInput]}
              value={newPassword}
              onChangeText={(t) => {
                setNewPassword(InputSecurity.sanitizePasswordInput(t));
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={!showNew}
              editable={!loading}
              placeholder="Au moins 12 caracteres"
              placeholderTextColor={Colors.outline}
            />
            <TouchableOpacity
              style={styles.toggleButton}
              onPress={() => setShowNew((v) => !v)}
              disabled={loading}
            >
              <Text style={styles.toggleText}>{showNew ? 'Masquer' : 'Afficher'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Confirmer le nouveau mot de passe</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={[styles.input, styles.passwordInput]}
              value={confirmPassword}
              onChangeText={(t) => {
                setConfirmPassword(InputSecurity.sanitizePasswordInput(t));
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={!showConfirm}
              editable={!loading}
              placeholder="Resaisir le nouveau mot de passe"
              placeholderTextColor={Colors.outline}
            />
            <TouchableOpacity
              style={styles.toggleButton}
              onPress={() => setShowConfirm((v) => !v)}
              disabled={loading}
            >
              <Text style={styles.toggleText}>{showConfirm ? 'Masquer' : 'Afficher'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
        {successMessage ? <Text style={styles.successText}>{successMessage}</Text> : null}

        <TouchableOpacity
          style={[styles.submitButton, !canSubmit && styles.submitButtonDisabled]}
          onPress={handleChangePassword}
          disabled={!canSubmit}
        >
          {loading ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <Text style={styles.submitButtonText}>Mettre a jour</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.lightBackground,
    padding: 20,
  },
  contentContainer: {
    paddingBottom: 24,
  },
  heading: {
    fontSize: 26,
    fontWeight: 'bold',
    color: Colors.onSurface,
    marginBottom: 16,
  },
  card: {
    backgroundColor: Colors.greenContainer,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.onSurface,
    marginBottom: 8,
  },
  helperText: {
    color: Colors.onSurface,
    fontSize: 13,
    marginBottom: 12,
  },
  field: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    color: Colors.outline,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    fontSize: 14,
    color: Colors.onSurface,
    backgroundColor: Colors.white,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  passwordInput: {
    flex: 1,
    paddingRight: 70,
  },
  toggleButton: {
    position: 'absolute',
    right: 10,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  toggleText: {
    color: Colors.greenPrimary,
    fontWeight: '600',
    fontSize: 12,
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: Colors.greenPrimary,
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 12,
    marginBottom: 10,
    alignItems: 'center',
    backgroundColor: Colors.white,
  },
  secondaryButtonText: {
    color: Colors.greenPrimary,
    fontWeight: '700',
    fontSize: 13,
  },
  submitButton: {
    backgroundColor: Colors.greenPrimary,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  submitButtonDisabled: {
    opacity: 0.55,
  },
  submitButtonText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
  errorText: {
    color: Colors.error,
    fontSize: 13,
    marginBottom: 8,
  },
  successText: {
    color: Colors.greenPrimary,
    fontSize: 13,
    marginBottom: 8,
    fontWeight: '600',
  },
});
