/** Finds the first web link in shared text such as "Try this! https://vm.tiktok.com/abc/". */
export function findSharedUrl(webUrl?: string | null, text?: string | null): string | undefined {
  if (webUrl && /^https?:\/\//i.test(webUrl)) return webUrl;
  const match = /https?:\/\/[^\s<>"']+/i.exec(text ?? '');
  return match?.[0].replace(/[),.;!?]+$/, '');
}

/** True when copied text looks like a single web link worth offering to paste. */
export function looksLikeLink(text: string | null | undefined): boolean {
  return Boolean(text && /^\s*https?:\/\/\S+\s*$/i.test(text) && text.trim().length <= 2048);
}
