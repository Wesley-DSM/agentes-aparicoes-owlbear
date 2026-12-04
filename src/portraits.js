const palettes = {
  helena: ['#62535b', '#202832', '#ba8e79', '#302129'],
  icaro: ['#625d51', '#27323a', '#bc9577', '#252729'],
  joana: ['#4c5964', '#242a38', '#d0a78d', '#29242e'],
  marcos: ['#514746', '#252c31', '#a97d68', '#272427'],
  poco: ['#46545a', '#151b23', '#c6d0c8', '#899d9b'],
  oco: ['#4b4544', '#191e24', '#5d5a54', '#171a1d']
};

function safeId(value) {
  return `portrait-${String(value).replace(/[^a-z0-9_-]/gi, '')}`;
}

export function portraitSvg(character) {
  const palette = palettes[character.portraitKey] || ['#4b5661', '#202831', '#b58a78', '#29262b'];
  const id = safeId(character.id);
  const name = String(character.name || 'A&A').trim();
  const initials = name.split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase() || 'A&A';

  if (character.portraitKey === 'poco') {
    return `<svg viewBox="0 0 320 320" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Ilustração de ${escapeAttribute(name)}"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${palette[0]}"/><stop offset="1" stop-color="${palette[1]}"/></linearGradient></defs><rect width="320" height="320" fill="url(#${id})"/><circle cx="164" cy="112" r="100" fill="#d8e1db" opacity=".12"/><path d="M60 320c12-105 52-160 103-160 50 0 91 67 98 160Z" fill="#c7d2ce" opacity=".42"/><ellipse cx="160" cy="119" rx="57" ry="82" fill="${palette[2]}" opacity=".48"/><path d="M120 119q15-16 30 0m20 0q15-16 30 0" stroke="#26353b" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M143 158q17 12 34 0" stroke="#62767b" stroke-width="3" fill="none"/></svg>`;
  }

  if (character.portraitKey === 'oco') {
    return `<svg viewBox="0 0 320 320" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Ilustração de ${escapeAttribute(name)}"><defs><linearGradient id="${id}" x2="1" y2="1"><stop stop-color="${palette[0]}"/><stop offset="1" stop-color="${palette[1]}"/></linearGradient></defs><rect width="320" height="320" fill="url(#${id})"/><path d="M20 320c15-85 65-120 140-120 72 0 122 35 140 120Z" fill="#20272d"/><path d="M82 105c6-68 33-96 78-96 49 0 81 40 78 111l-8 121H87Z" fill="#1c2024"/><path d="M107 98c1-45 17-66 52-66 40 0 57 28 54 73l-6 72c-4 35-24 57-48 57-27 0-49-23-51-58Z" fill="${palette[2]}"/><path d="M98 105c2-67 20-101 68-101 49 0 72 40 64 101l-22-12-17-52-20 46-28-35-17 51Z" fill="${palette[3]}"/><path d="M121 136l27-6m24 0 27 6" stroke="#1c2325" stroke-width="7" stroke-linecap="round"/><path d="M141 180q19-9 38 0" stroke="#a34e48" stroke-width="4" fill="none"/></svg>`;
  }

  if (character.portraitKey) {
    return `<svg viewBox="0 0 320 320" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Ilustração de ${escapeAttribute(name)}"><defs><linearGradient id="${id}" x2="1" y2="1"><stop stop-color="${palette[0]}"/><stop offset="1" stop-color="${palette[1]}"/></linearGradient></defs><rect width="320" height="320" fill="url(#${id})"/><circle cx="245" cy="70" r="85" fill="#fff" opacity=".035"/><path d="M25 320c17-75 59-113 135-113s120 38 135 113Z" fill="#222b33"/><path d="M91 109c-4-70 27-108 73-108 51 0 78 40 68 111l-14 85H103Z" fill="${palette[3]}"/><path d="M110 91c0-43 21-69 54-69 37 0 57 30 53 72l-6 58c-4 39-24 58-48 58-28 0-49-25-52-60Z" fill="${palette[2]}"/><path d="M103 98c-3-68 21-99 68-99 48 0 71 36 62 99-18-10-34-31-39-55-20 27-47 44-91 55Z" fill="${palette[3]}"/><path d="M130 125h15m30 0h15" stroke="#382d2b" stroke-width="4" stroke-linecap="round"/><path d="m159 133-5 27 12 2" stroke="#876658" stroke-width="3" fill="none"/><path d="M141 175q19 12 38 0" stroke="#794d49" stroke-width="3" fill="none"/><path d="m119 230 41 40 41-40 31 20-22 70H110l-20-70Z" fill="#a89a8b"/><path d="m90 250 70 35 70-35 50 70H40Z" fill="#263039"/><text x="16" y="27" fill="#fff" opacity=".11" font-size="9" letter-spacing="4">A&amp;A</text></svg>`;
  }

  return `<svg viewBox="0 0 320 320" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Representação visual de ${escapeAttribute(name)}"><defs><linearGradient id="${id}" x2="1" y2="1"><stop stop-color="${palette[0]}"/><stop offset="1" stop-color="${palette[1]}"/></linearGradient><radialGradient id="${id}-glow"><stop stop-color="${palette[2]}" stop-opacity=".46"/><stop offset="1" stop-color="${palette[2]}" stop-opacity="0"/></radialGradient></defs><rect width="320" height="320" fill="url(#${id})"/><circle cx="160" cy="125" r="120" fill="url(#${id}-glow)"/><path d="M0 250 320 45M-20 120 230 370M80-30 350 240" stroke="#fff" stroke-opacity=".06" stroke-width="2"/><text x="160" y="178" text-anchor="middle" fill="#fff" fill-opacity=".72" font-size="82" font-weight="750" letter-spacing="-5">${escapeText(initials)}</text></svg>`;
}

function escapeAttribute(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
}
function escapeText(value) {
  return String(value).replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]);
}
