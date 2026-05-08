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
} from 'react-native';
import { Colors } from '../theme/colors';
import { InputSecurity } from '../utils/inputSecurity';

interface Props {
  isAuthenticating: boolean;
  authError: string | null;
  onLoginAttempt: (username: string, password: string) => void;
}

export default function LoginScreen({ isAuthenticating, authError, onLoginAttempt }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [localMessage, setLocalMessage] = useState<string | null>(null);

  const canSubmit = username.trim().length > 0 && password.length > 0 && !isAuthenticating;

  function handleLogin() {
    if (!username.trim() || !password) {
      setLocalMessage("Le nom d'utilisateur et le mot de passe sont obligatoires");
      return;
    }
    setLocalMessage(null);
    onLoginAttempt(username, password);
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

        <Text style={styles.heading}>Connexion</Text>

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

        {localMessage ? <Text style={styles.errorText}>{localMessage}</Text> : null}
        {authError ? <Text style={styles.errorText}>{authError}</Text> : null}

        <TouchableOpacity
          style={[styles.button, !canSubmit && styles.buttonDisabled]}
          onPress={handleLogin}
          disabled={!canSubmit}
        >
          {isAuthenticating ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <Text style={styles.buttonText}>Se connecter</Text>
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
    width: 420,
    height: 170,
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

