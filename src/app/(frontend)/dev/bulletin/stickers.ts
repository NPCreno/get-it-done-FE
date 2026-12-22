/**
 * DEV-05: the /dev/bulletin sample stickers, inline SVG data URLs (no upload, no Blob store). Sticker art is data,
 * like the demo's project colours, so its fills are written out (exempt in rd2Tokens.test.ts).
 */
const svg = (body: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${body}</svg>`)}`;

export const STAR = svg('<polygon points="100,12 126,72 190,78 142,122 156,186 100,152 44,186 58,122 10,78 74,72" fill="#F6C344" stroke="#B9851C" stroke-width="6" stroke-linejoin="round"/>');
export const DONE = svg(
  '<circle cx="100" cy="100" r="88" fill="#5BB98B" stroke="#2F7D57" stroke-width="8"/><text x="100" y="116" text-anchor="middle" font-family="Georgia, serif" font-size="48" font-weight="700" fill="#fff">Done!</text>'
);
export const SUN = svg(
  '<g stroke="#F29E4C" stroke-width="12" stroke-linecap="round"><line x1="100" y1="8" x2="100" y2="38"/><line x1="100" y1="162" x2="100" y2="192"/><line x1="8" y1="100" x2="38" y2="100"/><line x1="162" y1="100" x2="192" y2="100"/><line x1="35" y1="35" x2="56" y2="56"/><line x1="144" y1="144" x2="165" y2="165"/><line x1="35" y1="165" x2="56" y2="144"/><line x1="144" y1="56" x2="165" y2="35"/></g><circle cx="100" cy="100" r="46" fill="#FFD36E" stroke="#F29E4C" stroke-width="8"/>'
);
