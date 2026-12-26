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

const DEFAULT_MANIFEST_JSON = JSON.stringify(
  {
    id: '/',
    name: 'Zayro Studio — 3D Animator & Bloxd Hub',
    short_name: 'Zayro Studio',
    description:
      'Offline-ready BloxdCut 3D Animator, 2D-to-3D GLB Converter, Skin Converter, Texture Maker, Games, and Online Community Hub.',
    theme_color: '#080e12',
    background_color: '#050a10',
    display: 'standalone',
    start_url: '/',
    scope: '/',
    lang: 'en',
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  },
  null,
  2
);

const VERCEL_SOURCE_CONFIG_JSON = JSON.stringify(
  {
    $schema: 'https://openapi.vercel.sh/vercel.json',
    framework: 'vite',
    installCommand: 'npm install --legacy-peer-deps',
    buildCommand: 'npx vite build',
    outputDirectory: 'dist',
    headers: [
      {
        source: '/manifest.json',
        headers: [
          { key: 'Content-Type', value: 'application/manifest+json; charset=utf-8' },
          { key: 'Cache-Control', value: 'public, max-age=3600' },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
        ],
      },
      {
        source: '/assets/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
    ],
    rewrites: [
      {
        source:
          '/((?!api/|assets/|src/assets/|manifest\\.json|sw\\.js|workbox-|icon\\.svg|apple-touch-icon\\.png|pwa-|favicon\\.ico).*)',
        destination: '/index.html',
      },
    ],
  },
  null,
  2
);

const VERCEL_STATIC_CONFIG_JSON = JSON.stringify(
  {
    $schema: 'https://openapi.vercel.sh/vercel.json',
    headers: [
      {
        source: '/manifest.json',
        headers: [
          { key: 'Content-Type', value: 'application/manifest+json; charset=utf-8' },
          { key: 'Cache-Control', value: 'public, max-age=3600' },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
        ],
      },
      {
        source: '/assets/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
    ],
    rewrites: [
      {
        source:
          '/((?!api/|assets/|src/assets/|manifest\\.json|sw\\.js|workbox-|icon\\.svg|apple-touch-icon\\.png|pwa-|favicon\\.ico).*)',
        destination: '/index.html',
      },
    ],
  },
  null,
  2
);

const VERCEL_IGNORE_CONTENT = [
  'node_modules',
  'dist-server',
  'dev-dist',
  '.data',
  'data',
  '.git',
  '.aistudio',
  'public/assets/aistudio',
  'Dockerfile',
  '.dockerignore',
  '.env',
  '.env.local',
  '.env.*.local',
  '*.log',
  '',
].join('\n');

const VERCEL_GUIDE_BANGLA = [
  '================================================================',
  '  Zayro Studio — Vercel হোস্টিং গাইড',
  '================================================================',
  '',
  'এই প্যাকেজে আপনার বর্তমান UI ডিজাইন, রঙ, লেআউট, ফন্ট এবং সব ফিচার',
  '১০০% অপরিবর্তিত রেখে Vercel-এ ডিপ্লয় করার জন্য প্রস্তুত করা হয়েছে:',
  '  - index.html',
  '  - vercel.json',
  '  - manifest.json',
  '',
  'কিভাবে Vercel-এ ডিপ্লয় করবেন:',
  '  ১) এই ZIP ফাইলটি Extract করুন।',
  '  ২) ফোল্ডারটি GitHub রিপোজিটরিতে আপলোড করুন, অথবা Vercel CLI দিয়ে',
  '     টার্মিনালে চালান: npx vercel --prod',
  '  ৩) vercel.json স্বয়ংক্রিয়ভাবে সঠিক বিল্ড সেটিংস ও SPA রাউটিং সেট করে নেবে।',
  '',
  'নোট:',
  '  - Vercel-এ স্ট্যাটিক ফ্রন্টএন্ডের সব অফলাইন টুল, ৩ডি স্টুডিও, কনভার্টার,',
  '    ১৭টি গেম ও মোবাইল/পিসি লেআউট সরাসরি চলবে।',
  '  - লাইভ চ্যাট, ভয়েস/ভিডিও কল ও সার্ভার-সাইড লগইন ফিচারের জন্য server.ts',
  '    আলাদাভাবে Hugging Face Spaces / Railway / Fly.io-তে হোস্ট করতে হবে।',
  '',
].join('\n');

function collectDistFiles(rootDir: string, currentDir: string, out: string[] = []): string[] {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const abs = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      collectDistFiles(rootDir, abs, out);
    } else if (entry.isFile()) {
      const rel = path.relative(rootDir, abs).replace(/\\/g, '/');
      if (rel.startsWith('assets/aistudio/')) continue;
      out.push(abs);
    }
  }
  return out;
}

