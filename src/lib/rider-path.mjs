// The tech rider is published in a folder named after the access code, so only someone
// who has the code can find it. Shared by the build (Node) and the page (browser).

/** 'downloads/rider-<hash>/' for a 6-digit code. */
export async function riderFolder(code) {
  const bytes = new TextEncoder().encode(`hilldale-rider:${code}`);
  const hash = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes));
  return `downloads/rider-${[...hash.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('')}/`;
}

export const RIDER_PDF = { fr: 'hilldale-fiche-technique.pdf', en: 'hilldale-tech-rider.pdf' };
