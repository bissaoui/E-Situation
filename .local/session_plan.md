# Objective
Convert the E-Situation Android/Kotlin/Compose app to a cross-platform React Native (Expo) app that runs on iOS, Android, and the web (for Replit preview). All existing screens, navigation, API logic, and theming must be faithfully ported.

# Tasks

### T001: Bootstrap Expo project (package.json, config, babel, tsconfig)
- **Blocked By**: []
- **Details**:
  - Create package.json with expo, react-native, react-navigation (drawer), expo-secure-store, expo-file-system, expo-sharing, expo-font, axios
  - Create app.json (Expo config: name=E-Situation, slug=e-situation, bundle IDs)
  - Create babel.config.js, tsconfig.json
  - Create metro.config.js allowing web
  - Files: package.json, app.json, babel.config.js, tsconfig.json, metro.config.js
  - Acceptance: package.json valid, config files present

### T002: Implement theme and constants
- **Blocked By**: [T001]
- **Details**:
  - Port Color.kt → src/theme/colors.ts (GreenPrimary, GoldSecondary, etc.)
  - Create src/theme/index.ts with shared typography/spacing constants
  - Create src/constants/api.ts with API_BASE_URL
  - Files: src/theme/colors.ts, src/theme/index.ts, src/constants/api.ts
  - Acceptance: colors match original hex values

### T003: Implement network/auth layer
- **Blocked By**: [T001]
- **Details**:
  - Port ApiClient.kt → src/network/apiClient.ts (axios instance, token interceptor, token-clearing on 401)
  - Port AuthApi.kt → src/network/authApi.ts (login/logout, AuthResult)
  - Port SituationApi.kt → src/network/situationApi.ts (fetchSituations, parseSituations, SituationItem)
  - Port BeFileApi.kt → src/network/beFileApi.ts (fetchBeFile, Content-Disposition parsing)
  - Port InputSecurity.kt → src/utils/inputSecurity.ts (sanitize fns)
  - Token storage: expo-secure-store instead of EncryptedSharedPreferences
  - Files: src/network/apiClient.ts, src/network/authApi.ts, src/network/situationApi.ts, src/network/beFileApi.ts, src/utils/inputSecurity.ts
  - Acceptance: all API shapes match original, token storage secure

### T004: Implement screens
- **Blocked By**: [T002, T003]
- **Details**:
  - SplashScreen: animated logo pulse, green/gold gradient background
  - LoginScreen: username + password fields with show/hide, login button, error display
  - HomeScreen: welcome card, username display
  - SituationsScreen: full port — loading/error/success states, filter bottom sheet (beneficiaire dropdown, date picker, status chips), paginated list (25/page), SituationCard with details bottom sheet, BE file download/open
  - SettingsScreen: API base URL display card
  - Files: src/screens/SplashScreen.tsx, LoginScreen.tsx, HomeScreen.tsx, SituationsScreen.tsx, SettingsScreen.tsx
  - Acceptance: all screens render with correct layout and interactions

### T005: Implement navigation (drawer) and App entry point
- **Blocked By**: [T004]
- **Details**:
  - React Navigation drawer with Home, Situations, Settings, Logout items
  - Drawer header: gradient background, logo image, username
  - Auth flow: splash → login → main app (with session persistence)
  - Session expiry handling redirects to login
  - Files: src/navigation/AppNavigator.tsx, App.tsx
  - Acceptance: all navigation transitions work, drawer opens/closes, logout clears session

### T006: Configure workflow and deployment
- **Blocked By**: [T005]
- **Details**:
  - Install packages, run `npx expo start --web` on port 5000
  - Update workflow to start Expo web on port 5000
  - Update deployment config
  - Update replit.md
  - Acceptance: app visible in Replit webview on port 5000
