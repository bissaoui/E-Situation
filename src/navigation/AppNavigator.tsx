import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { createDrawerNavigator, DrawerContentScrollView, DrawerContentComponentProps } from '@react-navigation/drawer';
import { NavigationContainer } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Colors } from '../theme/colors';
import {
  hasValidSession,
  getStoredUsername,
  getStoredRole,
  clearSession,
} from '../network/apiClient';
import { completeMfaSetup, getMfaSetup, login, logout } from '../network/authApi';
import SplashScreen from '../screens/SplashScreen';
import LoginScreen from '../screens/LoginScreen';
import HomeScreen from '../screens/HomeScreen';
import SituationsScreen from '../screens/SituationsScreen';
import SettingsScreen from '../screens/SettingsScreen';
import VoiceAssistantScreen from '../screens/VoiceAssistantScreen';
import AdminUsersScreen from '../screens/AdminUsersScreen';

type DrawerParamList = {
  Home: undefined;
  Situations: undefined;
  AdminUsers: undefined;
  VoiceAssistant: undefined;
  Settings: undefined;
};

const Drawer = createDrawerNavigator<DrawerParamList>();

function CustomDrawerContent(
  props: DrawerContentComponentProps & {
    username: string;
    currentUserRole: string;
    onLogout: () => void;
  }
) {
  const { state, navigation, username, currentUserRole, onLogout } = props;
  const currentRouteName = state.routeNames[state.index];
  const canManageUsers = (currentUserRole || '').trim().toUpperCase().replace(/^ROLE_/, '') === 'ADMIN';
  const drawerItems: Array<{ name: keyof DrawerParamList; label: string }> = [
    { name: 'Home', label: 'Accueil' },
    { name: 'Situations', label: 'Situations' },
    ...(canManageUsers ? [{ name: 'AdminUsers' as const, label: 'Utilisateurs' }] : []),
    { name: 'Settings', label: 'Parametres' },
  ];

  return (
    <DrawerContentScrollView {...props} contentContainerStyle={styles.drawerScroll}>
      <View style={styles.drawerHeader}>
        <Image source={require('../../assets/logo_a.png')} style={styles.drawerLogo} resizeMode="contain" />
        <Text style={styles.drawerUsername}>{username}</Text>
      </View>

      {drawerItems.map(({ name, label }) => {
        const active = currentRouteName === name;
        return (
          <TouchableOpacity
            key={name}
            style={[styles.drawerItem, active && styles.drawerItemActive]}
            onPress={() => navigation.navigate(name)}
          >
            <Text style={[styles.drawerItemText, active && styles.drawerItemTextActive]}>{label}</Text>
          </TouchableOpacity>
        );
      })}

      <TouchableOpacity style={styles.drawerItem} onPress={onLogout}>
        <Text style={[styles.drawerItemText, { color: Colors.error }]}>Deconnexion</Text>
      </TouchableOpacity>
    </DrawerContentScrollView>
  );
}

