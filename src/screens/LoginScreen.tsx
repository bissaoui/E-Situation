import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Linking,
} from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Colors } from '../theme/colors';
import { InputSecurity } from '../utils/inputSecurity';
import { getApiBaseUrl } from '../network/apiClient';

interface Props {
  isAuthenticating: boolean;
  authError: string | null;
  mfaSetup: { secret: string; otpauthUri: string; qrSvg: string | null } | null;
  onLoginAttempt: (username: string, password: string, otpCode: string) => void;
  onCompleteMfaSetup: (otpCode: string) => void;
}

export default function LoginScreen({
  isAuthenticating,
  authError,
  mfaSetup,
  onLoginAttempt,
  onCompleteMfaSetup,
}: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [localMessage, setLocalMessage] = useState<string | null>(null);

  const canSubmit = mfaSetup
    ? otpCode.trim().length === 6 && !isAuthenticating
    : username.trim().length > 0 && password.length > 0 && !isAuthenticating;

  function handlePrimaryAction() {
    if (mfaSetup) {
      if (otpCode.trim().length !== 6) {
        setLocalMessage('Le code MFA doit contenir 6 chiffres.');
        return;
      }
      setLocalMessage(null);
      onCompleteMfaSetup(otpCode.trim());
      return;
    }

    if (!username.trim() || !password) {
      setLocalMessage("Le nom d'utilisateur et le mot de passe sont obligatoires");
      return;
    }
    setLocalMessage(null);
    onLoginAttempt(username, password, otpCode.trim());
  }

  function openPrivacyNotice() {
    const url = `${getApiBaseUrl().replace(/\/$/, '')}/privacy`;
    Linking.openURL(url).catch(() => {
      setLocalMessage("Impossible d'ouvrir la notice de confidentialite.");
    });
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logoContainer}>
          <Image source={require('../../assets/logo_a.png')} style={styles.logoImage} resizeMode="contain" />
        </View>

        <Text style={styles.heading}>{mfaSetup ? 'Configurer la MFA' : 'Connexion'}</Text>

        {!mfaSetup ? (
          <>
            <View style={styles.field}>
              <Text style={styles.label}>Nom d'utilisateur</Text>
              <TextInput
                style={styles.input}
                value={username}
                onChangeText={(t) => {
                  setUsername(InputSecurity.sanitizeUsernameInput(t));
                  setLocalMessage(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isAuthenticating}
                placeholder="Saisir le nom d'utilisateur"
                placeholderTextColor={Colors.outline}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Mot de passe</Text>
              <View style={styles.passwordRow}>
                <TextInput
                  style={[styles.input, styles.passwordInput]}
                  value={password}
                  onChangeText={(t) => {
                    setPassword(InputSecurity.sanitizePasswordInput(t));
                    setLocalMessage(null);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  secureTextEntry={!passwordVisible}
                  editable={!isAuthenticating}
                  placeholder="Saisir le mot de passe"
                  placeholderTextColor={Colors.outline}
                />
                <TouchableOpacity
                  onPress={() => setPasswordVisible((v) => !v)}
                  style={styles.eyeButton}
                >
                  <Text style={styles.eyeText}>{passwordVisible ? 'Masquer' : 'Afficher'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Code MFA (si requis)</Text>
              <TextInput
                style={styles.input}
                value={otpCode}
                onChangeText={(t) => {
                  setOtpCode(t.replace(/[^0-9]/g, '').slice(0, 6));
                  setLocalMessage(null);
                }}
                keyboardType="number-pad"
                editable={!isAuthenticating}
                placeholder="Code a 6 chiffres"
                placeholderTextColor={Colors.outline}
              />
            </View>
          </>
        ) : (
          <View style={styles.setupCard}>
            <Text style={styles.setupTitle}>Activation MFA requise</Text>
            <Text style={styles.setupText}>
              Scannez ce QR code avec votre application d'authentification, puis saisissez le code genere.
            </Text>
            {mfaSetup.qrSvg ? (
              <View style={styles.qrContainer}>
                <SvgXml xml={mfaSetup.qrSvg} width={220} height={220} />
              </View>
            ) : null}
            <Text style={styles.qrHint}>
              Si le scan ne fonctionne pas, vous pouvez ajouter la cle secrete manuellement.
            </Text>
            <Text style={styles.secretLabel}>Cle secrete</Text>
            <Text selectable style={styles.secretValue}>{mfaSetup.secret}</Text>
            <Text style={styles.secretLabel}>URI MFA</Text>
            <Text selectable style={styles.secretUri}>{mfaSetup.otpauthUri}</Text>

            <View style={styles.field}>
              <Text style={styles.label}>Code MFA</Text>
              <TextInput
                style={styles.input}
                value={otpCode}
                onChangeText={(t) => {
                  setOtpCode(t.replace(/[^0-9]/g, '').slice(0, 6));
                  setLocalMessage(null);
                }}
                keyboardType="number-pad"
                editable={!isAuthenticating}
                placeholder="Code a 6 chiffres"
                placeholderTextColor={Colors.outline}
              />
            </View>
          </View>
        )}

        <TouchableOpacity onPress={openPrivacyNotice}>
          <Text style={styles.privacyText}>
            Vos donnees sont traitees pour l'authentification, la securite et la gestion des situations. Voir la notice de confidentialite.
          </Text>
        </TouchableOpacity>

        {localMessage ? <Text style={styles.errorText}>{localMessage}</Text> : null}
        {authError ? <Text style={styles.errorText}>{authError}</Text> : null}

        <TouchableOpacity
          style={[styles.button, !canSubmit && styles.buttonDisabled]}
          onPress={handlePrimaryAction}
          disabled={!canSubmit}
        >
          {isAuthenticating ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <Text style={styles.buttonText}>{mfaSetup ? 'Activer la MFA' : 'Se connecter'}</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.lightBackground },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  logoContainer: { alignItems: 'center', marginBottom: 24 },
  logoImage: {
    width: Platform.OS === 'web' ? 320 : 260,
    height: Platform.OS === 'web' ? 130 : 105,
  },
  heading: {
    fontSize: 26,
    fontWeight: 'bold',
    color: Colors.onSurface,
    marginBottom: 20,
  },
  field: { marginBottom: 14 },
  label: { fontSize: 13, color: Colors.outline, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    fontSize: 15,
    color: Colors.onSurface,
    backgroundColor: Colors.white,
  },
  passwordRow: { flexDirection: 'row', alignItems: 'center' },
  passwordInput: { flex: 1 },
  eyeButton: {
    position: 'absolute',
    right: 12,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  eyeText: { fontSize: 12, color: Colors.greenPrimary, fontWeight: '600' },
  setupCard: {
    backgroundColor: Colors.greenContainer,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  setupTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.onSurface,
    marginBottom: 8,
  },
  setupText: {
    color: Colors.onSurface,
    fontSize: 14,
    marginBottom: 12,
  },
  qrContainer: {
    alignSelf: 'center',
    backgroundColor: Colors.white,
    padding: 12,
    borderRadius: 16,
    marginBottom: 12,
  },
  qrHint: {
    color: Colors.onSurface,
    fontSize: 13,
    marginBottom: 12,
    textAlign: 'center',
  },
  secretLabel: {
    fontSize: 12,
    color: Colors.outline,
    marginBottom: 4,
    fontWeight: '600',
  },
  secretValue: {
    color: Colors.onSurface,
    fontSize: 16,
    marginBottom: 10,
    fontWeight: '700',
  },
  secretUri: {
    color: Colors.onSurface,
    fontSize: 12,
    marginBottom: 14,
  },
  privacyText: {
    color: Colors.greenPrimary,
    fontSize: 13,
    marginBottom: 12,
  },
  errorText: {
    color: Colors.error,
    fontSize: 13,
    marginBottom: 8,
  },
  button: {
    backgroundColor: Colors.greenPrimary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: Colors.white, fontSize: 16, fontWeight: '600' },
});
