import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

const ALREADY_COMPRESSED_EXT = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.mp4',
  '.webm',
  '.mp3',
  '.zip',
  '.woff',
  '.woff2',
]);

const SKIP_DIST_FILES = new Set(['sw.js']);

function isSafeOrigin(raw: string): string {
  try {
    const parsed = new URL(raw);
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      /^https?:\/\/[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(parsed.origin)
    ) {
      return parsed.origin;
    }
  } catch {
    // invalid origin
  }
  return '';
}

function collectFiles(rootDir: string, currentDir: string, out: string[] = []): string[] {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const abs = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(rootDir, abs, out);
    } else if (entry.isFile()) {
      const rel = path.relative(rootDir, abs).replace(/\\/g, '/');
      // Skip Workbox precache files so the local desktop server always loads fresh bundled files
      if (SKIP_DIST_FILES.has(rel) || /^workbox-[^/]+\.js$/i.test(rel)) {
        continue;
      }
      out.push(abs);
    }
  }
  return out;
}

function buildPowerShellServerScript(): string {
  return [
    'param([int]$PreferredPort = 4173)',
    '$ErrorActionPreference = "SilentlyContinue"',
    '$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path',
    '$appDir = Join-Path $scriptDir "app"',
    '$appRootFull = [System.IO.Path]::GetFullPath($appDir)',
    'if (-not (Test-Path (Join-Path $appRootFull "index.html"))) {',
    '  Add-Type -AssemblyName PresentationFramework',
    '  [System.Windows.MessageBox]::Show("The app folder is missing index.html. Please re-extract the entire ZIP file first.", "Zayro Studio") | Out-Null',
    '  exit 1',
    '}',
    '',
    'function Open-AppWindow([string]$Url) {',
    '  $candidates = @(',
    '    "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe",',
    '    "${env:ProgramFiles(x86)}\\Google\\Chrome\\Application\\chrome.exe",',
    '    "$env:LocalAppData\\Google\\Chrome\\Application\\chrome.exe",',
    '    "${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe",',
    '    "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe"',
    '  )',
    '  foreach ($exe in $candidates) {',
    '    if ($exe -and (Test-Path $exe)) {',
    '      Start-Process -FilePath $exe -ArgumentList "--app=$Url","--window-size=1280,760" | Out-Null',
    '      return',
    '    }',
    '  }',
    '  Start-Process $Url | Out-Null',
    '}',
    '',
    '# Reuse already-running local server if present',
    'try {',
    '  $ping = Invoke-WebRequest -Uri "http://127.0.0.1:$PreferredPort/api/desktop-ping" -TimeoutSec 1 -UseBasicParsing',
    '  if ($ping.StatusCode -eq 200) {',
    '    Open-AppWindow "http://127.0.0.1:$PreferredPort/"',
    '    exit 0',
    '  }',
    '} catch {}',
    '',
    '# Bind first available localhost port',
    '$listener = $null',
    '$port = $PreferredPort',
    'for ($p = $PreferredPort; $p -lt ($PreferredPort + 30); $p++) {',
    '  try {',
    '    $l = New-Object System.Net.HttpListener',
    '    $l.Prefixes.Add("http://127.0.0.1:$p/")',
    '    $l.Start()',
    '    $listener = $l',
    '    $port = $p',
    '    break',
    '  } catch {}',
    '}',
    'if (-not $listener) {',
    '  Add-Type -AssemblyName PresentationFramework',
    '  [System.Windows.MessageBox]::Show("Could not start local offline server on ports 4173-4202.", "Zayro Studio") | Out-Null',
    '  exit 1',
    '}',
    '',
    '$mime = @{',
    '  ".html" = "text/html; charset=utf-8"',
    '  ".js" = "application/javascript; charset=utf-8"',
    '  ".mjs" = "application/javascript; charset=utf-8"',
    '  ".css" = "text/css; charset=utf-8"',
    '  ".json" = "application/json; charset=utf-8"',
    '  ".webmanifest" = "application/manifest+json; charset=utf-8"',
    '  ".svg" = "image/svg+xml"',
    '  ".png" = "image/png"',
    '  ".jpg" = "image/jpeg"',
    '  ".jpeg" = "image/jpeg"',
    '  ".webp" = "image/webp"',
    '  ".gif" = "image/gif"',
    '  ".ico" = "image/x-icon"',
    '  ".woff" = "font/woff"',
    '  ".woff2" = "font/woff2"',
    '  ".ttf" = "font/ttf"',
    '  ".glb" = "model/gltf-binary"',
    '  ".gltf" = "model/gltf+json"',
    '  ".wasm" = "application/wasm"',
    '  ".mp3" = "audio/mpeg"',
    '  ".wav" = "audio/wav"',
    '  ".mp4" = "video/mp4"',
    '  ".webm" = "video/webm"',
    '  ".txt" = "text/plain; charset=utf-8"',
    '}',
    '',
    '$baseUrl = "http://127.0.0.1:$port/"',
    'Open-AppWindow $baseUrl',
    '',
    'try {',
    '  while ($listener.IsListening) {',
    '    $ctx = $listener.GetContext()',
    '    $req = $ctx.Request',
    '    $res = $ctx.Response',
    '    $path = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath)',
    '',
    '    if ($path -eq "/api/desktop-ping") {',
    '      $body = [System.Text.Encoding]::UTF8.GetBytes("{`"ok`":true,`"desktop`":true}")',
    '      $res.StatusCode = 200',
    '      $res.ContentType = "application/json"',
    '      $res.ContentLength64 = $body.Length',
    '      $res.OutputStream.Write($body, 0, $body.Length)',
    '      $res.OutputStream.Close()',
    '      continue',
    '    }',
    '',
    '    if ($path -eq "/api/desktop-stop") {',
    '      $body = [System.Text.Encoding]::UTF8.GetBytes("{`"ok`":true}")',
    '      $res.StatusCode = 200',
    '      $res.ContentType = "application/json"',
    '      $res.ContentLength64 = $body.Length',
    '      $res.OutputStream.Write($body, 0, $body.Length)',
    '      $res.OutputStream.Close()',
    '      break',
    '    }',
    '',
    '    $rel = $path.TrimStart("/").Replace("/", "\\")',
    '    if ([string]::IsNullOrWhiteSpace($rel)) { $rel = "index.html" }',
    '    $candidate = [System.IO.Path]::GetFullPath((Join-Path $appRootFull $rel))',
    '',
    '    $appRootPrefix = $appRootFull.TrimEnd("\\") + "\\"',
    '    if (-not $candidate.Equals($appRootFull, [System.StringComparison]::OrdinalIgnoreCase) -and -not $candidate.StartsWith($appRootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {',
    '      $res.StatusCode = 403',
    '      $res.OutputStream.Close()',
    '      continue',
    '    }',
    '',
    '    if (-not (Test-Path $candidate -PathType Leaf)) {',
    '      if ($path.StartsWith("/api/") -or $path.StartsWith("/assets/")) {',
    '        $res.StatusCode = 404',
    '        $res.OutputStream.Close()',
    '        continue',
    '      }',
    '      $candidate = Join-Path $appRootFull "index.html"',
    '    }',
    '',
    '    $ext = [System.IO.Path]::GetExtension($candidate).ToLowerInvariant()',
    '    $ct = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" }',
    '    $bytes = [System.IO.File]::ReadAllBytes($candidate)',
    '    $res.StatusCode = 200',
    '    $res.ContentType = $ct',
    '    $res.AddHeader("Cache-Control", "no-store")',
    '    $res.ContentLength64 = $bytes.Length',
    '    if ($req.HttpMethod -ne "HEAD") {',
    '      $res.OutputStream.Write($bytes, 0, $bytes.Length)',
    '    }',
    '    $res.OutputStream.Close()',
    '  }',
    '} finally {',
    '  $listener.Stop()',
    '  $listener.Close()',
    '}',
    '',
  ].join('\r\n');
}