export default function AppNavigator() {
  const [showSplash, setShowSplash] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('');
  const [role, setRole] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; otpauthUri: string; qrSvg: string | null } | null>(null);

  const inferRoleFromUsername = useCallback((input: string): string => {
    const u = (input || '').trim().toUpperCase();
    if (u === 'ADMIN') return 'ROLE_ADMIN';
    if (u === 'DG') return 'ROLE_DG';
    if (u === 'DAF') return 'ROLE_DAF';
    if (u === 'DDZA') return 'ROLE_DDZA';
    if (u === 'DDZO') return 'ROLE_DDZO';
    return '';
  }, []);

  useEffect(() => {
    const init = async () => {
      await new Promise((r) => setTimeout(r, 1500));
      const valid = await hasValidSession();
      if (valid) {
        const u = await getStoredUsername();
        const r = await getStoredRole();
        setUsername(u);
        setRole(r || inferRoleFromUsername(u));
        setIsLoggedIn(true);
      }
      setShowSplash(false);
    };
    init();
  }, [inferRoleFromUsername]);

  const handleLogin = useCallback(async (u: string, p: string, otpCode: string) => {
    setIsAuthenticating(true);
    setAuthError(null);

    const result = await login(u, p, otpCode);
    if (result.type === 'Success') {
      setIsAuthenticating(false);
      setMfaSetup(null);
      setUsername(result.username);
      setRole(result.role || inferRoleFromUsername(result.username));
      setIsLoggedIn(true);
      return;
    }

    if (result.type === 'MfaRequired') {
      setIsAuthenticating(false);
      setAuthError(result.message);
      return;
    }

    if (result.type === 'MfaSetupRequired') {
      const setupResult = await getMfaSetup();
      setIsAuthenticating(false);
      if (setupResult.type === 'Success') {
        setMfaSetup({
          secret: setupResult.secret,
          otpauthUri: setupResult.otpauthUri,
          qrSvg: setupResult.qrSvg,
        });
        setAuthError(result.message);
      } else if (setupResult.type === 'AuthExpired') {
        await clearSession();
        setAuthError('Session MFA expiree. Merci de vous reconnecter.');
      } else {
        setAuthError(setupResult.message);
      }
      return;
    }

    setIsAuthenticating(false);
    if (result.type === 'InvalidCredentials') {
      setAuthError("Nom d'utilisateur ou mot de passe invalide");
    } else if (result.type === 'RateLimited') {
      setAuthError('Trop de requetes. Merci de patienter puis reessayer.');
    } else {
      setAuthError(result.message);
    }
  }, [inferRoleFromUsername]);

  const handleCompleteMfaSetup = useCallback(async (otpCode: string) => {
    setIsAuthenticating(true);
    setAuthError(null);
    const result = await completeMfaSetup(otpCode);
    setIsAuthenticating(false);

    if (result.type === 'Success') {
      setMfaSetup(null);
      setUsername(result.username);
      setRole(result.role || inferRoleFromUsername(result.username));
      setIsLoggedIn(true);
      return;
    }

    if (result.type === 'InvalidCredentials') {
      setAuthError('Session MFA invalide. Merci de vous reconnecter.');
      setMfaSetup(null);
      await clearSession();
      return;
    }

    if (result.type === 'RateLimited') {
      setAuthError('Trop de requetes. Merci de patienter puis reessayer.');
      return;
    }

    setAuthError(result.message);
  }, [inferRoleFromUsername]);

  const handleLogout = useCallback(async () => {
    await logout();
    setIsLoggedIn(false);
    setUsername('');
    setRole('');
    setAuthError(null);
    setMfaSetup(null);
  }, []);

  const handleAuthExpired = useCallback(async () => {
    await clearSession();
    setIsLoggedIn(false);
    setUsername('');
    setRole('');
    setMfaSetup(null);
    setAuthError('Session expiree. Merci de vous reconnecter.');
  }, []);

  if (showSplash) return <SplashScreen />;

  if (!isLoggedIn) {
    return (
      <LoginScreen
        isAuthenticating={isAuthenticating}
        authError={authError}
        mfaSetup={mfaSetup}
        onLoginAttempt={handleLogin}
        onCompleteMfaSetup={handleCompleteMfaSetup}
      />
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <NavigationContainer>
        <Drawer.Navigator
          drawerContent={(props) => (
            <CustomDrawerContent
              {...props}
              username={username}
              currentUserRole={role}
              onLogout={handleLogout}
            />
          )}
          screenOptions={{
            headerStyle: { backgroundColor: Colors.greenPrimary },
            headerTintColor: Colors.white,
            headerTitleStyle: { fontWeight: 'bold' },
            drawerStyle: { backgroundColor: Colors.lightBackground },
          }}
        >
          <Drawer.Screen name="Home" options={{ title: 'Accueil' }}>
            {() => <HomeScreen username={username} onAuthExpired={handleAuthExpired} />}
          </Drawer.Screen>
          <Drawer.Screen name="Situations" options={{ title: 'Situations' }}>
            {() => <SituationsScreen onAuthExpired={handleAuthExpired} currentUserRole={role} />}
          </Drawer.Screen>
          {role.trim().toUpperCase().replace(/^ROLE_/, '') === 'ADMIN' && (
            <Drawer.Screen name="AdminUsers" options={{ title: 'Utilisateurs' }}>
              {() => <AdminUsersScreen onAuthExpired={handleAuthExpired} currentUserRole={role} />}
            </Drawer.Screen>
          )}
          <Drawer.Screen name="VoiceAssistant" options={{ title: 'Assistant vocal' }}>
            {() => <VoiceAssistantScreen />}
          </Drawer.Screen>
          <Drawer.Screen name="Settings" options={{ title: 'Parametres' }}>
            {() => <SettingsScreen onAuthExpired={handleAuthExpired} />}
          </Drawer.Screen>
        </Drawer.Navigator>
      </NavigationContainer>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  drawerScroll: { flex: 1 },
  drawerHeader: {
    backgroundColor: Colors.greenPrimary,
    padding: 20,
    paddingTop: 40,
    marginBottom: 8,
    alignItems: 'center',
  },
  drawerLogo: {
    width: 260,
    height: 105,
    marginBottom: 10,
  },
  drawerUsername: { fontSize: 16, color: Colors.white, fontWeight: '600' },
  drawerItem: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 8,
    marginHorizontal: 8,
    marginVertical: 2,
  },
  drawerItemActive: { backgroundColor: Colors.greenContainer },
  drawerItemText: { fontSize: 15, color: Colors.onSurface },
  drawerItemTextActive: { color: Colors.greenPrimary, fontWeight: '600' },
});
