# E-Situation

## Overview
E-Situation is a native **Android mobile application** built with **Kotlin** and **Jetpack Compose**. It connects to a backend REST API to display and manage "situations" (financial/operational records).

Since Android apps cannot run as web servers, a lightweight Node.js web server (`server.js`) is used in the Replit environment to serve a source code browser UI on port 5000.

## Architecture

- **Platform:** Android (Kotlin + Jetpack Compose)
- **Package:** `com.andzoa.app`
- **Min SDK:** API 26 (Android 8.0)
- **Target SDK:** API 36
- **Build system:** Gradle 9.1 + Android Gradle Plugin 9.0
- **Backend API base URL:** `http://172.16.2.35:8080/` (configured via `BuildConfig.API_BASE_URL`)
- **HTTP client:** Retrofit 2 + OkHttp 4

## Project Structure

```
app/src/main/java/com/andzoa/app/
├── MainActivity.kt           — Entry point, navigation drawer, auth flow
├── network/
│   ├── ApiClient.kt          — Retrofit/OkHttp setup, token storage (EncryptedSharedPreferences)
│   ├── AuthApi.kt            — Login/logout API calls
│   ├── SituationApi.kt       — Fetch situations list
│   └── BeFileApi.kt          — Download BE documents
├── ui/
│   ├── screens/
│   │   ├── SplashScreen.kt   — Startup splash
│   │   ├── LoginScreen.kt    — Auth screen
│   │   ├── HomeScreen.kt     — Home dashboard
│   │   ├── SituationsScreen.kt — List/filter/paginate situations
│   │   └── SettingsScreen.kt — App settings
│   └── theme/
│       ├── Theme.kt, Color.kt, Type.kt, DesignTokens.kt
└── security/
    └── InputSecurity.kt      — Input sanitization helpers
```

## Replit Setup

- **Workflow:** `node server.js` — serves a project info/source browser at port 5000
- **Java:** GraalVM 22.3 (JDK 19) installed
- **Node.js:** v20 installed

## Building the Android App

The Android app requires the Android SDK (not available in Replit's default environment). To build:

```bash
./gradlew assembleDebug   # Requires ANDROID_HOME or local.properties sdk.dir
```

## Dependencies

Key libraries:
- `androidx.compose.bom:2024.09.00` — Jetpack Compose BOM
- `retrofit2:2.11.0` — REST client
- `okhttp3:4.12.0` — HTTP client
- `androidx.security:security-crypto:1.1.0-alpha06` — Encrypted token storage
- `material-icons-extended` — Material icons
