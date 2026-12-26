export async function downloadWindowsAppPackage(appOrigin: string): Promise<void> {
  const safeOrigin = (appOrigin || (typeof window !== 'undefined' ? window.location.origin : '')).trim();
  const isLocalDesktop =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { __ZAYRO_DESKTOP_LOCAL__?: boolean }).__ZAYRO_DESKTOP_LOCAL__);

  const baseOrigin =
    isLocalDesktop &&
    typeof window !== 'undefined' &&
    typeof (window as unknown as { __ZAYRO_ONLINE_ORIGIN__?: string }).__ZAYRO_ONLINE_ORIGIN__ ===
      'string'
      ? (window as unknown as { __ZAYRO_ONLINE_ORIGIN__?: string }).__ZAYRO_ONLINE_ORIGIN__ || ''
      : '';

  const endpoint = `${baseOrigin}/api/download-windows-app?origin=${encodeURIComponent(
    baseOrigin || safeOrigin
  )}`;

  const res = await fetch(endpoint, { method: 'GET' });
  if (!res.ok) {
    let detail = 'Could not package the Windows app right now.';
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) detail = data.error;
    } catch {
      // ignore parse error
    }
    throw new Error(detail);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ZayroStudio_Windows_App_Package.zip';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
