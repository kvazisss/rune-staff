/**
 * 32-Bit Arcade PNG Asset Manager for "Рунный посох".
 * Preloads all sliced transparent 32-bit textures for the Staff Board, Conduit Tiles,
 * Cell States, Spell VFX, and Battlefield Tower Props.
 */

const ASSET_FILES = {
  // Board & Tiles
  boardCorner: 'board_corner_tl.png',
  boardWood: 'board_wood_plank.png',
  boardSocket: 'board_socket.png',
  manaCrystal: 'mana_crystal.png',
  manaPedestal: 'mana_pedestal.png',
  manaGem: 'mana_gem.png',
  runeFire: 'rune_fire.png',
  runeDome: 'rune_dome.png',
  runeSupport: 'rune_support.png',
  gem_fire: 'gem_fire.png',
  gem_lightning: 'gem_lightning.png',
  gem_poison: 'gem_poison.png',
  gem_dome: 'gem_dome.png',
  gem_frost: 'gem_frost.png',
  gem_stone: 'gem_stone.png',
  gem_goblin: 'gem_goblin.png',
  gem_light: 'gem_light.png',
  gem_wind: 'gem_wind.png',
  tileStraight: 'tile_straight.png',
  tileStraightMana: 'tile_straight_mana.png',
  tileCurve: 'tile_curve.png',
  tileCurveMana: 'tile_curve_mana.png',
  tileCross: 'tile_cross.png',
  tileSplitter: 'tile_splitter.png',
  tileAccumulator: 'tile_accumulator.png',
  cellScorched: 'cell_scorched.png',
  cellFrozen: 'cell_frozen.png',

  // VFX
  fireball0: 'vfx_fireball_0.png',
  fireball1: 'vfx_fireball_1.png',
  explosion: 'vfx_explosion.png',
  meteor: 'vfx_meteor.png',
  crater: 'vfx_crater.png',
  domeMana: 'vfx_dome_mana.png',
  domeIce: 'vfx_dome_ice.png',
  domeGold: 'vfx_dome_gold.png',
  manaBolt: 'vfx_mana_bolt.png',
  debris: 'vfx_debris.png',
  frostBurst: 'vfx_frost_burst.png',
  shockRing: 'vfx_shock_ring.png',
  hitStar: 'vfx_hit_star.png',
  bolt: 'vfx_bolt.png',
  windWave: 'vfx_wind_wave.png',
  lightPillar: 'vfx_light_pillar.png',
  stormCloud: 'vfx_storm_cloud.png',
  poisonPuddle: 'vfx_poison_puddle.png',
  poisonFlask: 'vfx_poison_flask.png',
  poisonCloud: 'vfx_poison_cloud.png?v=vfx3',

  // Battlefield Props
  ballista: 'prop_ballista.png',
  crossbow: 'prop_crossbow.png',
  crossbowT1: 'prop_crossbow_t1.png',
  crossbowT2: 'prop_crossbow_t2.png',
  crossbowT3: 'prop_crossbow_t3.png',
  crossbowBattle: 'prop_crossbow_battle.png',
  stoneWallT1: 'prop_stone_wall_t1.png',
  stoneWallT2: 'prop_stone_wall_t2.png',
  stoneWallT3: 'prop_stone_wall_t3.png',
  gateBands: 'prop_gate_bands.png',
  gateSpikes: 'prop_gate_spikes.png'
};

class ArcadeAssetStore {
  constructor() {
    this.images = {};
    this.ready = {};
    for (const [key, filename] of Object.entries(ASSET_FILES)) {
      const img = new Image();
      img.onload = () => { this.ready[key] = true; };
      img.src = `./assets/arcade32/${filename}?v=tut2`;
      this.images[key] = img;
    }
  }

  get(key) {
    return this.ready[key] ? this.images[key] : null;
  }
}

export const arcade = new ArcadeAssetStore();
