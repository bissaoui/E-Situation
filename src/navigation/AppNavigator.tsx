import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { createDrawerNavigator, DrawerContentScrollView, DrawerContentComponentProps } from '@react-navigation/drawer';
import { NavigationContainer } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Colors } from '../theme/colors';
import {
  hasValidSession,
  getStoredUsername,
  clearSession,
} from '../network/apiClient';
import { login, logout } from '../network/authApi';
import SplashScreen from '../screens/SplashScreen';
import LoginScreen from '../screens/LoginScreen';
import HomeScreen from '../screens/HomeScreen';
import SituationsScreen from '../screens/SituationsScreen';
import SettingsScreen from '../screens/SettingsScreen';

type DrawerParamList = {
  Home: undefined;
  Situations: undefined;
  Settings: undefined;
};

const Drawer = createDrawerNavigator<DrawerParamList>();

function CustomDrawerContent(
  props: DrawerContentComponentProps & {
    username: string;
    onLogout: () => void;
  }
) {
  const { state, navigation, username, onLogout } = props;
  const currentRouteName = state.routeNames[state.index];

  return (
    <DrawerContentScrollView {...props} contentContainerStyle={styles.drawerScroll}>
      <View style={styles.drawerHeader}>
        <View style={styles.drawerAvatar}>
          <Text style={styles.drawerAvatarText}>e</Text>
        </View>
        <Text style={styles.drawerUsername}>{username}</Text>
      </View>

      {(['Home', 'Situations', 'Settings'] as const).map((name) => {
        const active = currentRouteName === name;
        return (
          <TouchableOpacity
            key={name}
            style={[styles.drawerItem, active && styles.drawerItemActive]}
            onPress={() => navigation.navigate(name)}
          >
            <Text style={[styles.drawerItemText, active && styles.drawerItemTextActive]}>{name}</Text>
          </TouchableOpacity>
        );
      })}

      <TouchableOpacity style={styles.drawerItem} onPress={onLogout}>
        <Text style={[styles.drawerItemText, { color: Colors.error }]}>Logout</Text>
      </TouchableOpacity>
    </DrawerContentScrollView>
  );
}

export default function AppNavigator() {
  const [showSplash, setShowSplash] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  useEffect(() => {
    const init = async () => {
      await new Promise((r) => setTimeout(r, 1500));
      const valid = await hasValidSession();
      if (valid) {
        const u = await getStoredUsername();
        setUsername(u);
        setIsLoggedIn(true);
      }
      setShowSplash(false);
    };
    init();
  }, []);

  const handleLogin = useCallback(async (u: string, p: string) => {
    setIsAuthenticating(true);
    setAuthError(null);
    const result = await login(u, p);
    setIsAuthenticating(false);
    if (result.type === 'Success') {
      setUsername(u);
      setIsLoggedIn(true);
    } else if (result.type === 'InvalidCredentials') {
      setAuthError('Invalid username or password');
    } else if (result.type === 'RateLimited') {
      setAuthError('Too many requests. Please wait and retry.');
    } else {
      setAuthError(result.message);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    await logout();
    setIsLoggedIn(false);
    setUsername('');
    setAuthError(null);
  }, []);

  const handleAuthExpired = useCallback(async () => {
    await clearSession();
    setIsLoggedIn(false);
    setUsername('');
    setAuthError('Session expired. Please log in again.');
  }, []);

  if (showSplash) return <SplashScreen />;

  if (!isLoggedIn) {
    return (
      <LoginScreen
        isAuthenticating={isAuthenticating}
        authError={authError}
        onLoginAttempt={handleLogin}
      />
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <NavigationContainer>
        <Drawer.Navigator
          drawerContent={(props) => (
            <CustomDrawerContent {...props} username={username} onLogout={handleLogout} />
          )}
          screenOptions={{
            headerStyle: { backgroundColor: Colors.greenPrimary },
            headerTintColor: Colors.white,
            headerTitleStyle: { fontWeight: 'bold' },
            drawerStyle: { backgroundColor: Colors.lightBackground },
          }}
        >
          <Drawer.Screen name="Home">
            {() => <HomeScreen username={username} />}
          </Drawer.Screen>
          <Drawer.Screen name="Situations">
            {() => <SituationsScreen onAuthExpired={handleAuthExpired} />}
          </Drawer.Screen>
          <Drawer.Screen name="Settings">
            {() => <SettingsScreen />}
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
  },
  drawerAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  drawerAvatarText: { fontSize: 28, fontWeight: 'bold', color: Colors.greenPrimary },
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
