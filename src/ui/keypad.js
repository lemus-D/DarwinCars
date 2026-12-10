// An in-game letter pad for phones. The system keyboard covers most of the screen (all of it in landscape
// Safari), so on touch devices typing goes through this pad instead and the screen stays visible.
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

/**
 * Builds a pad inside `root`.
 * opts.allowed  - string of letters that can be typed (others show greyed out)
 * opts.digits   - add a 1-0 row
 * opts.space    - add a space bar
 * opts.done     - label for a done key (omit for none)
 * opts.onKey(k) - k is a letter/digit/' ', 'back' or 'done'
 */
export function buildKeypad(root, opts) {
  const allowed = opts.allowed ? new Set(opts.allowed) : null;
  const rows = [...(opts.digits ? ['1234567890'] : []), ...ROWS];
  const key = (k, label, cls = '') => {
    const off = allowed && k.length === 1 && !allowed.has(k);
    return `<button type="button" class="key ${cls}" data-key="${k}"${off ? ' disabled aria-hidden="true" tabindex="-1"' : ' data-nav'}${label !== k ? ` aria-label="${cls.includes('k-back') ? 'Delete' : label}"` : ''}>${label}</button>`;
  };
  const back = key('back', '<svg viewBox="0 0 24 24"><path d="M9 5h10.5a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5H9l-6-7z"/><path d="m11.5 9.500 5 5m0-5-5 5"/></svg>', 'k-wide k-back');
  let html = rows.map((r, i) => {
    const keys = [...r].map((c) => key(c, c)).join('');
    const last = i === rows.length - 1;
    return `<div class="key-row">${keys}${last && !opts.space ? back : ''}</div>`;
  }).join('');
  if (opts.space) {
    html += `<div class="key-row">${key(' ', 'space', 'k-space')}${back}${opts.done ? key('done', opts.done, 'k-wide k-done') : ''}</div>`;
  }
  root.classList.add('keypad');
  root.innerHTML = html;
  // pointerdown answers at once (no 300 ms click wait) and never moves focus to a text field
  root.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.key');
    if (!b || b.disabled) return;
    e.preventDefault();
    b.classList.add('down');
    navigator.vibrate?.(8);
    opts.onKey(b.dataset.key);
  });
  const up = () => root.querySelectorAll('.key.down').forEach((b) => b.classList.remove('down'));
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
  root.addEventListener('pointerleave', up);
  // controller / keyboard focus activates with click
  root.addEventListener('click', (e) => {
    const b = e.target.closest('.key');
    if (b && !b.disabled && e.detail === 0) opts.onKey(b.dataset.key);
  });
}
