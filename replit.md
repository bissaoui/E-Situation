# E-Situation

## Overview
E-Situation is a **cross-platform mobile app** built with **React Native + Expo** (TypeScript). It connects to a backend REST API to display and manage financial/operational "situations" records. The app runs on iOS, Android, and the web (previewed here in Replit via Expo's Metro web bundler).

Originally a native Android/Kotlin/Compose app, it has been fully ported to React Native + Expo for cross-platform support.

## Architecture

- **Platform:** React Native + Expo (TypeScript)
- **Web bundler:** Metro (Expo SDK 52)
- **Navigation:** React Navigation (Drawer navigator)
- **HTTP client:** axios with JWT Bearer token interceptor
- **Token storage:** expo-secure-store (iOS/Android) / localStorage (Web)
- **Backend API base URL:** `http://172.16.2.40:8080/` (in `src/constants/api.ts`)

## Project Structure

```
App.tsx                    — Root component
index.js                   — Expo entry point (registerRootComponent)
app.json                   — Expo config (bundleIdentifier, slug, web bundler)
metro.config.js            — Metro bundler config (CSS enabled)
src/
├── constants/
│   └── api.ts             — API_BASE_URL constant
├── theme/
│   └── colors.ts          — Color palette (green/gold brand colors)
├── utils/
│   └── inputSecurity.ts   — Input sanitization helpers
├── network/
│   ├── apiClient.ts       — axios instance, token interceptor, secure storage
│   ├── authApi.ts         — login/logout, AuthResult type
│   ├── situationApi.ts    — fetchSituations, parseSituations, SituationItem
│   └── beFileApi.ts       — BE file download/share
├── screens/
│   ├── SplashScreen.tsx   — Animated logo splash (1.5s)
│   ├── LoginScreen.tsx    — Auth screen with show/hide password
│   ├── HomeScreen.tsx     — Welcome dashboard
│   ├── SituationsScreen.tsx — List/filter/paginate situations + BE file download
│   └── SettingsScreen.tsx — Shows API base URL
└── navigation/
    └── AppNavigator.tsx   — Drawer nav, auth flow, session management
```

## Running the App

```bash
# Web preview (Replit)
EXPO_NO_TELEMETRY=1 npx expo start --web --port 5000 --host lan

# Android (requires Android SDK)
npx expo run:android

# iOS (requires macOS + Xcode)
npx expo run:ios

# Expo Go (scan QR code with Expo Go app)
npx expo start
```

## Key Features
- Splash screen with animated logo pulse
- Login with JWT token storage (encrypted on native, localStorage on web)
- Session persistence across app restarts
- Situations list with filtering (beneficiaire, date, status) and pagination (25/page)
- BE document download/share on iOS/Android; opens in new tab on web
- Drawer navigation with Home, Situations, Settings, Logout
- Automatic session expiry handling redirects to login

## API Endpoints Used
- `POST api/auth/login` — Login (returns accessToken, expiresInSeconds)
- `GET api/situations` — List all situations
- `GET api/be-files/situation/{id}?download=true` — Download BE file by situation ID
- `GET api/be-files/{beRef}?download=true` — Download BE file by reference