function readOptionalFile(filePath: string): Buffer | null {
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return fs.readFileSync(filePath);
    }
  } catch {
    // ignore missing optional file
  }
  return null;
}

/**
 * Builds a clean Vercel-ready source code ZIP (for GitHub -> Vercel or `vercel --prod`).
 * Preserves all editable project source files while guaranteeing root `index.html`,
 * `vercel.json`, `manifest.json`, `public/manifest.json`, and `.vercelignore`.
 */
export async function buildVercelSourceZip(
  rootDir: string,
  files: Array<{ path: string; size: number }>,
  resolveSafe: (relPath: string) => string | null
): Promise<Buffer> {
  const zip = new JSZip();
  const includedPaths = new Set<string>();

  for (const f of files) {
    const safe = resolveSafe(f.path);
    if (!safe) continue;
    const normPath = f.path.replace(/\\/g, '/');
    const ext = path.extname(normPath).toLowerCase();
    zip.file(normPath, fs.readFileSync(safe), {
      compression: ALREADY_COMPRESSED_EXT.has(ext) ? 'STORE' : 'DEFLATE',
      compressionOptions: ALREADY_COMPRESSED_EXT.has(ext) ? undefined : { level: 6 },
    });
    includedPaths.add(normPath);
  }

  const manifestData =
    readOptionalFile(path.join(rootDir, 'public', 'manifest.json')) ??
    Buffer.from(DEFAULT_MANIFEST_JSON, 'utf8');
  const vercelConfigData =
    readOptionalFile(path.join(rootDir, 'vercel.json')) ??
    Buffer.from(VERCEL_SOURCE_CONFIG_JSON, 'utf8');

  if (!includedPaths.has('vercel.json')) {
    zip.file('vercel.json', vercelConfigData, { compression: 'DEFLATE' });
  }
  if (!includedPaths.has('public/manifest.json')) {
    zip.file('public/manifest.json', manifestData, { compression: 'DEFLATE' });
  }
  if (!includedPaths.has('manifest.json')) {
    zip.file('manifest.json', manifestData, { compression: 'DEFLATE' });
  }
  if (!includedPaths.has('.vercelignore')) {
    zip.file('.vercelignore', VERCEL_IGNORE_CONTENT, { compression: 'DEFLATE' });
  }

  zip.file('VERCEL_DEPLOY_GUIDE_BANGLA.txt', VERCEL_GUIDE_BANGLA, { compression: 'DEFLATE' });

  return zip.generateAsync({ type: 'nodebuffer' });
}

/**
 * Builds a clean zero-build static Vercel deployment ZIP from compiled `dist/`.
 * Contains root `index.html`, `vercel.json`, `manifest.json`, and all bundled assets.
 */
export async function buildVercelStaticZip(distDir: string, rootDir: string): Promise<Buffer> {
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('Production build (dist/index.html) not found. Build the app first.');
  }

  const zip = new JSZip();
  const distFiles = collectDistFiles(distDir, distDir);
  let hasManifest = false;

  for (const absPath of distFiles) {
    const relPath = path.relative(distDir, absPath).replace(/\\/g, '/');
    const ext = path.extname(absPath).toLowerCase();
    let content: Buffer = fs.readFileSync(absPath);

    if (relPath === 'manifest.json') {
      hasManifest = true;
    }

    if (relPath === 'index.html') {
      let html = content.toString('utf8');
      if (html.includes('/manifest.webmanifest')) {
        html = html.replace(/\/manifest\.webmanifest/g, '/manifest.json');
      } else if (!html.includes('rel="manifest"')) {
        html = html.replace('</head>', '    <link rel="manifest" href="/manifest.json" />\n  </head>');
      }
      content = Buffer.from(html, 'utf8');
    }

    zip.file(relPath, content, {
      compression: ALREADY_COMPRESSED_EXT.has(ext) ? 'STORE' : 'DEFLATE',
      compressionOptions: ALREADY_COMPRESSED_EXT.has(ext) ? undefined : { level: 6 },
    });
  }

  if (!hasManifest) {
    const manifestData =
      readOptionalFile(path.join(rootDir, 'public', 'manifest.json')) ??
      Buffer.from(DEFAULT_MANIFEST_JSON, 'utf8');
    zip.file('manifest.json', manifestData, { compression: 'DEFLATE' });
  }

  zip.file('vercel.json', VERCEL_STATIC_CONFIG_JSON, { compression: 'DEFLATE' });
  zip.file('VERCEL_DEPLOY_GUIDE_BANGLA.txt', VERCEL_GUIDE_BANGLA, { compression: 'DEFLATE' });

  return zip.generateAsync({ type: 'nodebuffer' });
}
