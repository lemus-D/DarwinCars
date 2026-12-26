// Draws text (an invite link) as a QR code.
import qrcode from 'qrcode-generator';

const QUIET = 4; // blank modules around the code, which scanners need

/** SVG markup for a QR code, dark on white. */
export function qrSvg(text) {
  const qr = qrcode(0, 'M'); // 0: the smallest size that fits
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount(), size = n + QUIET * 2;
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + QUIET} ${y + QUIET}h1v1h-1z`;
  return `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${size}v${size}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
