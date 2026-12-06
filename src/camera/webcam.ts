/** Opens the camera into a hidden video element. */
export async function startCamera(): Promise<HTMLVideoElement> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('This browser cannot open a camera here. Use a current browser over https or localhost.');
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
  });

  const video = document.createElement('video');
  video.className = 'camera-feed';
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('aria-hidden', 'true');
  video.srcObject = stream;
  document.body.append(video);
  try {
    await video.play();
  } catch (error) {
    stopCamera(video);
    throw error;
  }
  return video;
}

export function stopCamera(video: HTMLVideoElement): void {
  const stream = video.srcObject as MediaStream | null;
  stream?.getTracks().forEach((track) => track.stop());
  video.remove();
}

export function describeCameraError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError') return 'Camera access was blocked. Allow it in the address bar, then try again.';
  if (name === 'NotFoundError') return 'No camera was found.';
  if (name === 'NotReadableError') return 'The camera is busy. Close other apps that are using it, then try again.';
  return error instanceof Error ? error.message : 'The camera could not be opened.';
}
