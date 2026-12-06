/** Hands a finished picture or clip to the user: share sheet on phones, download elsewhere. */
export async function saveFile(blob: Blob, name: string): Promise<void> {
  const file = new File([blob], name, { type: blob.type });
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      // Closing the share sheet is a choice; anything else falls back to a download.
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function fileName(shape: string | null, extension: string, when = new Date()): string {
  // The user's own clock, not UTC.
  const two = (n: number) => String(n).padStart(2, '0');
  const stamp = [
    when.getFullYear(),
    ...[when.getMonth() + 1, when.getDate(), when.getHours(), when.getMinutes(), when.getSeconds()].map(two),
  ].join('-');
  return `shadow-${shape ?? 'hand'}-${stamp}.${extension}`;
}
