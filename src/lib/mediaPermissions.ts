export interface ExtendedDisplayMediaOptions extends DisplayMediaStreamOptions {
  selfBrowserSurface?: 'include' | 'exclude';
  surfaceSwitching?: 'include' | 'exclude';
  preferCurrentTab?: boolean;
  systemAudio?: 'include' | 'exclude';
}

export async function openScreenOrTabCapture(opts: {
  preferCurrentTab?: boolean;
  withAudio?: boolean;
  width?: number;
  height?: number;
  frameRate?: number;
}): Promise<MediaStream> {
  const constraints: ExtendedDisplayMediaOptions = {
    video: {
      ...(opts.width ? { width: { ideal: opts.width } } : {}),
      ...(opts.height ? { height: { ideal: opts.height } } : {}),
      ...(opts.frameRate ? { frameRate: { ideal: opts.frameRate } } : {}),
    },
    audio: opts.withAudio ?? true,
    selfBrowserSurface: 'include',
    surfaceSwitching: 'include',
    systemAudio: opts.withAudio === false ? 'exclude' : 'include',
    ...(opts.preferCurrentTab ? { preferCurrentTab: true } : {}),
  };

  try {
    return await navigator.mediaDevices.getDisplayMedia(constraints);
  } catch (err) {
    // Fallback to standard constraints if a browser rejects extended display options
    if (err instanceof TypeError) {
      return await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: opts.withAudio ?? true,
      });
    }
    throw err;
  }
}

export interface MediaAccessResult {
  camera: boolean;
  microphone: boolean;
  error?: string;
}

export async function requestCameraAndMicAccess(opts?: {
  camera?: boolean;
  microphone?: boolean;
}): Promise<MediaAccessResult> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return {
      camera: false,
      microphone: false,
      error: 'Camera & microphone API unavailable in this view. Open Zayro Studio in a direct browser tab.',
    };
  }

  const wantCam = opts?.camera ?? true;
  const wantMic = opts?.microphone ?? true;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: wantCam ? { facingMode: 'user' } : false,
      audio: wantMic
        ? {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          }
        : false,
    });
    const hasCam = stream.getVideoTracks().length > 0;
    const hasMic = stream.getAudioTracks().length > 0;
    stream.getTracks().forEach((t) => t.stop());
    return { camera: hasCam, microphone: hasMic };
  } catch (err) {
    // Try mic-only and cam-only individually so one missing device doesn't block the other
    let hasCam = false;
    let hasMic = false;
    let lastErr: unknown = err;

    if (wantCam) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        hasCam = s.getVideoTracks().length > 0;
        s.getTracks().forEach((t) => t.stop());
      } catch (e) {
        lastErr = e;
      }
    }

    if (wantMic) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
        hasMic = s.getAudioTracks().length > 0;
        s.getTracks().forEach((t) => t.stop());
      } catch (e) {
        lastErr = e;
      }
    }

    if (hasCam || hasMic) {
      return {
        camera: hasCam,
        microphone: hasMic,
        error:
          wantCam && !hasCam
            ? 'Microphone granted, but camera was unavailable or blocked.'
            : wantMic && !hasMic
              ? 'Camera granted, but microphone was unavailable or blocked.'
              : undefined,
      };
    }

    const name = lastErr instanceof DOMException ? lastErr.name : '';
    const inIframe = typeof window !== 'undefined' && window.self !== window.top;
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return {
        camera: false,
        microphone: false,
        error: inIframe
          ? 'Browser denied Camera/Mic inside preview frame. Click "Open Direct Tab" or allow permissions in the browser address bar.'
          : 'Camera/Mic permission was denied. Click the lock/site-settings icon in the address bar and allow Camera & Microphone.',
      };
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return {
        camera: false,
        microphone: false,
        error: 'No camera or microphone hardware was detected on this device.',
      };
    }
    return {
      camera: false,
      microphone: false,
      error: 'Could not access Camera/Microphone. Check browser permissions.',
    };
  }
}
