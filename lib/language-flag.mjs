// Small decorative flags. Inline SVG also works on systems without flag emoji.
const star = 'M0-1 0.225-.309 .951-.309 .363.118 .588.809 0 .382-.588.809-.363.118-.951-.309-.225-.309Z';
const flags = {
  US: `<path fill="#fff" d="M0 0h30v20H0z"/><path stroke="#b22234" stroke-width="1.54" d="M0 .77h30M0 3.85h30M0 6.92h30M0 10h30M0 13.08h30M0 16.15h30M0 19.23h30"/>
    <path fill="#3c3b6e" d="M0 0h14v10.77H0z"/><path stroke="#fff" stroke-width=".85" stroke-linecap="round" stroke-dasharray=".1 2.3" d="M1 1.3h12.1M2.2 3.35h10M1 5.4h12.1M2.2 7.45h10M1 9.5h12.1"/> `,
  CN: `<path fill="#de2910" d="M0 0h30v20H0z"/><g fill="#ffde00">
    <path d="${star}" transform="translate(5 5) scale(3)"/><path d="${star}" transform="translate(10 2) rotate(23)"/>
    <path d="${star}" transform="translate(12 4) rotate(46)"/><path d="${star}" transform="translate(12 7) rotate(69)"/>
    <path d="${star}" transform="translate(10 9) rotate(20)"/></g>`,
  ES: `<path fill="#aa151b" d="M0 0h30v20H0z"/><path fill="#f1bf00" d="M0 5h30v10H0z"/>
    <path fill="#a51520" d="M6 8h4v3a2 2 0 0 1-4 0zM6 6h4l-1 1.5H7z"/><path stroke="#fff" d="M5 8v5m6-5v5M8 8v4M6 10h4"/>`,
  DE: '<path fill="#000" d="M0 0h30v20H0z"/><path fill="#d00" d="M0 6.67h30V20H0z"/><path fill="#ffce00" d="M0 13.33h30V20H0z"/>',
  BR: `<path fill="#009739" d="M0 0h30v20H0z"/><path fill="#ffdf00" d="M2 10 15 2l13 8-13 8z"/>
    <circle cx="15" cy="10" r="5" fill="#012169"/><path fill="none" stroke="#fff" d="M10.4 8.6Q15 8 19.5 12"/>`,
  FR: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#002654" d="M0 0h10v20H0z"/><path fill="#ed2939" d="M20 0h10v20H20z"/>',
  JP: '<path fill="#fff" d="M0 0h30v20H0z"/><circle cx="15" cy="10" r="6" fill="#bc002d"/>',
};

export function languageFlag({og}) {
  const region = og.split('_')[1];
  if (!flags[region]) return '';
  const shapes = flags[region].trim().replace(/>\s+</g, '><');
  return `<svg class="language-flag" aria-hidden="true" focusable="false" width="21" height="14" viewBox="0 0 30 20">${shapes}</svg>`;
}