function buildHtmlLauncherNotice(onlineOrigin: string): string {
  const safeHref = onlineOrigin || '#';
  const onlineBtn = onlineOrigin
    ? `<a class="btn green" href="${safeHref}" target="_blank" rel="noopener">Open Online Studio</a>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>Zayro Studio — Run Launch_Zayro_Studio.bat</title>
<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, Segoe UI, sans-serif; }
  body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #050a10; color: #f1f5f9; padding: 24px; }
  .card { max-width: 560px; width: 100%; background: #0b131c; border: 1px solid rgba(16,185,129,0.4); border-radius: 18px; padding: 28px; box-shadow: 0 24px 64px rgba(0,0,0,0.7); }
  h1 { margin: 0 0 10px; font-size: 22px; color: #fff; }
  p { margin: 0 0 14px; font-size: 14px; color: #cbd5e1; line-height: 1.6; }
  .step { background: #070d14; border: 1px solid rgba(0,229,255,0.35); border-radius: 12px; padding: 14px 16px; margin: 16px 0; font-size: 14px; color: #e2e8f0; }
  code { background: #12202e; color: #00e5ff; padding: 2px 7px; border-radius: 6px; font-weight: 700; }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
  .btn { display: inline-block; text-decoration: none; font-size: 13px; font-weight: 700; padding: 10px 16px; border-radius: 10px; background: #00e5ff; color: #06131a; }
  .btn.green { background: #10b981; color: #052e16; }
</style>
</head>
<body>
  <div class="card">
    <h1>Full Zayro Studio App Is Inside This Folder!</h1>
    <p>Do <strong>not</strong> open <code>Zayro_Studio.html</code> directly — Chrome blocks 3D engines &amp; ES modules on <code>file://</code> URLs.</p>
    <div class="step">
      To launch the <strong>exact same full Zayro Studio app</strong> offline (all 4 hubs, BloxdCut 3D, 2D-to-3D GLB, Skin Converter, Auto Texture Gen, all 17 HD Games Hub games &amp; Tutorials):<br /><br />
      Double-click <code>Launch_Zayro_Studio.bat</code>
    </div>
    <p style="font-size:12px;color:#94a3b8;">Tip: Make sure you <strong>Extract All</strong> from the ZIP first — do not run directly from inside the ZIP viewer.</p>
    <div class="actions">
      ${onlineBtn}
    </div>
  </div>
</body>
</html>`;
}

