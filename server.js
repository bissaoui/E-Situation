const http = require('http');
const path = require('path');
const fs = require('fs');

const PORT = 5000;
const HOST = '0.0.0.0';

const sourceFiles = [
  { label: 'MainActivity.kt', path: 'app/src/main/java/com/andzoa/app/MainActivity.kt' },
  { label: 'LoginScreen.kt', path: 'app/src/main/java/com/andzoa/app/ui/screens/LoginScreen.kt' },
  { label: 'HomeScreen.kt', path: 'app/src/main/java/com/andzoa/app/ui/screens/HomeScreen.kt' },
  { label: 'SituationsScreen.kt', path: 'app/src/main/java/com/andzoa/app/ui/screens/SituationsScreen.kt' },
  { label: 'SettingsScreen.kt', path: 'app/src/main/java/com/andzoa/app/ui/screens/SettingsScreen.kt' },
  { label: 'SplashScreen.kt', path: 'app/src/main/java/com/andzoa/app/ui/screens/SplashScreen.kt' },
  { label: 'ApiClient.kt', path: 'app/src/main/java/com/andzoa/app/network/ApiClient.kt' },
  { label: 'AuthApi.kt', path: 'app/src/main/java/com/andzoa/app/network/AuthApi.kt' },
  { label: 'SituationApi.kt', path: 'app/src/main/java/com/andzoa/app/network/SituationApi.kt' },
  { label: 'BeFileApi.kt', path: 'app/src/main/java/com/andzoa/app/network/BeFileApi.kt' },
  { label: 'InputSecurity.kt', path: 'app/src/main/java/com/andzoa/app/security/InputSecurity.kt' },
  { label: 'Theme.kt', path: 'app/src/main/java/com/andzoa/app/ui/theme/Theme.kt' },
  { label: 'Color.kt', path: 'app/src/main/java/com/andzoa/app/ui/theme/Color.kt' },
  { label: 'build.gradle (app)', path: 'app/build.gradle' },
];

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readFileSafe(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

function buildHtml() {
  const fileTabs = sourceFiles.map((f, i) => {
    const content = readFileSafe(f.path);
    const tabId = `tab${i}`;
    const code = content ? escapeHtml(content) : '<em>File not found</em>';
    return { label: f.label, tabId, code };
  });

  const tabButtons = fileTabs.map((f, i) =>
    `<button class="tab-btn${i === 0 ? ' active' : ''}" onclick="showTab('${f.tabId}', this)">${escapeHtml(f.label)}</button>`
  ).join('\n');

  const tabPanels = fileTabs.map((f, i) =>
    `<div id="${f.tabId}" class="tab-panel${i === 0 ? ' active' : ''}"><pre><code>${f.code}</code></pre></div>`
  ).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>E-Situation — Android App</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', system-ui, sans-serif;
      background: #0f1117;
      color: #e2e8f0;
      min-height: 100vh;
    }
    header {
      background: linear-gradient(135deg, #1a6b3c 0%, #b8860b 100%);
      padding: 28px 32px 20px;
    }
    header h1 { font-size: 2rem; font-weight: 700; letter-spacing: -0.5px; }
    header p { margin-top: 6px; opacity: 0.85; font-size: 0.95rem; }
    .badge {
      display: inline-block;
      background: rgba(255,255,255,0.2);
      border-radius: 6px;
      padding: 3px 10px;
      font-size: 0.75rem;
      margin-top: 10px;
      font-weight: 600;
      letter-spacing: 0.5px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      padding: 24px 32px;
    }
    .info-card {
      background: #1a1d27;
      border: 1px solid #2d3748;
      border-radius: 10px;
      padding: 16px 18px;
    }
    .info-card h3 { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 1px; color: #718096; margin-bottom: 8px; }
    .info-card p { font-size: 0.95rem; color: #e2e8f0; }
    .info-card code { font-size: 0.85rem; color: #68d391; font-family: monospace; }
    .notice {
      margin: 0 32px 20px;
      background: #1e3a5f;
      border: 1px solid #2b6cb0;
      border-radius: 10px;
      padding: 16px 20px;
      font-size: 0.9rem;
      line-height: 1.6;
      color: #bee3f8;
    }
    .notice strong { color: #90cdf4; }
    .code-section {
      padding: 0 32px 32px;
    }
    .code-section h2 { font-size: 1.1rem; margin-bottom: 14px; color: #a0aec0; }
    .tabs-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 0;
      background: #1a1d27;
      border: 1px solid #2d3748;
      border-bottom: none;
      border-radius: 10px 10px 0 0;
      padding: 10px 12px 0;
    }
    .tab-btn {
      background: transparent;
      color: #718096;
      border: none;
      border-bottom: 2px solid transparent;
      padding: 6px 12px;
      cursor: pointer;
      font-size: 0.82rem;
      font-family: monospace;
      border-radius: 4px 4px 0 0;
      transition: color 0.15s;
    }
    .tab-btn:hover { color: #e2e8f0; }
    .tab-btn.active { color: #68d391; border-bottom-color: #68d391; font-weight: 600; }
    .tab-panel {
      display: none;
      background: #1a1d27;
      border: 1px solid #2d3748;
      border-radius: 0 0 10px 10px;
      overflow: auto;
      max-height: 68vh;
    }
    .tab-panel.active { display: block; }
    .tab-panel pre {
      padding: 20px;
      font-size: 0.82rem;
      line-height: 1.6;
      color: #e2e8f0;
      font-family: 'Fira Code', 'Cascadia Code', monospace;
      white-space: pre;
    }
  </style>
</head>
<body>
  <header>
    <h1>E-Situation</h1>
    <p>Android mobile application — Kotlin &amp; Jetpack Compose</p>
    <div class="badge">ANDROID APP</div>
  </header>

  <div class="info-grid">
    <div class="info-card">
      <h3>Language</h3>
      <p>Kotlin (Jetpack Compose)</p>
    </div>
    <div class="info-card">
      <h3>Package</h3>
      <code>com.andzoa.app</code>
    </div>
    <div class="info-card">
      <h3>Min SDK</h3>
      <p>API 26 (Android 8.0)</p>
    </div>
    <div class="info-card">
      <h3>Target SDK</h3>
      <p>API 36</p>
    </div>
    <div class="info-card">
      <h3>Build System</h3>
      <p>Gradle 9.1 + AGP 9.0</p>
    </div>
    <div class="info-card">
      <h3>Backend API</h3>
      <code>172.16.2.40:8080</code>
    </div>
  </div>

  <div class="notice">
    <strong>Note:</strong> This is a native Android application. It cannot run in a web browser.
    To build and run it, you need the Android SDK, an Android device or emulator.
    Build command: <code>./gradlew assembleDebug</code>
  </div>

  <div class="code-section">
    <h2>Source Code Browser</h2>
    <div class="tabs-bar">
${tabButtons}
    </div>
${tabPanels}
  </div>

  <script>
    function showTab(id, btn) {
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.getElementById(id).classList.add('active');
      btn.classList.add('active');
    }
  </script>
</body>
</html>`;
}

const server = http.createServer((req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-cache',
  });
  res.end(buildHtml());
});

server.listen(PORT, HOST, () => {
  console.log(`E-Situation project viewer running at http://${HOST}:${PORT}`);
});
