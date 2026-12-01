/**
 * 32-Bit Arcade Pixel-Art Icon set (with clean SVG fallback for minimal chrome controls).
 * Zero emojis anywhere in the interface.
 */
const PIXEL_ICONS = {
  heart: 'ico_heart.png',
  coin: 'ico_coin.png?v=8bit3',
  dust: 'ico_dust.png?v=8bit3',
  trophy: 'ico_trophy.png',
  fire: 'ico_fire.png',
  shield: 'ico_shield.png',
  goblin: 'ico_goblin.png',
  swords: 'ico_swords.png',
  clock: 'ico_clock.png',
  crossTile: 'tile_cross.png',
  splitterTile: 'tile_splitter.png',
  crystal: 'tile_accumulator.png',
  gate: 'ico_gate_bands.png?v=ico2',
  spikes: 'ico_gate_spikes.png?v=ico2',
  crossbow: 'ico_crossbow_t1.png?v=ico2',
  crossbow1: 'ico_crossbow_t1.png?v=ico2',
  crossbow2: 'ico_crossbow_t2.png?v=ico2',
  crossbow3: 'ico_crossbow_t3.png?v=ico2',
  ram: 'prop_ballista.png?v=pol1',
  dragon: 'ico_fire.png',
  ice: 'cell_frozen.png'
};

const BASE_ATTRS = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

const SVG_PATHS = {
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M9 7h7M9 11h5"/>',
  flask: '<path d="M9 3h6"/><path d="M10 3v5.2L5.3 17.5A2 2 0 0 0 7.1 20.5h9.8a2 2 0 0 0 1.8-3L14 8.2V3"/><path d="M8.2 14h7.6"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
  play: '<polygon points="7 5 19 12 7 19 7 5"/>',
  volumeOn: '<polygon points="11 5 6 9 3 9 3 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.5a9 9 0 0 1 0 13"/>',
  volumeOff: '<polygon points="11 5 6 9 3 9 3 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  musicOff: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><line x1="3" y1="3" x2="21" y2="21"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.2 9.2a3 3 0 0 1 5.6 1.2c0 1.8-2.8 2.1-2.8 3.6"/><circle cx="12" cy="17.2" r="0.6"/>',
  close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  rotate: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><polyline points="20 4 20 11 13 11"/>',
  tower: '<path d="M6 21V9h12v12"/><path d="M5 9l7-6 7 6"/><path d="M10 21v-5a2 2 0 0 1 4 0v5"/>',
  forge: '<path d="M14 4l6 6-2.5 2.5-6-6L14 4z"/><path d="M11.5 10.5L4 18l2 2 7.5-7.5"/>',
  map: '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21 3 6"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  settings: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/>'
};

export function iconSvg(name, size = 18, className = '') {
  const file = PIXEL_ICONS[name];
  if (file) {
    const px = Math.max(16, size);
    return `<img class="ui-ico px-ico ${className}" src="./assets/arcade32/${file}" width="${px}" height="${px}" alt="" draggable="false" />`;
  }
  const d = SVG_PATHS[name] || SVG_PATHS.help;
  return `<svg class="ui-ico ${className}" width="${size}" height="${size}" ${BASE_ATTRS}>${d}</svg>`;
}