function buildElectronMainJs(onlineOrigin: string): string {
  return [
    "const { app, BrowserWindow, shell } = require('electron');",
    "const http = require('http');",
    "const path = require('path');",
    "const fs = require('fs');",
    '',
    `const ONLINE_URL = ${JSON.stringify(onlineOrigin)};`,
    'let localServer = null;',
    '',
    'const MIME = {',
    '  ".html": "text/html; charset=utf-8",',
    '  ".js": "application/javascript; charset=utf-8",',
    '  ".mjs": "application/javascript; charset=utf-8",',
    '  ".css": "text/css; charset=utf-8",',
    '  ".json": "application/json; charset=utf-8",',
    '  ".webmanifest": "application/manifest+json; charset=utf-8",',
    '  ".svg": "image/svg+xml",',
    '  ".png": "image/png",',
    '  ".jpg": "image/jpeg",',
    '  ".jpeg": "image/jpeg",',
    '  ".webp": "image/webp",',
    '  ".gif": "image/gif",',
    '  ".ico": "image/x-icon",',
    '  ".woff": "font/woff",',
    '  ".woff2": "font/woff2",',
    '  ".ttf": "font/ttf",',
    '  ".glb": "model/gltf-binary",',
    '  ".gltf": "model/gltf+json",',
    '  ".wasm": "application/wasm",',
    '  ".mp3": "audio/mpeg",',
    '  ".wav": "audio/wav",',
    '  ".mp4": "video/mp4",',
    '  ".webm": "video/webm",',
    '  ".txt": "text/plain; charset=utf-8",',
    '};',
    '',
    'function startLocalAppServer(appDir) {',
    '  const rootFull = path.resolve(appDir);',
    '  return new Promise((resolve) => {',
    '    const srv = http.createServer((req, res) => {',
    '      const rawPath = decodeURIComponent((req.url || "/").split("?")[0]);',
    '      if (rawPath === "/api/desktop-ping") {',
    '        res.writeHead(200, { "Content-Type": "application/json" });',
    '        return res.end(JSON.stringify({ ok: true, desktop: true }));',
    '      }',
    '      const rel = rawPath.replace(/^\\/+/, "") || "index.html";',
    '      let target = path.resolve(rootFull, rel);',
    '      const rootPrefix = rootFull.endsWith(path.sep) ? rootFull : rootFull + path.sep;',
    '      if (target !== rootFull && !target.startsWith(rootPrefix)) {',
    '        res.writeHead(403);',
    '        return res.end();',
    '      }',
    '      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {',
    '        if (rawPath.startsWith("/api/") || rawPath.startsWith("/assets/")) {',
    '          res.writeHead(404);',
    '          return res.end();',
    '        }',
    '        target = path.join(rootFull, "index.html");',
    '      }',
    '      const ext = path.extname(target).toLowerCase();',
    '      res.writeHead(200, {',
    '        "Content-Type": MIME[ext] || "application/octet-stream",',
    '        "Cache-Control": "no-store",',
    '      });',
    '      fs.createReadStream(target).pipe(res);',
    '    });',
    '    srv.listen(0, "127.0.0.1", () => {',
    '      localServer = srv;',
    '      const addr = srv.address();',
    '      resolve(`http://127.0.0.1:${addr.port}/`);',
    '    });',
    '  });',
    '}',
    '',
    'async function createWindow() {',
    '  const packagedApp = path.join(__dirname, "app");',
    '  const siblingApp = path.resolve(__dirname, "..", "app");',
    '  const appDir = fs.existsSync(path.join(packagedApp, "index.html")) ? packagedApp : siblingApp;',
    '  const localUrl = await startLocalAppServer(appDir);',
    '',
    '  const win = new BrowserWindow({',
    '    width: 1280,',
    '    height: 760,',
    '    backgroundColor: "#050a10",',
    '    autoHideMenuBar: true,',
    '    webPreferences: {',
    '      contextIsolation: true,',
    '      nodeIntegration: false,',
    '    },',
    '  });',
    '',
    '  win.loadURL(localUrl);',
    '',
    '  win.webContents.setWindowOpenHandler(({ url }) => {',
    '    if (url.startsWith("http") && !url.startsWith("http://127.0.0.1")) {',
    '      shell.openExternal(url);',
    '      return { action: "deny" };',
    '    }',
    '    return { action: "allow" };',
    '  });',
    '}',
    '',
    'app.whenReady().then(createWindow);',
    'app.on("window-all-closed", () => {',
    '  if (localServer) { try { localServer.close(); } catch {} }',
    '  if (process.platform !== "darwin") app.quit();',
    '});',
    '',
    'module.exports = { ONLINE_URL };',
    '',
  ].join('\r\n');
}

export async function buildFullWindowsAppZip(distDir: string, rawOrigin: string): Promise<Buffer> {
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('Production build (dist/index.html) not found. Please build the app first.');
  }

  const onlineOrigin = isSafeOrigin(rawOrigin);
  const zip = new JSZip();
  const appFolder = zip.folder('app');
  if (!appFolder) {
    throw new Error('Failed to create app folder in ZIP archive.');
  }

  // 1. Bundle EVERY file from the real compiled Zayro Studio dist/ build into app/
  const distFiles = collectFiles(distDir, distDir);
  for (const absPath of distFiles) {
    const relPath = path.relative(distDir, absPath).replace(/\\/g, '/');
    const ext = path.extname(absPath).toLowerCase();
    let content: Buffer = fs.readFileSync(absPath);

    // Inject desktop local runtime flag + live online origin inside app/index.html
    if (relPath === 'index.html') {
      const html = content.toString('utf8');
      const configScript = `<script>window.__ZAYRO_DESKTOP_LOCAL__=true;window.__ZAYRO_ONLINE_ORIGIN__=${JSON.stringify(onlineOrigin)};</script>`;
      const patched = html.includes('</head>')
        ? html.replace('</head>', `  ${configScript}\n  </head>`)
        : `${configScript}\n${html}`;
      content = Buffer.from(patched, 'utf8');
    }

    appFolder.file(relPath, content, {
      compression: ALREADY_COMPRESSED_EXT.has(ext) ? 'STORE' : 'DEFLATE',
      compressionOptions: ALREADY_COMPRESSED_EXT.has(ext) ? undefined : { level: 6 },
    });
  }

  // 2. Built-in zero-install Windows PowerShell HTTP server + 1-click desktop launcher
  zip.file('server.ps1', buildPowerShellServerScript(), { compression: 'DEFLATE' });
  zip.file(
    'Launch_Zayro_Studio.bat',
    [
      '@echo off',
      'title Zayro Studio',
      'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0server.ps1"',
      '',
    ].join('\r\n'),
    { compression: 'DEFLATE' }
  );

  zip.file(
    'Stop_Local_Server.bat',
    [
      '@echo off',
      'powershell.exe -NoProfile -Command "try { Invoke-WebRequest -Uri http://127.0.0.1:4173/api/desktop-stop -TimeoutSec 2 -UseBasicParsing | Out-Null; Write-Host Zayro Studio local server stopped. } catch { Write-Host No server running on port 4173. }"',
      'timeout /t 2 >nul',
      '',
    ].join('\r\n'),
    { compression: 'DEFLATE' }
  );

  // 3. Optional 1-click launcher for online live multiplayer studio
  if (onlineOrigin) {
    zip.file(
      'Launch_Online_Mode.bat',
      [
        '@echo off',
        `set "URL=${onlineOrigin}"`,
        'if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app="%URL%" --window-size=1280,760 & exit /b 0)',
        'if exist "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" (start "" "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" --app="%URL%" --window-size=1280,760 & exit /b 0)',
        'if exist "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" (start "" "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" --app="%URL%" --window-size=1280,760 & exit /b 0)',
        'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%URL%" --window-size=1280,760 & exit /b 0)',
        'if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%URL%" --window-size=1280,760 & exit /b 0)',
        'start "" "%URL%"',
        '',
      ].join('\r\n'),
      { compression: 'DEFLATE' }
    );
  }

  // 4. Clean notice if someone clicks Zayro_Studio.html instead of Launch_Zayro_Studio.bat
  zip.file('Zayro_Studio.html', buildHtmlLauncherNotice(onlineOrigin), { compression: 'DEFLATE' });

  // 5. README instructions
  zip.file(
    'README_HOW_TO_RUN.txt',
    [
      '================================================================',
      '  ZAYRO STUDIO — FULL IDENTICAL WINDOWS DESKTOP APP PACKAGE',
      '================================================================',
      '',
      'This package contains the EXACT FULL compiled Zayro Studio app',
      'inside the "app" folder — identical UI, 3D studios, Blockbench',
      '2D-to-3D GLB, Skin Converter, Auto Texture Gen, all 17 HD games,',
      'Tutorials, and 16:9 PC / 9:16 mobile responsive layout.',
      '',
      'HOW TO RUN (100% OFFLINE — NO INSTALL / NO NODE.JS NEEDED):',
      '  1) Right-click this ZIP file -> "Extract All..."',
      '  2) Open the extracted folder.',
      '  3) Double-click "Launch_Zayro_Studio.bat".',
      '     It launches the exact full Zayro Studio app in a borderless',
      '     desktop app window immediately, with zero internet required!',
      '',
      'SWITCHING TO ONLINE MODE:',
      '  - Click "Online Mode" inside the app, OR double-click',
      '    "Launch_Online_Mode.bat" when connected to the internet.',
      '',
      'OPTIONAL: COMPILE A SINGLE WINDOWS .EXE (REQUIRES NODE.JS):',
      '  - Open "electron-desktop-exe" folder and double-click',
      '    "BUILD_WINDOWS_EXE.bat". It bundles the full identical "app"',
      '    folder right inside Zayro Studio.exe!',
      '',
    ].join('\r\n'),
    { compression: 'DEFLATE' }
  );

  // 6. Electron wrapper that compiles a REAL standalone .EXE with the FULL app/ build
  const electronFolder = zip.folder('electron-desktop-exe');
  if (electronFolder) {
    electronFolder.file(
      'package.json',
      JSON.stringify(
        {
          name: 'zayro-studio-desktop',
          version: '2.0.0',
          description: 'Zayro Studio Full Desktop App (100% Identical Offline + Online)',
          main: 'main.js',
          scripts: {
            start: 'electron .',
            'build-exe': 'electron-builder --win nsis portable',
          },
          build: {
            appId: 'com.zayrostudio.desktop',
            productName: 'Zayro Studio',
            files: ['main.js', 'package.json', 'app/**/*'],
            win: {
              target: ['portable', 'nsis'],
            },
          },
          devDependencies: {
            electron: '^34.0.0',
            'electron-builder': '^25.1.8',
          },
        },
        null,
        2
      ),
      { compression: 'DEFLATE' }
    );
    electronFolder.file('main.js', buildElectronMainJs(onlineOrigin), { compression: 'DEFLATE' });
    electronFolder.file(
      'BUILD_WINDOWS_EXE.bat',
      [
        '@echo off',
        'title Zayro Studio Full .EXE Builder',
        'where node >nul 2>nul',
        'if errorlevel 1 (',
        '  echo [ERROR] Node.js is not installed. Download LTS from https://nodejs.org/',
        '  echo TIP: You can run the full app right now with Launch_Zayro_Studio.bat (no Node.js needed)!',
        '  pause',
        '  exit /b 1',
        ')',
        'echo Copying full app bundle into Electron build...',
        'if exist app rmdir /s /q app',
        'xcopy /E /I /Y "..\\app" "app" >nul',
        'echo Installing Electron and compiling Zayro Studio.exe ...',
        'call npm install',
        'call npm run build-exe',
        'echo.',
        'echo Done! Check the "dist" folder for your Zayro Studio .exe!',
        'pause',
        '',
      ].join('\r\n'),
      { compression: 'DEFLATE' }
    );
  }

  return zip.generateAsync({ type: 'nodebuffer' });
}
