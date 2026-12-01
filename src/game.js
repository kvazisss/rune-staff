import {
  GRID_COLS,
  GRID_ROWS,
  ENEMY_DEFS,
  BOARD_SOCKETS,
  GEM_DEFS,
  GEM_MAX_LEVEL,
  GEM_UPGRADE_COSTS,
  DEFAULT_EQUIPPED_GEMS,
  CAMPAIGN_LEVELS,
  TUTORIAL_LEVEL,
  getCampaignLevel,
  SHOP_CATALOG,
  getTierInfo,
  getWaveConfig
} from './constants.js?v=tip1';
import { evaluateBoard } from './pathfinder.js?v=pol1';
import { sound } from './audio.js?v=gp1';
import {
  Renderer2D,
  GROUND_Y,
  TOWER_X,
  GATE_HIT_X,
  CRYSTAL_POS,
  SOCKET_POS
} from './renderer2d.js?v=mob1';
import { GameUI } from './ui.js?v=mob1';
import { ads } from './ads.js?v=pkb3';

const SHAKE_COOLDOWN_SEC = 9.0;
const TUTORIAL_STORAGE_KEY = 'runeStaffTutorialDone_v2';
const CAMPAIGN_SAVE_KEY = 'runeStaffCampaign_v1';
const SETTINGS_STORAGE_KEY = 'runeStaffSettings_v1';

class RuneStaffGame2D {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.container = document.getElementById('stage-canvas-wrap');

    this.renderer = new Renderer2D(this.canvas, this.container);
    this.ui = new GameUI({
      onStartTutorial: () => this.startTutorialLevel(),
      onStartTutorialLevel: () => this.startTutorialLevel(),
      onFinishTutorial: () => this.finishTutorial(),
      onTogglePause: () => this.togglePause(),
      onToggleMute: () => {
        sound.ensureContext();
        const muted = sound.toggleMute();
        this.settings.sfx = !muted;
        ads.syncSoundToggle('sfx', !muted);
        this.saveSettings();
        this.ui.setMutedIcon(muted);
        this.ui.renderSettings(this.settings);
      },
      onToggleMusic: () => {
        sound.ensureContext();
        const enabled = sound.toggleMusic();
        this.settings.music = enabled;
        ads.syncSoundToggle('music', enabled);
        this.saveSettings();
        this.ui.setMusicIcon(enabled);
        this.ui.renderSettings(this.settings);
      },
      onToggleSpeed: () => {
        sound.ensureContext();
        sound.playRotateClick();
        this.battleSpeed = this.battleSpeed > 1.1 ? 1.0 : 1.5;
        this.ui.setSpeedMode(this.battleSpeed > 1.1);
      },
      onReviveWithAd: () => this.handleReviveWithAd(),
      onDoubleGemsWithAd: () => this.handleDoubleGemsWithAd(),
      onTestAction: (action) => this.handleTestAction(action),
      onShakeBoard: () => this.triggerBoardShake(),
      onHitThief: () => this.handleHitThief(),
      onBuyShopItem: (tab, id) => this.buyShopItem(tab, id),
      onUnlockGem: (gemId, targetSlot) => this.unlockGem(gemId, targetSlot),
      onUpgradeGem: (gemId) => this.upgradeGem(gemId),
      onEquipGem: (slotIndex, gemId) => this.equipGem(slotIndex, gemId),
      onSwapGemSockets: (slotA, slotB) => this.swapGemSockets(slotA, slotB),
      onRequestShopRefresh: () => this.ui.renderArmory(this.state),
      onNextStage: () => this.handleArmoryContinue(),
      onCloseArmory: () => this.closeArmoryModal(),
      onVictoryNext: () => this.startNextCampaignLevel(),
      onRestart: () => {
        if (this.isTutorialLevel) this.startTutorialLevel();
        else this.startCampaignLevel(this.state.stage, false);
      },
      onOpenMap: () => this.openCampaignMap(),
      onOpenMainMenu: () => this.openMainMenu(),
      onMenuContinue: () => this.continueFromMainMenu(),
      onOpenArmoryFromMenu: () => this.openArmoryFromMenu(),
      onOpenSettings: () => this.openSettings(),
      onSettingChange: (key, val) => this.handleSettingChange(key, val),
      onSelectCampaignLevel: (lvlId) => this.selectCampaignLevel(lvlId),
      onPlaySelectedLevel: () => this.playSelectedCampaignLevel(),
      onOpenArmoryFromMap: (tab) => this.openArmoryFromMap(tab),
      onOpenArmoryFromVictory: () => this.openArmoryFromVictory(),
      onCampaignTestAction: (action) => this.handleCampaignTestAction(action)
    });

    // Unlock Web Audio & start adaptive medieval music cleanly on first user interaction
    const unlockAudio = () => {
      sound.ensureContext();
      this.syncMusicMode();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });

    // Interaction state
    this.selectedTrayIdx = -1;
    this.draggingTrayIdx = -1;
    this.dragPointerId = null;
    this.isPointerDragging = false;
    this.dragStartClient = { x: 0, y: 0 };
    this.hoverCell = null;
    this.ghostRotAnim = 0;
    this.ghostRotTarget = 0;
    this.ghostScaleSpring = 1.0;

    // Feel & Timing
    this.cameraShake = 0;
    this.boardShakeTimer = 0;
    this.hitstopTimer = 0;
    this.doorRecoil = 0;
    this.battleTimeScale = 1.0;
    this.slowMoActive = false;
    this.slowMoAlpha = 0;
    this.camZoom = 1.0;
    this.crossbowAngle = 0;
    this.crossbowRecoil = 0;
    this.battleSpeed = 1.0;
    this.reviveUsedThisLevel = false;
    this.lastVictoryGems = 0;
    this.doubleGemsUsed = false;
    this.wizard = { state: 'idle', timer: 0 };
    this.clockTime = 0;
    this.lastFrameTime = performance.now();

    // Entities
    this.enemies = [];
    this.allies = [];
    this.ballista = null;
    this.stormClouds = [];
    this.poisonZones = [];
    this.blizzardTimer = 0;

    // Onboarding Tutorial state
    this.tutorial = { active: false, step: 0 };
    this.isTutorialLevel = false;

    // Campaign & settings persistent state
    this.settings = this.loadSettings();
    this.campaign = this.loadCampaignSave();
    this.selectedLevelId = Math.min(CAMPAIGN_LEVELS.length, this.campaign.unlockedMax);
    this.armorySource = 'menu'; // 'menu' | 'map' | 'victory' | 'battle'

    this.bindInputEvents();
    window.addEventListener('resize', () => this.renderer.resize());

    this.applySettings(false);
    this.initPersistentState();
    this.openMainMenu();

    // Suppress browser context menu globally (required for GamePush / Yandex Games mobile & desktop moderation)
    window.addEventListener('contextmenu', (e) => e.preventDefault());

    // GamePush / browser lifecycle: auto-mute audio, sync SDK sound controls, load cloud saves, and pause active combat
    ads.setLifecycleHandlers({
      onPause: () => {
        sound.setSystemSuspended(true);
        if (this.state && this.state.phase === 'playing') {
          this.togglePause();
        }
      },
      onResume: () => {
        sound.setSystemSuspended(false);
      },
      onSoundChange: (channel, muted) => {
        if (channel === 'all') {
          sound.setSystemSuspended(muted);
        } else if (channel === 'sfx') {
          this.settings.sfx = !muted;
          sound.setMuted(muted);
          this.ui.setMutedIcon(muted);
          this.ui.renderSettings(this.settings);
        } else if (channel === 'music') {
          this.settings.music = !muted;
          sound.setMusicEnabled(!muted);
          this.ui.setMusicIcon(!muted);
          this.ui.renderSettings(this.settings);
        }
      },
      onCloudLoaded: (cloud) => {
        if (!cloud || typeof cloud !== 'object') return;
        const cloudStars = Object.values(cloud.stars || {}).reduce((s, v) => s + (Number(v) || 0), 0);
        const localStars = Object.values(this.campaign.stars || {}).reduce((s, v) => s + (Number(v) || 0), 0);
        if (cloudStars >= localStars || (cloud.unlockedMax || 1) > (this.campaign.unlockedMax || 1)) {
          this.campaign = { ...this.campaign, ...cloud };
          try { localStorage.setItem(CAMPAIGN_SAVE_KEY, JSON.stringify(this.campaign)); } catch {}
          if (this.state && (this.state.phase === 'menu' || this.state.phase === 'map')) {
            this.initPersistentState();
            this.ui.renderMainMenu(this.campaign);
            this.ui.renderCampaignMap(this.state, this.campaign, this.selectedLevelId);
          }
        }
      }
    });
    ads.signalGameReady();

    requestAnimationFrame((t) => this.loop(t));
  }

  // =========================================================================
  // SETTINGS PERSISTENCE & MAIN MENU FLOW
  // =========================================================================
  loadSettings() {
    const def = { music: true, sfx: true, volume: 72, screenShake: true };
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      return {
        music: typeof parsed.music === 'boolean' ? parsed.music : def.music,
        sfx: typeof parsed.sfx === 'boolean' ? parsed.sfx : def.sfx,
        volume: Number.isFinite(Number(parsed.volume))
          ? Math.max(0, Math.min(100, Math.round(Number(parsed.volume))))
          : def.volume,
        screenShake: typeof parsed.screenShake === 'boolean' ? parsed.screenShake : def.screenShake
      };
    } catch {
      return def;
    }
  }

  saveSettings() {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {}
  }

  applySettings(allowAudioInit = true) {
    sound.setMasterVolume(this.settings.volume / 100);
    sound.setMuted(!this.settings.sfx);
    if (allowAudioInit) {
      sound.setMusicEnabled(this.settings.music);
      ads.syncSoundToggle('sfx', this.settings.sfx);
      ads.syncSoundToggle('music', this.settings.music);
    } else {
      sound.musicEnabled = this.settings.music;
    }
    this.ui.setMutedIcon(!this.settings.sfx);
    this.ui.setMusicIcon(this.settings.music);
  }

  openMainMenu() {
    if (this.isTutorialLevel) {
      this.isTutorialLevel = false;
      this.initPersistentState();
    } else {
      this.saveCampaignProgress();
    }
    this.state.phase = 'menu';
    this.cancelSelection();
    sound.setSlowMotion(false);
    this.ui.setSlowMotionUI(false);
    this.ui.setPauseVisible(false);
    this.ui.setTestPanelOpen(false);
    this.ui.hideCampaignMap();
    this.ui.hideDefeat();
    this.ui.hideVictory();
    this.ui.closeArmory();
    this.ui.closeSettings();
    this.ui.closeSpriteModal();
    this.tutorial.active = false;
    this.ui.renderTutorial(this.tutorial);
    this.syncMusicMode();
    this.ui.showMainMenu(this.campaign);
  }

  continueFromMainMenu() {
    sound.ensureContext();
    sound.playRotateClick();
    const alreadyDidTutorial = (() => {
      try { return localStorage.getItem(TUTORIAL_STORAGE_KEY) === '1'; } catch { return false; }
    })();
    const hasProgress = Object.keys(this.campaign.stars || {}).length > 0 || this.campaign.unlockedMax > 1;
    if (!alreadyDidTutorial && !hasProgress) {
      this.startTutorialLevel();
      return;
    }
    this.selectedLevelId = Math.min(CAMPAIGN_LEVELS.length, this.campaign.unlockedMax);
    this.playSelectedCampaignLevel();
  }

  openArmoryFromMenu() {
    sound.ensureContext();
    sound.playRotateClick();
    this.armorySource = 'menu';
    this.ui.setArmoryTab('gems');
    this.ui.openArmory(this.state, 0, 'Готово');
  }

  openSettings() {
    sound.ensureContext();
    sound.playRotateClick();
    this.ui.openSettings(this.settings);
  }

  handleSettingChange(key, value) {
    sound.ensureContext();
    if (key === 'music') {
      this.settings.music = !this.settings.music;
      this.applySettings(true);
      this.saveSettings();
      this.ui.renderSettings(this.settings);
      sound.playRotateClick();
    } else if (key === 'sfx') {
      this.settings.sfx = !this.settings.sfx;
      this.applySettings(true);
      this.saveSettings();
      this.ui.renderSettings(this.settings);
      if (this.settings.sfx) sound.playRotateClick();
    } else if (key === 'screenShake') {
      this.settings.screenShake = !this.settings.screenShake;
      this.saveSettings();
      this.ui.renderSettings(this.settings);
      sound.playRotateClick();
    } else if (key === 'volume') {
      this.settings.volume = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
      this.applySettings(true);
      this.saveSettings();
      this.ui.renderSettings(this.settings);
    } else if (key === 'resetTutorial') {
      try { localStorage.removeItem(TUTORIAL_STORAGE_KEY); } catch {}
      sound.playRotateClick();
    } else if (key === 'resetCampaign') {
      try { localStorage.removeItem(CAMPAIGN_SAVE_KEY); } catch {}
      this.campaign = this.createDefaultCampaignSave();
      this.selectedLevelId = 1;
      const prevPhase = this.state.phase;
      this.initPersistentState();
      this.state.phase = prevPhase;
      this.ui.renderMainMenu(this.campaign);
      this.ui.renderCampaignMap(this.state, this.campaign, this.selectedLevelId);
      sound.playRotateClick();
    }
  }

  // =========================================================================
  // CAMPAIGN PERSISTENCE & ADVENTURE MAP FLOW
  // =========================================================================
  createDefaultCampaignSave() {
    return {
      unlockedMax: 1,
      stars: {},
      gold: 0,
      dust: 0,
      equippedGems: DEFAULT_EQUIPPED_GEMS.slice(),
      unlockedGems: { fire: true, dome: true, goblin: true },
      gemLevels: {
        fire: 1, lightning: 1, poison: 1,
        dome: 1, frost: 1, stone: 1,
        goblin: 1, light: 1, wind: 1
      },
      upgrades: {
        rune_fire: 1,
        rune_dome: 1,
        rune_support: 1,
        tower_reinforce: 0,
        tower_spikes: 0,
        tower_crossbow: 0
      },
      deckCounts: { cross: 0, splitter: 0, accumulator: 0 }
    };
  }

  loadCampaignSave() {
    const def = this.createDefaultCampaignSave();
    try {
      const raw = localStorage.getItem(CAMPAIGN_SAVE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      return {
        ...def,
        ...parsed,
        unlockedMax: Math.max(1, Math.min(CAMPAIGN_LEVELS.length, Number(parsed.unlockedMax) || 1)),
        stars: parsed.stars && typeof parsed.stars === 'object' ? parsed.stars : {},
        equippedGems: Array.isArray(parsed.equippedGems) && parsed.equippedGems.length === 3
          ? parsed.equippedGems.slice() : def.equippedGems,
        unlockedGems: { ...def.unlockedGems, ...(parsed.unlockedGems || {}) },
        gemLevels: { ...def.gemLevels, ...(parsed.gemLevels || {}) },
        upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) },
        deckCounts: { ...def.deckCounts, ...(parsed.deckCounts || {}) }
      };
    } catch {
      return def;
    }
  }

  saveCampaignProgress() {
    if (!this.state || this.isTutorialLevel) return;
    this.campaign.gold = this.state.gold;
    this.campaign.dust = this.state.dust;
    this.campaign.equippedGems = this.state.equippedGems.slice();
    this.campaign.unlockedGems = { ...this.state.unlockedGems };
    this.campaign.gemLevels = { ...this.state.gemLevels };
    this.campaign.upgrades = { ...this.state.upgrades };
    this.campaign.deckCounts = { ...this.state.deckCounts };
    try {
      localStorage.setItem(CAMPAIGN_SAVE_KEY, JSON.stringify(this.campaign));
    } catch {}
    ads.syncSave(this.campaign);
    this.ui.updateArmoryUpgradeBadges(this.hasAffordableArmoryUpgrade());
  }

  hasAffordableArmoryUpgrade() {
    if (!this.state) return false;
    const gold = this.state.gold || 0;
    const dust = this.state.dust || 0;
    const unlocked = this.state.unlockedGems || {};
    const levels = this.state.gemLevels || {};
    for (const def of Object.values(GEM_DEFS)) {
      if (!unlocked[def.id]) {
        if (dust >= def.unlockCost) return true;
      } else {
        const lvl = levels[def.id] || 1;
        if (lvl < GEM_MAX_LEVEL && dust >= (GEM_UPGRADE_COSTS[lvl] || 999)) return true;
      }
    }
    for (const tab of ['tower', 'forge']) {
      for (const item of (SHOP_CATALOG[tab] || [])) {
        const curLvl = tab === 'forge'
          ? (this.state.deckCounts[item.tileType] || 0)
          : (this.state.upgrades[item.id] || 0);
        if (curLvl >= item.maxLevel) continue;
        const cost = item.baseCost + curLvl * item.costStep;
        const bal = item.currency === 'dust' ? dust : gold;
        if (bal >= cost) return true;
      }
    }
    return false;
  }

  initPersistentState() {
    const maxHp = 120 + (this.campaign.upgrades.tower_reinforce || 0) * 25;
    this.renderer.setBiome(getCampaignLevel(this.selectedLevelId).biome);
    this.state = {
      phase: 'map',
      stage: this.selectedLevelId,
      waveIndex: 0,
      gateHp: maxHp,
      maxGateHp: maxHp,
      shieldHp: 0,
      shieldMaxHp: 0,
      shieldTimer: 0,
      shieldTier: 1,
      stoneWallHp: 0,
      stoneWallMaxHp: 0,
      stoneWallSpikes: 0,
      stoneWallTimer: 0,
      boardGuardTimer: 0,
      nextChainBonus: 0,
      gold: this.campaign.gold,
      dust: this.campaign.dust,
      score: 0,
      shakeCooldown: 0,
      crossbowTimer: 1.5,
      equippedGems: this.campaign.equippedGems.slice(),
      unlockedGems: { ...this.campaign.unlockedGems },
      gemLevels: { ...this.campaign.gemLevels },
      upgrades: { ...this.campaign.upgrades },
      deckCounts: { ...this.campaign.deckCounts },
      stats: { kills: 0, casts: 0, maxChain: 0 }
    };
    this.initEmptyGrid();
    this.tray = [];
    for (let i = 0; i < 3; i++) this.tray.push(this.drawTileFromDeck());
    this.thief = { active: false, slotIdx: -1, timer: 0, duration: 6.5, hits: 0, nextSpawnTimer: 26.0 };
    this.ui.updateThiefUI(this.thief);
    this.ui.updateInventory(this.state);
    this.ui.updateStats(this.state);
    this.ui.updateShakeCooldown(0, SHAKE_COOLDOWN_SEC);
    this.ui.updateArmoryUpgradeBadges(this.hasAffordableArmoryUpgrade());
  }

  openCampaignMap() {
    if (this.isTutorialLevel) {
      this.isTutorialLevel = false;
      this.initPersistentState();
    } else {
      this.saveCampaignProgress();
    }
    this.state.phase = 'map';
    this.cancelSelection();
    sound.setSlowMotion(false);
    this.ui.setSlowMotionUI(false);
    this.ui.setPauseVisible(false);
    this.ui.setTestPanelOpen(false);
    this.ui.hideMainMenu();
    this.ui.closeSettings();
    this.ui.hideDefeat();
    this.ui.hideVictory();
    this.ui.closeArmory();
    this.ui.closeSpriteModal();
    this.tutorial.active = false;
    this.ui.renderTutorial(this.tutorial);
    this.syncMusicMode();
    this.ui.showCampaignMap(this.state, this.campaign, this.selectedLevelId);
  }

  selectCampaignLevel(levelId) {
    this.selectedLevelId = Math.max(1, Math.min(CAMPAIGN_LEVELS.length, levelId));
    sound.playRotateClick();
    this.ui.renderCampaignMap(this.state, this.campaign, this.selectedLevelId);
  }

  playSelectedCampaignLevel() {
    if (this.selectedLevelId > this.campaign.unlockedMax) return;
    this.startCampaignLevel(this.selectedLevelId, false);
  }

  startTutorialLevel() {
    sound.ensureContext();
    sound.playRotateClick();
    // Save current campaign progress first so tutorial never touches it
    if (!this.isTutorialLevel) this.saveCampaignProgress();

    this.isTutorialLevel = true;
    this.armorySource = 'battle';
    this.renderer.setBiome(TUTORIAL_LEVEL.biome);
    this.enemies = [];
    this.allies = [];
    this.ballista = null;
    this.stormClouds = [];
    this.poisonZones = [];
    this.blizzardTimer = 0;
    this.renderer.clearVfx();
    this.ui.hideMainMenu();
    this.ui.closeSettings();
    this.ui.hideCampaignMap();
    this.ui.hideDefeat();
    this.ui.hideVictory();
    this.ui.closeArmory();
    this.ui.closeSpriteModal();
    this.ui.setPauseVisible(false);

    // Clean sandbox state with starter gems & base tower (campaign save stays untouched)
    this.state.phase = 'playing';
    this.state.stage = 0;
    this.state.waveIndex = 0;
    this.state.maxGateHp = 120;
    this.state.gateHp = 120;
    this.state.shieldHp = 0;
    this.state.shieldMaxHp = 0;
    this.state.shieldTimer = 0;
    this.state.shieldTier = 0;
    this.state.stoneWallHp = 0;
    this.state.stoneWallMaxHp = 0;
    this.state.stoneWallTimer = 0;
    this.state.stoneWallTier = 0;
    this.state.boardGuardTimer = 0;
    this.state.nextChainBonus = 0;
    this.state.score = 0;
    this.state.shakeCooldown = 0;
    this.state.equippedGems = DEFAULT_EQUIPPED_GEMS.slice();
    this.state.gemLevels = { fire: 1, dome: 1, goblin: 1 };
    this.state.upgrades = {
      rune_fire: 1,
      rune_dome: 1,
      rune_support: 1,
      tower_reinforce: 0,
      tower_spikes: 0,
      tower_crossbow: 0
    };
    this.state.deckCounts = { cross: 0, splitter: 0, accumulator: 0 };
    this.state.stats = { kills: 0, casts: 0, maxChain: 0 };

    this.waveStarted = false;
    this.thief = { active: false, slotIdx: -1, timer: 0, duration: 6.5, hits: 0, nextSpawnTimer: 999 };
    this.ui.updateThiefUI(this.thief);
    this.ui.updateInventory(this.state);
    this.ui.updateStats(this.state);
    this.ui.updateShakeCooldown(0, SHAKE_COOLDOWN_SEC);
    this.renderer.resize();

    this.startInteractiveTutorial();
  }

  startCampaignLevel(levelId, withTutorial = false) {
    this.isTutorialLevel = false;
    this.reviveUsedThisLevel = false;
    this.doubleGemsUsed = false;
    this.lastVictoryGems = 0;
    const lvl = getCampaignLevel(levelId);
    this.selectedLevelId = lvl.id;
    this.armorySource = 'battle';
    this.renderer.setBiome(lvl.biome);
    this.enemies = [];
    this.allies = [];
    this.ballista = null;
    this.stormClouds = [];
    this.poisonZones = [];
    this.blizzardTimer = 0;
    this.renderer.clearVfx();
    this.ui.hideMainMenu();
    this.ui.closeSettings();
    this.ui.hideCampaignMap();
    this.ui.hideDefeat();
    this.ui.hideVictory();
    this.ui.closeArmory();
    this.ui.closeSpriteModal();
    this.ui.setPauseVisible(false);

    const maxHp = 120 + (this.state.upgrades.tower_reinforce || 0) * 25;
    this.state.phase = 'playing';
    this.state.stage = lvl.id;
    this.state.waveIndex = 0;
    this.state.maxGateHp = maxHp;
    this.state.gateHp = maxHp;
    this.state.shieldHp = 0;
    this.state.shieldMaxHp = 0;
    this.state.shieldTimer = 0;
    this.state.stoneWallHp = 0;
    this.state.stoneWallMaxHp = 0;
    this.state.stoneWallTimer = 0;
    this.state.stoneWallTier = 1;
    this.state.boardGuardTimer = 0;
    this.state.nextChainBonus = 0;
    this.state.score = 0;
    this.state.shakeCooldown = 0;
    this.state.stats = { kills: 0, casts: 0, maxChain: 0 };

    this.initEmptyGrid();
    this.tray = [];
    for (let i = 0; i < 3; i++) this.tray.push(this.drawTileFromDeck());
    this.selectedTrayIdx = -1;
    this.draggingTrayIdx = -1;
    this.hoverCell = null;

    this.thief = { active: false, slotIdx: -1, timer: 0, duration: 6.5, hits: 0, nextSpawnTimer: 26.0 };
    this.ui.updateThiefUI(this.thief);
    this.ui.updateInventory(this.state);
    this.ui.updateStats(this.state);
    this.ui.updateShakeCooldown(0, SHAKE_COOLDOWN_SEC);
    this.renderer.resize();

    if (withTutorial) {
      this.startInteractiveTutorial();
    } else {
      this.tutorial.active = false;
      this.ui.renderTutorial(this.tutorial);
      this.refreshTrayUI();
      this.startWave(lvl.id, 0);
    }
  }

  openArmoryFromMap(tab = 'gems') {
    this.armorySource = 'map';
    this.ui.setArmoryTab(tab);
    this.ui.openArmory(this.state, 0, 'Готово');
  }

  openArmoryFromVictory() {
    this.ui.hideVictory();
    this.armorySource = 'victory';
    this.ui.setArmoryTab('gems');
    const hasNext = this.state.stage < CAMPAIGN_LEVELS.length;
    this.ui.openArmory(this.state, 0, hasNext ? 'Дальше' : 'На карту');
  }

  startNextCampaignLevel() {
    this.saveCampaignProgress();
    this.ui.hideVictory();
    this.ui.closeArmory();
    if (this.state.stage < CAMPAIGN_LEVELS.length) {
      this.startCampaignLevel(this.state.stage + 1, false);
    } else {
      this.openCampaignMap();
    }
  }

  closeArmoryModal() {
    this.saveCampaignProgress();
    this.ui.closeArmory();
    if (this.armorySource === 'menu') {
      this.ui.renderMainMenu(this.campaign);
    } else if (this.armorySource === 'map') {
      this.ui.renderCampaignMap(this.state, this.campaign, this.selectedLevelId);
    } else if (this.armorySource === 'victory') {
      this.ui.el.victoryModal.classList.remove('hidden');
      this.ui.pushModalFocus(this.ui.el.victoryModal, this.ui.el.btnVicNext);
    }
  }

  handleArmoryContinue() {
    this.saveCampaignProgress();
    this.ui.closeArmory();
    if (this.armorySource === 'menu') {
      this.ui.renderMainMenu(this.campaign);
      return;
    }
    if (this.armorySource === 'map') {
      this.ui.renderCampaignMap(this.state, this.campaign, this.selectedLevelId);
      return;
    }
    if (this.state.stage < CAMPAIGN_LEVELS.length) {
      this.startCampaignLevel(this.state.stage + 1, false);
    } else {
      this.openCampaignMap();
    }
  }

  completeCampaignLevel() {
    if (this.isTutorialLevel) {
      try { localStorage.setItem(TUTORIAL_STORAGE_KEY, '1'); } catch {}
      sound.playUpgradeFanfare();
      this.tutorial.active = false;
      this.ui.renderTutorial(this.tutorial);
      this.isTutorialLevel = false;
      this.initPersistentState();
      this.openCampaignMap();
      return;
    }

    const lvl = getCampaignLevel(this.state.stage);
    this.state.phase = 'victory';
    this.cancelSelection();
    sound.setSlowMotion(false);
    this.ui.setSlowMotionUI(false);
    this.syncMusicMode();
    this.wizard.state = 'cheer';
    this.wizard.timer = 3.0;

    const hpRatio = Math.max(0, Math.min(1, this.state.gateHp / Math.max(1, this.state.maxGateHp)));
    const earnedStars = hpRatio >= 0.85 ? 3 : hpRatio >= 0.45 ? 2 : 1;
    const prevStars = this.campaign.stars[lvl.id] || 0;
    const firstClear = prevStars === 0;
    const newStarDiff = Math.max(0, earnedStars - prevStars);
    const gemsEarned = firstClear
      ? lvl.gemReward + earnedStars * 10
      : Math.max(15, Math.round(lvl.gemReward * 0.4) + newStarDiff * 10);

    this.state.dust += gemsEarned;
    this.state.score += gemsEarned * 10 + earnedStars * 150;
    this.campaign.stars[lvl.id] = Math.max(prevStars, earnedStars);
    if (lvl.id < CAMPAIGN_LEVELS.length) {
      this.campaign.unlockedMax = Math.max(this.campaign.unlockedMax, lvl.id + 1);
      this.selectedLevelId = Math.min(CAMPAIGN_LEVELS.length, lvl.id + 1);
    }
    this.lastVictoryGems = gemsEarned;
    this.doubleGemsUsed = false;
    this.saveCampaignProgress();

    sound.playUpgradeFanfare();
    this.ui.updateStats(this.state);
    this.ui.showVictory({
      levelId: lvl.id,
      stars: earnedStars,
      hpPct: hpRatio,
      gemsEarned,
      score: this.state.score,
      hasNext: lvl.id < CAMPAIGN_LEVELS.length,
      canDoubleGems: !this.isTutorialLevel && gemsEarned > 0 && ads.isRewardedAvailable()
    });
  }

  async handleReviveWithAd() {
    if (this.reviveUsedThisLevel || this.isTutorialLevel || this.state.phase !== 'defeat') return;
    if (this.ui.el.btnReviveAd) this.ui.el.btnReviveAd.disabled = true;
    const granted = await ads.showRewarded('revive_gate');
    if (!granted) {
      if (this.ui.el.btnReviveAd) this.ui.el.btnReviveAd.disabled = false;
      return;
    }
    this.reviveUsedThisLevel = true;
    this.state.gateHp = Math.min(this.state.maxGateHp, Math.round(this.state.maxGateHp * 0.6));
    // Knock back enemies near the gate so player gets breathing room
    for (const e of this.enemies) {
      if (e.x > 340) {
        e.x = Math.max(180, e.x - 165);
        e.knockbackVel = -180;
        e.stunTimer = Math.max(e.stunTimer || 0, 1.2);
      }
    }
    this.ui.hideDefeat();
    this.state.phase = 'playing';
    this.syncMusicMode();
    sound.playUpgradeFanfare();
    this.renderer.spawnBurst(GATE_HIT_X, GROUND_Y - 36, '#ffe082', 18, 170, 5, 160);
    this.renderer.spawnPopup(GATE_HIT_X - 30, GROUND_Y - 76, `+${this.state.gateHp} HP`, '#78eb8c', 20);
    this.ui.updateStats(this.state);
  }

  async handleDoubleGemsWithAd() {
    if (this.doubleGemsUsed || this.lastVictoryGems <= 0) return;
    if (this.ui.el.btnDoubleGemsAd) this.ui.el.btnDoubleGemsAd.disabled = true;
    const granted = await ads.showRewarded('double_gems');
    if (!granted) {
      if (this.ui.el.btnDoubleGemsAd) this.ui.el.btnDoubleGemsAd.disabled = false;
      return;
    }
    this.doubleGemsUsed = true;
    this.state.dust += this.lastVictoryGems;
    this.saveCampaignProgress();
    sound.playUpgradeFanfare();
    this.ui.updateStats(this.state);
    if (this.ui.el.vicGems) {
      this.ui.el.vicGems.textContent = `+${this.lastVictoryGems * 2}`;
    }
    if (this.ui.el.btnDoubleGemsAd) {
      this.ui.el.btnDoubleGemsAd.classList.add('hidden');
    }
  }

  handleCampaignTestAction(action) {
    sound.ensureContext();
    if (action === 'resources') {
      this.state.gold += 200;
      this.state.dust += 120;
      this.saveCampaignProgress();
      sound.playCoin();
      this.ui.updateStats(this.state);
      this.ui.renderCampaignMap(this.state, this.campaign, this.selectedLevelId);
    } else if (action === 'unlock_all') {
      this.campaign.unlockedMax = CAMPAIGN_LEVELS.length;
      for (let i = 1; i < CAMPAIGN_LEVELS.length; i++) {
        if (!this.campaign.stars[i]) this.campaign.stars[i] = 3;
      }
      this.saveCampaignProgress();
      sound.playUpgradeFanfare();
      this.ui.renderCampaignMap(this.state, this.campaign, this.selectedLevelId);
    } else if (action === 'reset_campaign') {
      try { localStorage.removeItem(CAMPAIGN_SAVE_KEY); } catch {}
      this.campaign = this.createDefaultCampaignSave();
      this.selectedLevelId = 1;
      this.initPersistentState();
      this.ui.renderCampaignMap(this.state, this.campaign, this.selectedLevelId);
    }
  }

  // =========================================================================
  // GAME STATE & ONBOARDING TUTORIAL
  // =========================================================================
  resetGame(withTutorial = false) {
    this.enemies = [];
    this.allies = [];
    this.ballista = null;
    this.stormClouds = [];
    this.poisonZones = [];
    this.blizzardTimer = 0;
    this.renderer.clearVfx();
    this.ui.hideDefeat();
    this.ui.closeArmory();
    this.ui.setPauseVisible(false);

    this.state = {
      phase: 'playing',
      stage: 1,
      waveIndex: 0,
      gateHp: 120,
      maxGateHp: 120,
      shieldHp: 0,
      shieldMaxHp: 0,
      shieldTimer: 0,
      shieldTier: 1,
      stoneWallHp: 0,
      stoneWallMaxHp: 0,
      stoneWallSpikes: 0,
      stoneWallTimer: 0,
      boardGuardTimer: 0,
      nextChainBonus: 0,
      gold: 0,
      dust: 0,
      score: 0,
      shakeCooldown: 0,
      crossbowTimer: 1.5,
      equippedGems: DEFAULT_EQUIPPED_GEMS.slice(),
      unlockedGems: {
        fire: true,
        dome: true,
        goblin: true
      },
      gemLevels: {
        fire: 1,
        lightning: 1,
        poison: 1,
        dome: 1,
        frost: 1,
        stone: 1,
        goblin: 1,
        light: 1,
        wind: 1
      },
      upgrades: {
        rune_fire: 1,
        rune_dome: 1,
        rune_support: 1,
        tower_reinforce: 0,
        tower_spikes: 0,
        tower_crossbow: 0
      },
      deckCounts: {
        cross: 0,
        splitter: 0,
        accumulator: 0
      },
      stats: {
        kills: 0,
        casts: 0,
        maxChain: 0
      }
    };

    this.initEmptyGrid();
    this.tray = [];
    for (let i = 0; i < 3; i++) this.tray.push(this.drawTileFromDeck());
    this.selectedTrayIdx = -1;
    this.draggingTrayIdx = -1;
    this.hoverCell = null;

    this.thief = {
      active: false,
      slotIdx: -1,
      timer: 0,
      duration: 6.5,
      hits: 0,
      nextSpawnTimer: 26.0
    };
    this.ui.updateThiefUI(this.thief);
    this.ui.updateInventory(this.state);
    this.ui.updateStats(this.state);
    this.ui.updateShakeCooldown(0, SHAKE_COOLDOWN_SEC);

    if (withTutorial) {
      this.startInteractiveTutorial();
    } else {
      this.tutorial.active = false;
      this.ui.renderTutorial(this.tutorial);
      this.refreshTrayUI();
      this.startWave(1, 0);
    }
  }

  initEmptyGrid() {
    this.grid = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      this.grid[r] = [];
      for (let c = 0; c < GRID_COLS; c++) {
        this.grid[r][c] = {
          tile: null,
          scorchedTimer: 0,
          frozenTimer: 0,
          slamAnim: 0,
          rotAnim: 0,
          rotTarget: 0
        };
      }
    }
  }

  startInteractiveTutorial() {
    if (this.state.phase === 'shop' || this.state.phase === 'defeat') return;
    if (this.state.phase === 'paused') this.togglePause();

    this.tutorial.active = true;
    this.tutorial.step = 0;

    // Pre-lay 4 straight conduits along row 2 ([0,2]..[3,2]) so rotating + placing slot 0 at [4,2] casts Dome immediately!
    this.initEmptyGrid();
    for (let c = 0; c <= 3; c++) {
      this.grid[2][c].tile = { type: 'straight', rot: 0 };
      this.grid[2][c].rotAnim = 0;
      this.grid[2][c].rotTarget = 0;
    }

    // Slot 0 gets a vertical straight tile (rot=1) so step 2 teaches rotation!
    this.tray[0] = { type: 'straight', rot: 1 };
    this.selectedTrayIdx = -1;
    this.draggingTrayIdx = -1;
    this.hoverCell = null;

    this.waveConfig = getWaveConfig(this.state.stage, this.state.waveIndex);
    this.ui.updateWaveRoster(this.waveConfig);
    this.ui.renderTutorial(this.tutorial);
    this.refreshTrayUI();
    this.syncMusicMode();
  }

  advanceTutorialTo(nextStep) {
    if (!this.tutorial.active) return;
    if (nextStep > this.tutorial.step) {
      this.tutorial.step = nextStep;
      this.ui.renderTutorial(this.tutorial);
      this.refreshTrayUI();
    }
  }

  finishTutorial() {
    if (!this.tutorial.active) return;
    this.tutorial.active = false;
    try { localStorage.setItem(TUTORIAL_STORAGE_KEY, '1'); } catch {}
    this.ui.renderTutorial(this.tutorial);
    this.refreshTrayUI();

    if (this.isTutorialLevel) {
      this.isTutorialLevel = false;
      this.initPersistentState();
      this.openCampaignMap();
      return;
    }

    if (!this.waveStarted) {
      this.startWave(1, 0);
    } else {
      this.syncMusicMode();
    }
  }

  syncMusicMode() {
    ads.setGameplayState(this.state && this.state.phase === 'playing');
    if (this.state.phase === 'paused' || this.state.phase === 'defeat') {
      sound.setMusicMode('paused');
    } else if (this.state.phase === 'menu' || this.state.phase === 'shop' || this.state.phase === 'map' || this.state.phase === 'victory' || (this.tutorial.active && !this.waveStarted)) {
      sound.setMusicMode('calm');
    } else {
      sound.setMusicMode('battle');
    }
  }

  handleTestAction(action) {
    sound.ensureContext();
    if (action === 'resources') {
      this.state.gold += 200;
      this.state.dust += 120;
      sound.playCoin();
      this.ui.updateStats(this.state);
      this.renderer.spawnPopup(360, 460, '+200 зол. · +120 самоцв.', '#ffd95e', 18);
    } else if (action === 'heal') {
      this.state.gateHp = this.state.maxGateHp;
      sound.playHammerRepair();
      this.ui.updateStats(this.state);
      this.renderer.spawnPopup(GATE_HIT_X + 20, GROUND_Y - 60, 'Ворота восстановлены', '#7bf062', 18);
    } else if (action === 'special_tiles') {
      this.state.deckCounts.cross = Math.max(1, this.state.deckCounts.cross);
      this.state.deckCounts.splitter = Math.max(1, this.state.deckCounts.splitter);
      this.state.deckCounts.accumulator = Math.max(1, this.state.deckCounts.accumulator);
      this.tray = [
        { type: 'cross', rot: 0 },
        { type: 'splitter', rot: 0 },
        { type: 'accumulator', rot: 0 }
      ];
      this.selectedTrayIdx = -1;
      this.ui.updateDragGhost(false, null, 0, 0);
      sound.playUpgradeFanfare();
      this.ui.updateInventory(this.state);
      this.refreshTrayUI();
    } else if (action === 'armory') {
      this.ui.setTestPanelOpen(false);
      if (this.tutorial.active) this.finishTutorial();
      this.armorySource = 'battle';
      this.openStageArmory();
    } else if (action === 'open_map') {
      this.openCampaignMap();
    } else if (action === 'unlock_all_levels') {
      this.campaign.unlockedMax = CAMPAIGN_LEVELS.length;
      for (let i = 1; i < CAMPAIGN_LEVELS.length; i++) {
        if (!this.campaign.stars[i]) this.campaign.stars[i] = 3;
      }
      this.saveCampaignProgress();
      sound.playUpgradeFanfare();
      this.renderer.spawnPopup(360, 460, 'Открыты все 10 уровней', '#ffe28a', 18);
    } else if (action === 'sprite_sheet') {
      this.ui.setTestPanelOpen(false);
      this.ui.openSpriteModal();
    } else if (action === 'cast_any_t1' || action === 'cast_any_t2' || action === 'cast_any_t3') {
      const { gemId, level } = this.ui.getTestGemChoice();
      const def = GEM_DEFS[gemId] || GEM_DEFS.fire;
      const prevLvl = this.state.gemLevels[gemId] || 1;
      this.state.gemLevels[gemId] = level;
      const effLen = action === 'cast_any_t3' ? 9 : action === 'cast_any_t2' ? 7 : 5;
      this.castRuneSpell({ slotIndex: 1, gemId, gemDef: def, runeId: gemId, runeLabel: def.boardLabel, effectiveLength: effLen, powerScale: 1.0 });
      this.state.gemLevels[gemId] = prevLvl;
    } else if (action === 'cast_fire' || action === 'cast_slot_0') {
      const gemId = this.state.equippedGems[0] || 'fire';
      const def = GEM_DEFS[gemId];
      this.castRuneSpell({ slotIndex: 0, gemId, gemDef: def, runeId: gemId, runeLabel: def.boardLabel, effectiveLength: 9, powerScale: 1.0 });
    } else if (action === 'cast_dome' || action === 'cast_slot_1') {
      const gemId = this.state.equippedGems[1] || 'dome';
      const def = GEM_DEFS[gemId];
      this.castRuneSpell({ slotIndex: 1, gemId, gemDef: def, runeId: gemId, runeLabel: def.boardLabel, effectiveLength: 9, powerScale: 1.0 });
    } else if (action === 'cast_support' || action === 'cast_slot_2') {
      const gemId = this.state.equippedGems[2] || 'goblin';
      const def = GEM_DEFS[gemId];
      this.castRuneSpell({ slotIndex: 2, gemId, gemDef: def, runeId: gemId, runeLabel: def.boardLabel, effectiveLength: 9, powerScale: 1.0 });
    } else if (action === 'spawn_ram') {
      if (this.tutorial.active) this.finishTutorial();
      this.spawnEnemy('battering_ram', 1);
    } else if (action === 'spawn_dragon') {
      if (this.tutorial.active) this.finishTutorial();
      this.spawnEnemy('dragon', 1);
    } else if (action === 'spawn_ice') {
      if (this.tutorial.active) this.finishTutorial();
      this.spawnEnemy('ice_mage', 1);
    } else if (action === 'spawn_thief') {
      if (this.tutorial.active) this.finishTutorial();
      this.thief.active = true;
      this.thief.slotIdx = Math.floor(Math.random() * 3);
      this.thief.timer = this.thief.duration;
      this.thief.hits = 0;
      sound.playGoblinSupport(1);
      this.refreshTrayUI();
      this.ui.updateThiefUI(this.thief);
    } else if (action === 'next_wave') {
      if (this.tutorial.active) this.finishTutorial();
      this.enemies = [];
      if (this.state.waveIndex < 2) {
        this.startWave(this.state.stage, this.state.waveIndex + 1);
      } else {
        this.ui.setTestPanelOpen(false);
        this.completeCampaignLevel();
      }
    } else if (action === 'defeat') {
      this.ui.setTestPanelOpen(false);
      this.state.gateHp = 0;
      this.ui.updateStats(this.state);
      this.triggerDefeat();
    }
  }

  drawTileFromDeck() {
    const pool = [];
    for (let i = 0; i < 4; i++) pool.push('straight');
    for (let i = 0; i < 6; i++) pool.push('curve');
    for (let i = 0; i < this.state.deckCounts.cross; i++) pool.push('cross');
    for (let i = 0; i < this.state.deckCounts.splitter; i++) pool.push('splitter');
    for (let i = 0; i < this.state.deckCounts.accumulator; i++) pool.push('accumulator');

    let type = pool[Math.floor(Math.random() * pool.length)];
    // Avoid dealing 3 identical tile types simultaneously in the tray
    if (this.tray && this.tray.length >= 2) {
      const sameCount = this.tray.filter(t => t && t.type === type).length;
      if (sameCount >= 2) {
        const alt = pool.filter(t => t !== type);
        if (alt.length > 0) type = alt[Math.floor(Math.random() * alt.length)];
      }
    }
    const rot = Math.floor(Math.random() * 4);
    return { type, rot };
  }

  startWave(stage, waveIndex) {
    this.waveStarted = true;
    this.state.stage = stage;
    this.state.waveIndex = waveIndex;
    this.waveConfig = getWaveConfig(stage, waveIndex);
    this.waveElapsed = 0;
    this.spawnCursor = 0;
    this.waveClearedWait = 0;

    this.ui.updateStats(this.state);
    this.ui.updateWaveRoster(this.waveConfig);
    this.ui.showWaveBanner(stage, waveIndex + 1);

    // Advance tutorial narrative steps automatically on Waves 2 & 3 of the tutorial pre-level
    if (this.isTutorialLevel && this.tutorial.active) {
      if (waveIndex === 1) this.advanceTutorialTo(4);
      else if (waveIndex === 2) this.advanceTutorialTo(5);
    }
    this.syncMusicMode();
    sound.playWaveHorn();
  }

  startNextStage() {
    this.ui.closeArmory();
    this.ballista = null;
    this.state.phase = 'playing';
    this.startWave(this.state.stage + 1, 0);
  }

  togglePause() {
    if (this.state.phase !== 'playing' && this.state.phase !== 'paused') return;
    if (this.state.phase === 'playing') {
      this.state.phase = 'paused';
      this.ui.setPauseVisible(true);
      sound.setSlowMotion(false);
    } else if (this.state.phase === 'paused') {
      this.state.phase = 'playing';
      this.ui.setPauseVisible(false);
    }
    this.syncMusicMode();
  }

  refreshTrayUI() {
    const tutSlot = this.tutorial.active && this.tutorial.step === 0 ? 0 : -1;
    this.ui.renderTray(
      this.tray,
      this.selectedTrayIdx,
      this.isPointerDragging ? this.draggingTrayIdx : -1,
      this.thief.active ? this.thief.slotIdx : -1,
      tutSlot
    );
  }

  // =========================================================================
  // INPUT: 2D DRAG-AND-DROP + CLICK-TO-SELECT/PLACE + ROTATION
  // =========================================================================
  bindInputEvents() {
    const centerStage = document.getElementById('center-stage');
    centerStage.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.state.phase === 'playing') this.rotateActiveTile();
    });

    centerStage.addEventListener('wheel', (e) => {
      if (this.state.phase !== 'playing') return;
      if (this.getActiveTrayIndex() !== -1) {
        e.preventDefault();
        this.rotateActiveTile();
      }
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM') {
        const muted = sound.toggleMute();
        this.settings.sfx = !muted;
        this.saveSettings();
        this.ui.setMutedIcon(muted);
        this.ui.renderSettings(this.settings);
        return;
      }
      if (e.code === 'Escape') {
        if (!this.ui.el.spriteModal.classList.contains('hidden')) {
          this.ui.closeSpriteModal();
          return;
        }
        if (!this.ui.el.settingsModal.classList.contains('hidden')) {
          this.ui.closeSettings();
          return;
        }
        if (!this.ui.el.testPanel.classList.contains('hidden')) {
          this.ui.setTestPanelOpen(false);
          return;
        }
        if (!this.ui.el.campTestMenu.classList.contains('hidden')) {
          this.ui.el.campTestMenu.classList.add('hidden');
          return;
        }
        if (!this.ui.el.armoryModal.classList.contains('hidden') && (this.armorySource === 'menu' || this.armorySource === 'map')) {
          this.handleArmoryContinue();
          return;
        }
        if (this.state.phase === 'paused') {
          this.togglePause();
          return;
        }
        if (this.state.phase === 'playing') {
          this.cancelSelection();
        }
        return;
      }
      if (e.code === 'Space') {
        const modalOpen = !this.ui.el.settingsModal.classList.contains('hidden')
          || !this.ui.el.spriteModal.classList.contains('hidden');
        if (!modalOpen && (this.state.phase === 'playing' || this.state.phase === 'paused')) {
          e.preventDefault();
          this.togglePause();
        }
        return;
      }
      if (this.state.phase !== 'playing') return;

      if (e.code === 'KeyR') {
        e.preventDefault();
        this.rotateActiveTile();
      } else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') {
        this.selectOrRotateTraySlot(Number(e.code.slice(-1)) - 1);
      }
    });

    // Second finger tap anywhere while holding/dragging a tile rotates it 90° on the fly
    window.addEventListener('pointerdown', (e) => {
      if (this.state.phase !== 'playing') return;
      if (this.draggingTrayIdx !== -1 && this.dragPointerId !== null && e.pointerId !== this.dragPointerId) {
        e.preventDefault();
        e.stopPropagation();
        this.selectedTrayIdx = this.draggingTrayIdx;
        if (!this.isPointerDragging) {
          this.isPointerDragging = true;
          this.setDraggingVisualState(true);
          if (this.tutorial.active && this.tutorial.step === 0) this.advanceTutorialTo(1);
        }
        this.rotateActiveTile();
      }
    }, { capture: true });

    this.ui.el.traySlots.forEach((slotEl, idx) => {
      slotEl.addEventListener('pointerdown', (e) => {
        if (this.state.phase !== 'playing') return;
        this.lastPointerClient = { x: e.clientX, y: e.clientY };
        this.lastPointerType = e.pointerType || 'mouse';
        if (e.button === 2) {
          e.preventDefault();
          if (this.tray[idx]) {
            this.selectedTrayIdx = idx;
            this.rotateActiveTile();
          }
          return;
        }
        if (!this.tray[idx]) return;
        sound.ensureContext();
        e.preventDefault();
        this.draggingTrayIdx = idx;
        this.dragPointerId = e.pointerId;
        this.isPointerDragging = false;
        this.dragStartClient = { x: e.clientX, y: e.clientY };
        try {
          slotEl.setPointerCapture(e.pointerId);
        } catch {}
      });
    });

    window.addEventListener('pointermove', (e) => {
      if (this.state.phase !== 'playing') return;
      if (this.draggingTrayIdx !== -1 && this.dragPointerId !== null && e.pointerId !== this.dragPointerId) return;
      this.lastPointerClient = { x: e.clientX, y: e.clientY };
      this.lastPointerType = e.pointerType || 'mouse';

      if (this.draggingTrayIdx !== -1) {
        const dx = e.clientX - this.dragStartClient.x;
        const dy = e.clientY - this.dragStartClient.y;
        const threshold = this.lastPointerType === 'touch' ? 4 : 8;
        if (!this.isPointerDragging && Math.hypot(dx, dy) > threshold) {
          this.isPointerDragging = true;
          this.selectedTrayIdx = this.draggingTrayIdx;
          this.setDraggingVisualState(true);
          if (this.tutorial.active && this.tutorial.step === 0) this.advanceTutorialTo(1);
          this.refreshTrayUI();
        }
      }

      const activeIdx = this.getActiveTrayIndex();
      if (activeIdx !== -1) {
        const pt = this.isPointerDragging
          ? this.getDragPoint(e.clientX, e.clientY, this.lastPointerType)
          : { x: e.clientX, y: e.clientY };
        const hit = this.renderer.hitTestBoardCell(pt.x, pt.y);
        const changed = (!hit && this.hoverCell) || (hit && (!this.hoverCell || hit.col !== this.hoverCell.col || hit.row !== this.hoverCell.row));
        this.hoverCell = hit;
        if (changed && hit) sound.playHoverTick();
        this.syncFloatingGhost();
      } else {
        this.hoverCell = null;
        this.ui.updateDragGhost(false, null, 0, 0);
        if (this.lastPointerType !== 'touch') {
          const sockIdx = this.renderer.hitTestGemSocket(e.clientX, e.clientY);
          if (sockIdx >= 0) {
            const gid = this.state.equippedGems[sockIdx] || DEFAULT_EQUIPPED_GEMS[sockIdx];
            const gLvl = this.state.gemLevels[gid] || 1;
            this.ui.showGemTooltip(gid, gLvl, e.clientX, e.clientY);
          } else {
            this.ui.hideGemTooltip();
          }
        }
      }
    });

    const finishDragCancel = () => {
      if (this.draggingTrayIdx === -1) return;
      this.draggingTrayIdx = -1;
      this.dragPointerId = null;
      this.isPointerDragging = false;
      this.selectedTrayIdx = -1;
      this.hoverCell = null;
      this.setDraggingVisualState(false);
      this.ui.updateDragGhost(false, null, 0, 0);
      this.refreshTrayUI();
    };

    window.addEventListener('pointercancel', (e) => {
      if (this.dragPointerId !== null && e.pointerId !== this.dragPointerId) return;
      finishDragCancel();
    });

    window.addEventListener('pointerup', (e) => {
      if (this.state.phase !== 'playing') {
        finishDragCancel();
        return;
      }

      if (this.draggingTrayIdx !== -1 && (this.dragPointerId === null || e.pointerId === this.dragPointerId)) {
        const slotIdx = this.draggingTrayIdx;
        const wasDragging = this.isPointerDragging;
        const pointerType = e.pointerType || this.lastPointerType || 'mouse';
        this.draggingTrayIdx = -1;
        this.dragPointerId = null;
        this.isPointerDragging = false;
        this.setDraggingVisualState(false);

        if (wasDragging) {
          const pt = this.getDragPoint(e.clientX, e.clientY, pointerType);
          const hit = this.renderer.hitTestBoardCell(pt.x, pt.y);
          if (hit && this.canPlaceAt(hit.col, hit.row)) {
            this.placeTrayTileAt(slotIdx, hit.col, hit.row);
          } else {
            this.selectedTrayIdx = -1;
            this.hoverCell = null;
            this.ui.updateDragGhost(false, null, 0, 0);
            this.refreshTrayUI();
          }
        } else {
          this.selectOrRotateTraySlot(slotIdx);
        }
      }
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state.phase !== 'playing') return;
      if (this.draggingTrayIdx !== -1) return;
      sound.ensureContext();
      if (e.button === 2) {
        e.preventDefault();
        this.rotateActiveTile();
        return;
      }
      if (this.selectedTrayIdx !== -1 && this.tray[this.selectedTrayIdx]) {
        const hit = this.renderer.hitTestBoardCell(e.clientX, e.clientY);
        if (hit && this.canPlaceAt(hit.col, hit.row)) {
          this.placeTrayTileAt(this.selectedTrayIdx, hit.col, hit.row);
        }
      }
    });
  }

  getDragPoint(clientX, clientY, pointerType) {
    if (pointerType === 'touch') {
      return { x: clientX, y: clientY - 48 };
    }
    return { x: clientX, y: clientY };
  }

  setDraggingVisualState(active) {
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('is-dragging-tile', !!active);
    }
  }

  getActiveTrayIndex() {
    if (this.draggingTrayIdx !== -1 && this.isPointerDragging) return this.draggingTrayIdx;
    return this.selectedTrayIdx;
  }

  syncFloatingGhost() {
    const activeIdx = this.getActiveTrayIndex();
    const tile = activeIdx !== -1 ? this.tray[activeIdx] : null;
    if (!tile) {
      this.ui.updateDragGhost(false, null, 0, 0);
      return;
    }
    const isTouchDrag = this.isPointerDragging && this.lastPointerType === 'touch';
    if (this.hoverCell && !isTouchDrag) {
      this.ui.updateDragGhost(false, null, 0, 0);
      return;
    }
    const slotEl = this.ui.el.traySlots[activeIdx];
    const rect = slotEl ? slotEl.getBoundingClientRect() : null;
    if (this.isPointerDragging && this.lastPointerClient) {
      const pt = this.getDragPoint(this.lastPointerClient.x, this.lastPointerClient.y, this.lastPointerType);
      this.ui.updateDragGhost(true, tile, pt.x, pt.y, isTouchDrag);
      return;
    }
    // When click-selected: if cursor is still over the selected slot (or on touch/keyboard),
    // float the lifted tile cleanly above the empty slot; once moved elsewhere, follow cursor!
    if (rect) {
      const p = this.lastPointerClient;
      const overSlot = !p || this.lastPointerType === 'touch' || (
        p.x >= rect.left - 14 && p.x <= rect.right + 14 &&
        p.y >= rect.top - 14 && p.y <= rect.bottom + 14
      );
      if (overSlot) {
        this.ui.updateDragGhost(true, tile, rect.left + rect.width / 2, rect.top - 16, false);
        return;
      }
    }
    if (this.lastPointerClient) {
      this.ui.updateDragGhost(true, tile, this.lastPointerClient.x, this.lastPointerClient.y, false);
    }
  }

  selectOrRotateTraySlot(idx) {
    if (!this.tray[idx]) return;
    if (this.selectedTrayIdx === idx) {
      this.rotateActiveTile();
    } else {
      this.selectedTrayIdx = idx;
      this.ghostRotTarget = this.tray[idx].rot * (Math.PI / 2);
      this.ghostRotAnim = this.ghostRotTarget;
      sound.playHoverTick();
      if (this.tutorial.active && this.tutorial.step === 0) this.advanceTutorialTo(1);
      this.refreshTrayUI();
      this.syncFloatingGhost();
    }
  }

  rotateActiveTile() {
    const idx = this.getActiveTrayIndex();
    if (idx === -1 || !this.tray[idx]) return;
    this.tray[idx].rot = (this.tray[idx].rot + 1) % 4;
    this.ghostRotTarget = this.tray[idx].rot * (Math.PI / 2);
    this.ghostScaleSpring = 1.15;
    sound.playRotateClick();
    if (this.tutorial.active && this.tutorial.step === 1) this.advanceTutorialTo(2);
    this.refreshTrayUI();
    this.syncFloatingGhost();
    this.ui.pulseTrayRotation(idx);
  }

  cancelSelection() {
    this.selectedTrayIdx = -1;
    this.draggingTrayIdx = -1;
    this.dragPointerId = null;
    this.isPointerDragging = false;
    this.hoverCell = null;
    this.setDraggingVisualState(false);
    this.ui.updateDragGhost(false, null, 0, 0);
    this.refreshTrayUI();
  }

  canPlaceAt(col, row) {
    const cell = this.grid[row]?.[col];
    return !!cell && !cell.tile && cell.scorchedTimer <= 0;
  }

  // =========================================================================
  // TILE PLACEMENT, BOARD SHAKE & CIRCUIT RESOLUTION
  // =========================================================================
  placeTrayTileAt(slotIdx, col, row) {
    const tileData = this.tray[slotIdx];
    if (!tileData || !this.canPlaceAt(col, row)) return;

    const cell = this.grid[row][col];
    cell.tile = { type: tileData.type, rot: tileData.rot };
    const rad = tileData.rot * (Math.PI / 2);
    cell.rotAnim = rad;
    cell.rotTarget = rad;
    cell.slamAnim = 1.0;

    sound.playStonePlace();
    const pos = this.renderer.getCellCenter(col, row);
    this.renderer.spawnBurst(pos.x, pos.y, '#c9bda7', 7, 90, 4, 240);

    this.tray[slotIdx] = this.drawTileFromDeck();
    this.selectedTrayIdx = -1;
    this.hoverCell = null;
    this.ui.updateDragGhost(false, null, 0, 0);
    this.refreshTrayUI();

    this.checkAndResolveCircuits();
  }

  triggerBoardShake() {
    if (this.state.phase !== 'playing' || this.state.shakeCooldown > 0) return;

    let clearedAny = false;
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const cell = this.grid[r][c];
        if (cell.tile && cell.frozenTimer <= 0) {
          const p = this.renderer.getCellCenter(c, r);
          this.renderer.spawnTileShatter(p.x, p.y, '#b3a792', 6);
          cell.tile = null;
          clearedAny = true;
        }
      }
    }

    this.state.shakeCooldown = SHAKE_COOLDOWN_SEC;
    this.boardShakeTimer = 0.4;
    this.cameraShake = Math.max(this.cameraShake, 9);
    sound.playBoardShake();
    this.ui.updateShakeCooldown(this.state.shakeCooldown, SHAKE_COOLDOWN_SEC);

    if (clearedAny) {
      this.renderer.spawnPopup(360, 610, 'Доска очищена', '#b8f0ff', 18);
    }
    if (this.tutorial.active && this.tutorial.step === 3) {
      this.finishTutorial();
    }
  }

  checkAndResolveCircuits() {
    const evalRes = evaluateBoard(this.grid, null, this.state.equippedGems, this.state.nextChainBonus);
    if (evalRes.circuits.length === 0) return;

    if (this.state.nextChainBonus > 0) {
      this.state.nextChainBonus = 0;
    }

    const maxL = Math.max(...evalRes.circuits.map(c => c.effectiveLength));
    sound.playManaZap(maxL);

    for (const circuit of evalRes.circuits) {
      const gemDef = circuit.gemDef || GEM_DEFS[circuit.gemId || circuit.runeId] || GEM_DEFS.fire;
      const sockPos = SOCKET_POS[circuit.slotIndex] || SOCKET_POS[0];
      const waypoints = [{ x: CRYSTAL_POS.x + 24, y: CRYSTAL_POS.y }];
      for (const step of circuit.cells) {
        waypoints.push(this.renderer.getCellCenter(step.col, step.row));
      }
      waypoints.push({ x: sockPos.x, y: sockPos.y });

      this.renderer.spawnCircuitBolt(waypoints, gemDef.hex, () => {
        this.castRuneSpell(circuit);
      });
    }

    // Shatter ONLY circuit tiles (leave dead-ends & frozen tiles intact)
    for (const key of evalRes.allCircuitKeys) {
      const [cStr, rStr] = key.split(',');
      const c = Number(cStr);
      const r = Number(rStr);
      const cell = this.grid[r][c];
      if (cell.tile && cell.frozenTimer <= 0) {
        const p = this.renderer.getCellCenter(c, r);
        const col = (cell.tile.type === 'cross' || cell.tile.type === 'splitter') ? '#d49d3b' : '#b3a792';
        this.renderer.spawnTileShatter(p.x, p.y, col, 8);
        cell.tile = null;
      }
    }

    if (evalRes.circuits.length >= 2) {
      this.renderer.spawnPopup(360, 590, 'Двойные чары', '#fff0a8', 22);
    } else {
      const c = evalRes.circuits[0];
      const tier = getTierInfo(c.effectiveLength);
      this.renderer.spawnPopup(360, 590, `Цепь ×${c.effectiveLength} · ${tier.label}`, '#fff0a8', 21);
    }

    if (this.tutorial.active && this.tutorial.step < 3) {
      this.advanceTutorialTo(3);
      if (this.isTutorialLevel && !this.waveStarted) {
        this.startWave(0, 0);
      }
    }
  }

  // =========================================================================
  // SPELLS (ALL 9 ELEMENTAL GEMS)
  // =========================================================================
  castRuneSpell(circuit) {
    if (this.state.phase === 'defeat') return;

    const L = circuit.effectiveLength;
    const tier = getTierInfo(L).tier;
    const scale = circuit.powerScale || 1.0;
    let gemId = circuit.gemId || circuit.runeId || 'fire';
    if (gemId === 'support') gemId = 'goblin';
    const gemDef = GEM_DEFS[gemId] || GEM_DEFS.fire;
    const lvl = this.state.gemLevels[gemId] || 1;
    const mult = (1 + (lvl - 1) * 0.25) * scale;

    this.state.stats.casts += 1;
    if (L > this.state.stats.maxChain) this.state.stats.maxChain = L;
    this.state.score += L * 15;

    this.wizard.state = 'cast';
    this.wizard.timer = 0.65;
    const staffPos = { x: 562, y: 158 };
    this.renderer.spawnBurst(staffPos.x, staffPos.y, gemDef.hex, 10, 110, 5, 40);

    // ==================== 1. FIRE RUBY ====================
    if (gemId === 'fire') {
      const targetEnemy = this.getFrontmostEnemy();
      const targetPos = targetEnemy ? this.getEnemyCenter(targetEnemy) : { x: 260, y: GROUND_Y - 24 };

      if (tier === 1) {
        const dmg = Math.round(55 * mult);
        this.renderer.spawnProjectile({
          type: 'fireball',
          start: staffPos,
          target: targetPos,
          speed: 560,
          onImpact: (pos) => {
            sound.playFireExplosion(1);
            this.renderer.spawnBurst(pos.x, pos.y, '#ff8c24', 16, 160, 6, 200);
            const hit = targetEnemy && targetEnemy.hp > 0 ? targetEnemy : this.getFrontmostEnemy();
            if (hit) this.damageEnemy(hit, dmg, 18, false);
          }
        });
      } else if (tier === 2) {
        const dmg = Math.round(115 * mult);
        this.renderer.spawnProjectile({
          type: 'explosive',
          start: staffPos,
          target: targetPos,
          speed: 500,
          onImpact: (pos) => {
            sound.playFireExplosion(2);
            this.cameraShake = Math.max(this.cameraShake, 10);
            this.renderer.spawnBurst(pos.x, pos.y, '#ff621a', 24, 210, 7, 220);
            this.renderer.spawnShockwave(pos.x, GROUND_Y + 2, '#ff8c26', 95, 0.42);
            this.damageEnemiesInRadius(pos.x, 96, dmg, 34, true);
          }
        });
      } else {
        const dmg = Math.round(280 * mult);
        const burnDps = Math.round(24 * mult);
        const meteorTarget = { x: targetPos.x, y: GROUND_Y - 6 };
        const meteorStart = { x: targetPos.x - 160, y: -40 };
        this.renderer.spawnProjectile({
          type: 'meteor',
          start: meteorStart,
          target: meteorTarget,
          speed: 720,
          onImpact: (pos) => {
            sound.playFireExplosion(3);
            this.hitstopTimer = 0.045;
            this.cameraShake = Math.max(this.cameraShake, 18);
            this.renderer.spawnBurst(pos.x, pos.y, '#ff4d14', 34, 280, 8, 250);
            this.renderer.spawnShockwave(pos.x, GROUND_Y + 2, '#ff4514', 135, 0.52);
            this.damageEnemiesInRadius(pos.x, 132, dmg, 54, true, true);
            this.renderer.spawnScorchedPatch(pos.x, 4.0, burnDps, (bx, br, tickDmg) => {
              this.damageEnemiesInRadius(bx, br, Math.round(tickDmg), 0, false, true);
            });
          }
        });
      }

    // ==================== 2. LIGHTNING TOPAZ ====================
    } else if (gemId === 'lightning') {
      sound.playLightningZap(tier);
      const alive = this.enemies.filter(e => e.hp > 0);
      // Prioritize flying dragons & frontmost threats
      alive.sort((a, b) => (b.def.flying ? 1 : 0) - (a.def.flying ? 1 : 0) || b.x - a.x);

      if (tier === 1 || tier === 2) {
        const maxTargets = tier === 2 ? 4 : 2;
        const baseDmg = tier === 2 ? 78 : 42;
        const stunDur = tier === 2 ? 0.45 : 0.35;
        const picked = alive.slice(0, maxTargets);
        let prevPt = staffPos;
        for (const e of picked) {
          const ep = this.getEnemyCenter(e);
          this.renderer.spawnLightningArc(prevPt, ep, '#ffe64d', 0.32);
          this.renderer.spawnBurst(ep.x, ep.y, '#fff27a', 10, 150, 4, 80);
          const hitDmg = Math.round(baseDmg * mult * (e.def.flying ? 1.4 : 1.0));
          e.stunTimer = Math.max(e.stunTimer, stunDur);
          this.damageEnemy(e, hitDmg, 8, e.def.flying);
          prevPt = ep;
        }
        if (picked.length === 0) {
          this.renderer.spawnLightningArc(staffPos, { x: 280, y: GROUND_Y - 12 }, '#ffe64d', 0.28);
        }
        if (tier === 2) this.cameraShake = Math.max(this.cameraShake, 7);
      } else {
        // Tier 3: Storm Cloud hovering above battlefield firing 6 bolts over 3.5s + thaws 1 frozen tile
        const strikeDmg = Math.round(85 * mult);
        this.stormClouds.push({
          x: 270,
          y: 66,
          life: 3.6,
          maxLife: 3.6,
          strikesLeft: 6,
          strikeTimer: 0.12,
          dmg: strikeDmg
        });
        this.cameraShake = Math.max(this.cameraShake, 12);
        this.renderer.spawnPopup(270, 96, 'Грозовая туча', '#ffe64d', 20);
        // Unfreeze 1 frozen tile if present
        this.cleanseBoardCells(1, true);
      }

    // ==================== 3. POISON AMETHYST ====================
    } else if (gemId === 'poison') {
      const targetEnemy = this.getFrontmostEnemy();
      const targetPos = targetEnemy ? this.getEnemyCenter(targetEnemy) : { x: 300, y: GROUND_Y - 20 };

      if (tier === 1) {
        const hitDmg = Math.round(25 * mult);
        const dps = Math.round(18 * mult);
        this.renderer.spawnProjectile({
          type: 'poison_flask',
          start: staffPos,
          target: targetPos,
          speed: 520,
          onImpact: (pos) => {
            sound.playPoisonSplash(1);
            this.renderer.spawnBurst(pos.x, pos.y, '#b64eff', 16, 150, 5, 190);
            this.renderer.spawnBurst(pos.x, pos.y, '#98f538', 10, 120, 4, 150);
            const hit = targetEnemy && targetEnemy.hp > 0 ? targetEnemy : this.getFrontmostEnemy();
            if (hit) {
              hit.poisonTimer = Math.max(hit.poisonTimer, 4.0);
              hit.poisonDps = Math.max(hit.poisonDps, dps);
              this.damageEnemy(hit, hitDmg, 8, false);
            }
          }
        });
      } else if (tier === 2) {
        const dps = Math.round(26 * mult);
        const groundTarget = this.getFrontmostEnemy(true);
        const puddleX = groundTarget ? groundTarget.x : targetPos.x;
        this.renderer.spawnProjectile({
          type: 'poison_flask',
          start: staffPos,
          target: { x: puddleX, y: GROUND_Y - 6 },
          speed: 490,
          onImpact: (pos) => {
            sound.playPoisonSplash(2);
            this.renderer.spawnBurst(pos.x, pos.y, '#a842e6', 22, 180, 6, 200);
            this.renderer.spawnShockwave(pos.x, GROUND_Y + 2, '#9ef038', 108, 0.45);
            this.poisonZones.push({
              x: pos.x,
              radius: 110,
              life: 5.0,
              maxLife: 5.0,
              dps,
              tickAcc: 0.1
            });
            this.renderer.spawnPopup(pos.x, GROUND_Y - 46, 'Кислотная лужа', '#c4ff5e', 18);
          }
        });
      } else {
        // Tier 3: Venom Mist infecting ALL enemies + death poison explosion
        sound.playPoisonSplash(3);
        const dps = Math.round(36 * mult);
        const explodeDmg = Math.round(65 * mult);
        this.cameraShake = Math.max(this.cameraShake, 10);
        this.renderer.spawnShockwave(290, GROUND_Y, '#b64eff', 260, 0.65);
        for (let bx = 76; bx <= 490; bx += 82) {
          this.renderer.spawnSpriteBurst(bx, GROUND_Y - 38 - (bx % 24), 'poisonCloud', 108, 1.05);
          this.renderer.spawnBurst(bx, GROUND_Y - 22, '#a842e6', 6, 110, 5, 50);
          this.renderer.spawnBurst(bx, GROUND_Y - 16, '#98f538', 5, 90, 4, 35);
        }
        for (const e of this.enemies) {
          if (e.hp > 0) {
            e.poisonTimer = Math.max(e.poisonTimer, 6.0);
            e.poisonDps = Math.max(e.poisonDps, dps);
            e.poisonExplodeDmg = Math.max(e.poisonExplodeDmg, explodeDmg);
          }
        }
        this.renderer.spawnPopup(300, GROUND_Y - 82, 'Ядовитый туман', '#d18cff', 21);
      }

    // ==================== 4. DOME SAPPHIRE ====================
    } else if (gemId === 'dome') {
      const baseHp = tier === 3 ? 520 : tier === 2 ? 270 : 110;
      const baseDur = tier === 3 ? 11 : tier === 2 ? 7 : 4;
      const shHp = Math.round(baseHp * mult);
      const shDur = baseDur * (1 + (lvl - 1) * 0.25);

      const hadShield = this.state.shieldHp > 0 && this.state.shieldTimer > 0;
      this.state.shieldHp = Math.max(this.state.shieldHp, shHp);
      this.state.shieldMaxHp = Math.max(this.state.shieldMaxHp, shHp);
      this.state.shieldTimer = Math.max(this.state.shieldTimer, shDur);
      this.state.shieldTier = hadShield ? Math.max(this.state.shieldTier, tier) : tier;

      sound.playShieldChime(tier);
      const label = tier === 3 ? `Бастион +${shHp}` : tier === 2 ? `Ледяной щит +${shHp}` : `Купол +${shHp}`;
      this.renderer.spawnPopup(TOWER_X - 64, GROUND_Y - 120, label, '#94ebff', 19);

    // ==================== 5. FROST AQUAMARINE ====================
    } else if (gemId === 'frost') {
      sound.playFrostCast(tier);
      if (tier === 1) {
        const dmg = Math.round(20 * mult);
        this.renderer.spawnShockwave(GATE_HIT_X - 18, GROUND_Y - 10, '#62ebff', 180, 0.48);
        this.renderer.spawnBurst(GATE_HIT_X - 40, GROUND_Y - 26, '#8ff4ff', 18, 170, 5, 90);
        for (const e of this.enemies.slice()) {
          if (e.hp > 0 && !e.def.flying && e.x >= GATE_HIT_X - 200) {
            e.slowTimer = Math.max(e.slowTimer, 4.0);
            this.damageEnemy(e, dmg, 10, false);
          }
        }
        this.renderer.spawnPopup(GATE_HIT_X - 70, GROUND_Y - 80, 'Морозная волна', '#8ef4ff', 18);
      } else if (tier === 2) {
        const dmg = Math.round(45 * mult);
        const minorShield = Math.round(90 * mult);
        const hadShield = this.state.shieldHp > 0 && this.state.shieldTimer > 0;
        this.state.shieldHp = Math.max(this.state.shieldHp, minorShield);
        this.state.shieldMaxHp = Math.max(this.state.shieldMaxHp, minorShield);
        this.state.shieldTimer = Math.max(this.state.shieldTimer, 5.0);
        this.state.shieldTier = hadShield ? Math.max(this.state.shieldTier, 2) : 2;

        const closest = this.enemies.filter(e => e.hp > 0).sort((a, b) => b.x - a.x).slice(0, 3);
        for (const e of closest) {
          const ep = this.getEnemyCenter(e);
          e.freezeTimer = Math.max(e.freezeTimer, 2.8);
          e.slowTimer = Math.max(e.slowTimer, 4.5);
          this.renderer.spawnSpriteBurst(ep.x, ep.y, 'frostBurst', 72, 0.4);
          this.damageEnemy(e, dmg, 0, false);
        }
        this.renderer.spawnPopup(GATE_HIT_X - 80, GROUND_Y - 100, `Лёд ×${closest.length} · щит +${minorShield}`, '#8ef4ff', 18);
      } else {
        // Tier 3: Blizzard freezing ALL enemies including Dragon & Ice Mage
        const dmg = Math.round(95 * mult);
        this.blizzardTimer = 5.0;
        this.cameraShake = Math.max(this.cameraShake, 11);
        for (const e of this.enemies.slice()) {
          if (e.hp > 0) {
            const ep = this.getEnemyCenter(e);
            e.freezeTimer = Math.max(e.freezeTimer, 3.0);
            e.slowTimer = Math.max(e.slowTimer, 6.0);
            this.renderer.spawnSpriteBurst(ep.x, ep.y, 'frostBurst', 84, 0.48);
            this.damageEnemy(e, dmg, 12, true);
          }
        }
        this.renderer.spawnPopup(300, 120, 'Буран', '#b5f8ff', 24);
      }

    // ==================== 6. STONE AMBER ====================
    } else if (gemId === 'stone') {
      sound.playStoneWall(tier);
      const wallHp = Math.round((tier === 3 ? 360 : tier === 2 ? 190 : 85) * mult);
      const spikes = Math.round((tier === 3 ? 40 : tier === 2 ? 28 : 22) * mult);
      const wallDur = tier === 3 ? 16 : tier === 2 ? 12 : 9;

      this.state.stoneWallHp = Math.max(this.state.stoneWallHp, wallHp);
      this.state.stoneWallMaxHp = Math.max(this.state.stoneWallMaxHp, wallHp);
      this.state.stoneWallSpikes = Math.max(this.state.stoneWallSpikes, spikes);
      this.state.stoneWallTimer = Math.max(this.state.stoneWallTimer, wallDur);
      this.state.stoneWallTier = Math.max(this.state.stoneWallTier || 1, tier);

      const wallX = this.getStoneWallX();
      // Physically shove any ground melee enemy already past the new barricade back in front of its spikes
      const wallFrontX = wallX - 48;
      for (const e of this.enemies) {
        if (e.hp > 0 && !e.def.flying && e.type !== 'ice_mage' && e.x > wallFrontX) {
          e.x = wallFrontX;
          e.knockbackVel = Math.max(e.knockbackVel, 90);
        }
      }

      this.renderer.spawnBurst(wallX, GROUND_Y - 22, '#c48a46', 18, 160, 6, 320);
      this.renderer.spawnShockwave(wallX, GROUND_Y + 2, '#d99848', 96, 0.38);

      if (tier === 2) {
        this.state.boardGuardTimer = Math.max(this.state.boardGuardTimer, 6.0);
        this.cameraShake = Math.max(this.cameraShake, 9);
        this.renderer.spawnPopup(wallX, GROUND_Y - 106, `Вал ${wallHp} · Броня доски`, '#f5bc62', 18);
      } else if (tier === 3) {
        const quakeDmg = Math.round(110 * mult);
        this.state.boardGuardTimer = Math.max(this.state.boardGuardTimer, 8.0);
        this.hitstopTimer = 0.04;
        this.cameraShake = Math.max(this.cameraShake, 18);
        this.renderer.spawnShockwave(340, GROUND_Y + 2, '#d4862a', 240, 0.55);
        for (const e of this.enemies.slice()) {
          if (e.hp > 0 && !e.def.flying) {
            const ep = this.getEnemyCenter(e);
            this.renderer.spawnBurst(ep.x, GROUND_Y - 8, '#b57b3d', 8, 140, 5, 300);
            this.damageEnemy(e, quakeDmg, 110, true);
          }
        }
        this.renderer.spawnPopup(wallX, GROUND_Y - 116, `Землетрясение · Стена ${wallHp}`, '#ffc86e', 19);
      } else {
        this.cameraShake = Math.max(this.cameraShake, 6);
        this.renderer.spawnPopup(wallX, GROUND_Y - 98, `Кам. стена ${wallHp}`, '#f5bc62', 18);
      }

    // ==================== 7. GOBLIN EMERALD ====================
    } else if (gemId === 'goblin') {
      const bonusRepair = (lvl - 1) * 8;
      const baseHeal = tier === 3 ? 60 : tier === 2 ? 25 : 15;
      const healAmt = Math.round((baseHeal + bonusRepair) * scale);

      sound.playGoblinSupport(tier);
      this.healGate(healAmt);

      if (tier === 1) {
        this.spawnAllyGoblin('worker', 2.8, Math.round(20 * mult), 4);
      } else if (tier === 2) {
        this.spawnAllyGoblin('warrior', 5.5, Math.round(18 * mult), -4);
        this.spawnAllyGoblin('warrior', 5.5, Math.round(18 * mult), 10);
      } else {
        this.spawnAllyGoblin('warrior', 6.0, Math.round(24 * mult), -5);
        this.spawnAllyGoblin('warrior', 6.0, Math.round(24 * mult), 11);
        this.deployMiniBallista(Math.round(14 * mult), 6.0);
      }

    // ==================== 8. LIGHT OPAL ====================
    } else if (gemId === 'light') {
      sound.playLightHeal(tier);
      const baseHeal = tier === 3 ? 110 : tier === 2 ? 55 : 30;
      const healAmt = Math.round(baseHeal * mult);
      this.healGate(healAmt);
      this.renderer.spawnLightPillar(GATE_HIT_X + 18, GROUND_Y, tier >= 3 ? 96 : tier === 2 ? 66 : 44, 0.72);

      const cleansed = this.cleanseBoardCells(tier === 1 ? 1 : 25, false);
      if (cleansed > 0) {
        this.renderer.spawnPopup(360, 560, `Доска очищена (${cleansed})`, '#fff3ba', 18);
      }

      if (tier === 2) {
        const closest = this.enemies.filter(e => e.hp > 0).sort((a, b) => b.x - a.x).slice(0, 3);
        for (const e of closest) {
          e.blindTimer = Math.max(e.blindTimer, 2.0);
          const ep = this.getEnemyCenter(e);
          this.renderer.spawnBurst(ep.x, ep.y, '#fff2b0', 8, 100, 4, 40);
        }
      } else if (tier === 3) {
        this.renderer.spawnLightPillar(300, GROUND_Y, 170, 0.9);
        for (const e of this.enemies) {
          if (e.hp > 0) {
            e.blindTimer = Math.max(e.blindTimer, 3.0);
            e.goldMarkTimer = Math.max(e.goldMarkTimer, 6.0);
          }
        }
        this.renderer.spawnPopup(300, 128, 'Солнечный столп · ×2 золота', '#ffe98a', 20);
      }

    // ==================== 9. WIND JADE ====================
    } else if (gemId === 'wind') {
      sound.playWindGust(tier);
      const dmg = Math.round((tier === 3 ? 110 : tier === 2 ? 45 : 20) * mult);
      const pushDist = tier === 3 ? 210 : tier === 2 ? 120 : 85;
      this.renderer.spawnWindWave(GATE_HIT_X - 20, tier >= 3 ? 540 : tier === 2 ? 480 : 280, tier);

      for (const e of this.enemies.slice()) {
        if (e.hp <= 0) continue;
        if (tier === 1 && e.x < GATE_HIT_X - 270) continue;
        e.x = Math.max(18, e.x - pushDist * (e.def.flying ? 0.72 : 1.0));
        e.atRange = false;
        this.damageEnemy(e, dmg, 16, tier === 3);
      }

      if (tier === 1) {
        this.state.shakeCooldown = Math.max(0, this.state.shakeCooldown - 3.0);
        this.ui.updateShakeCooldown(this.state.shakeCooldown, SHAKE_COOLDOWN_SEC);
        this.renderer.spawnPopup(GATE_HIT_X - 90, GROUND_Y - 82, 'Порыв · -3с лотка', '#6ef5cd', 18);
      } else if (tier === 2) {
        this.state.shakeCooldown = 0;
        this.ui.updateShakeCooldown(0, SHAKE_COOLDOWN_SEC);
        this.renderer.spawnPopup(320, GROUND_Y - 96, 'Вихрь · Встряхнуть готово', '#6ef5cd', 19);
      } else {
        this.state.shakeCooldown = 0;
        this.ui.updateShakeCooldown(0, SHAKE_COOLDOWN_SEC);
        this.state.nextChainBonus = 2;
        this.cameraShake = Math.max(this.cameraShake, 11);
        this.renderer.spawnPopup(320, 128, 'Ураган · след. цепь +2', '#8affdd', 21);
      }
    }

    this.ui.updateStats(this.state);
  }

  cleanseBoardCells(maxCount = 25, frozenOnly = false) {
    let cleared = 0;
    for (let r = 0; r < GRID_ROWS && cleared < maxCount; r++) {
      for (let c = 0; c < GRID_COLS && cleared < maxCount; c++) {
        const cell = this.grid[r][c];
        const hitFrozen = cell.frozenTimer > 0;
        const hitScorch = !frozenOnly && cell.scorchedTimer > 0;
        if (hitFrozen || hitScorch) {
          cell.frozenTimer = 0;
          if (!frozenOnly) cell.scorchedTimer = 0;
          const p = this.renderer.getCellCenter(c, r);
          this.renderer.spawnBurst(p.x, p.y, '#fff0a8', 12, 130, 5, 60);
          cleared++;
        }
      }
    }
    return cleared;
  }

  healGate(amount) {
    this.state.gateHp = Math.min(this.state.maxGateHp, this.state.gateHp + amount);
    sound.playHammerRepair();
    this.renderer.spawnBurst(GATE_HIT_X + 20, GROUND_Y - 34, '#7bf062', 12, 120, 5, 110);
    this.renderer.spawnPopup(GATE_HIT_X + 20, GROUND_Y - 58, `+${amount} HP`, '#7bf062', 19);
  }

  spawnAllyGoblin(role, duration, dmg, yOff = 0) {
    this.allies.push({
      role,
      x: GATE_HIT_X - 4,
      yOff,
      life: duration,
      dmg,
      atkTimer: 0.3,
      hasKnocked: false,
      animTime: Math.random() * 4,
      stepDustAcc: Math.random() * 0.28,
      animState: 'walk',
      strikeTimer: 0,
      hurtTimer: 0
    });
  }

  deployMiniBallista(boltDmg, duration = 6.0) {
    const bx = 514;
    if (this.ballista) {
      this.ballista.x = bx;
      this.ballista.dmg = Math.max(this.ballista.dmg, boltDmg);
      this.ballista.life = Math.max(this.ballista.life, duration);
      this.ballista.maxLife = Math.max(this.ballista.maxLife, duration);
      return;
    }
    this.ballista = { x: bx, dmg: boltDmg, fireTimer: 0.45, life: duration, maxLife: duration };
    this.renderer.spawnPopup(bx, 286, 'Баллиста', '#8cf57a', 18);
  }

  // =========================================================================
  // ENEMIES, COMBAT & BOARD INTERFERENCE
  // =========================================================================
  spawnEnemy(type, hpScale = 1) {
    const def = ENEMY_DEFS[type];
    const maxHp = Math.round(def.hp * hpScale);
    this.enemies.push({
      type,
      def,
      x: -36,
      yOff: def.flying ? 0 : (Math.random() - 0.5) * 18,
      hp: maxHp,
      maxHp,
      speed: def.speed,
      attackTimer: def.attackInterval * 0.6,
      hitFlashTimer: 0,
      hurtTimer: 0,
      attackStrikeTimer: 0,
      slowTimer: 0,
      freezeTimer: 0,
      stunTimer: 0,
      blindTimer: 0,
      goldMarkTimer: 0,
      poisonTimer: 0,
      poisonDps: 0,
      poisonTickAcc: 0,
      poisonExplodeDmg: 0,
      knockbackVel: 0,
      animTime: Math.random() * 4,
      stepDustAcc: Math.random() * 0.28,
      animState: 'walk',
      atRange: false,
      telegraphProgress: 0
    });
  }

  getStoneWallX() {
    // Crossbow stands right of tower & ballista stands on background embankment behind spikes
    return 472;
  }

  getEnemyCenter(e) {
    return {
      x: e.x,
      y: e.def.flying ? 156 : GROUND_Y + e.yOff - 28
    };
  }

  getFrontmostEnemy(groundOnly = false) {
    let best = null;
    for (const e of this.enemies) {
      if (e.hp > 0 && (!groundOnly || !e.def.flying) && (!best || e.x > best.x)) best = e;
    }
    return best;
  }

  damageEnemy(enemy, amount, knockback = 0, isCrit = false, isDot = false) {
    if (!enemy || enemy.hp <= 0) return;
    // Poisoned enemies take +20% vulnerability damage
    const finalAmt = (!isDot && enemy.poisonTimer > 0) ? Math.round(amount * 1.2) : amount;
    enemy.hp -= finalAmt;
    if (!isDot) {
      enemy.hitFlashTimer = 0.18;
      enemy.hurtTimer = 0.34;
    }
    if (knockback > 0 && !enemy.def.flying) {
      enemy.knockbackVel = Math.max(enemy.knockbackVel, knockback * 4.5);
    }

    const p = this.getEnemyCenter(enemy);
    if (!isDot) {
      this.renderer.spawnSpriteBurst(p.x, p.y, 'hitStar', isCrit ? 46 : 32, 0.3);
    }
    const popCol = isDot ? '#c2ff5c' : isCrit ? '#ff7340' : '#ffe37a';
    this.renderer.spawnPopup(p.x + (Math.random() - 0.5) * 14, p.y - 26, `-${finalAmt}`, popCol, isCrit ? 22 : isDot ? 15 : 18);

    if (enemy.hp <= 0) this.killEnemy(enemy);
  }

  damageEnemiesInRadius(centerX, radius, amount, knockback = 0, isCrit = false, groundOnly = false) {
    for (const e of this.enemies.slice()) {
      if (e.hp > 0 && (!groundOnly || !e.def.flying) && Math.abs(e.x - centerX) <= radius) {
        this.damageEnemy(e, amount, knockback, isCrit);
      }
    }
  }

  killEnemy(enemy) {
    const idx = this.enemies.indexOf(enemy);
    if (idx !== -1) this.enemies.splice(idx, 1);

    const p = this.getEnemyCenter(enemy);
    this.renderer.spawnBurst(p.x, p.y, '#ffd447', 12, 150, 5, 220);

    // Poison T3 death cloud explosion
    if (enemy.poisonExplodeDmg > 0 && enemy.poisonTimer > 0) {
      const exDmg = enemy.poisonExplodeDmg;
      this.renderer.spawnSpriteBurst(p.x, p.y - 8, 'poisonCloud', 92, 0.72);
      this.renderer.spawnBurst(p.x, p.y, '#a842e6', 14, 150, 5, 110);
      this.renderer.spawnShockwave(p.x, GROUND_Y, '#9ef038', 95, 0.38);
      for (const other of this.enemies.slice()) {
        if (other.hp > 0 && (!other.def.flying || enemy.def.flying) && Math.abs(other.x - enemy.x) <= 95) {
          this.damageEnemy(other, exDmg, 10, false, true);
        }
      }
    }

    const goldMult = enemy.goldMarkTimer > 0 ? 2 : 1;
    const goldGain = enemy.def.gold * goldMult;
    this.state.gold += goldGain;
    this.state.score += enemy.def.score;
    this.state.stats.kills += 1;
    sound.playCoin();

    this.renderer.spawnPopup(p.x, p.y - 44, `+${goldGain} зол.`, '#ffd95e', 16);

    // Elite enemies drop Gem currency directly in battle
    const gemDrop = enemy.def.gemDrop || 0;
    if (gemDrop > 0) {
      this.state.dust += gemDrop;
      this.renderer.spawnBurst(p.x, p.y - 12, '#c87aff', 10, 130, 5, 160);
      this.renderer.spawnPopup(p.x, p.y - 64, `+${gemDrop} самоцв.`, '#dfa8ff', 16);
    }

    this.ui.updateStats(this.state);
  }

  applyDamageToTower(rawDmg, attacker, isHeavy = false) {
    if (this.state.phase !== 'playing') return;

    let dmg = rawDmg;

    // Stone Barricade intercepts ground melee hits first and retaliates with spikes + knockback!
    if (this.state.stoneWallHp > 0 && this.state.stoneWallTimer > 0 && (!attacker || !attacker.def.flying)) {
      const wallX = this.getStoneWallX();
      const absorbed = Math.min(this.state.stoneWallHp, dmg);
      this.state.stoneWallHp -= absorbed;
      dmg -= absorbed;
      this.renderer.spawnBurst(wallX - 22, GROUND_Y - 34, '#c48a46', 9, 130, 5, 250);
      this.renderer.spawnPopup(wallX, GROUND_Y - 96, `Стена -${Math.round(absorbed)}`, '#f2c174', 16);
      if (attacker && attacker.hp > 0 && this.state.stoneWallSpikes > 0) {
        this.damageEnemy(attacker, this.state.stoneWallSpikes, 30, false);
      }
      if (this.state.stoneWallHp <= 0) {
        this.state.stoneWallHp = 0;
        this.state.stoneWallTimer = 0;
        this.state.stoneWallTier = 0;
        this.renderer.spawnBurst(wallX, GROUND_Y - 30, '#8f6336', 18, 190, 7, 320);
      }
    } else if (this.state.upgrades.tower_spikes > 0 && attacker && !attacker.def.flying) {
      // Gate spikes only hit enemies directly attacking the tower gate
      this.damageEnemy(attacker, 10 * this.state.upgrades.tower_spikes, 10, false);
    }

    if (dmg > 0 && this.state.shieldHp > 0 && this.state.shieldTimer > 0) {
      if (this.state.shieldTier === 2 && attacker) attacker.slowTimer = 3.2;
      if (this.state.shieldTier >= 3 && attacker) {
        this.damageEnemy(attacker, Math.max(2, Math.round(rawDmg * 0.2)), 8, false);
      }
      const absorbed = Math.min(this.state.shieldHp, dmg);
      this.state.shieldHp -= absorbed;
      dmg -= absorbed;
      this.renderer.spawnPopup(GATE_HIT_X + 6, GROUND_Y - 72, `Щит -${Math.round(absorbed)}`, '#8ee8ff', 17);
      if (this.state.shieldHp <= 0) {
        const wasBastion = this.state.shieldTier >= 3;
        this.state.shieldHp = 0;
        this.state.shieldTimer = 0;
        this.state.shieldTier = 0;
        if (wasBastion) {
          this.renderer.spawnShockwave(GATE_HIT_X, GROUND_Y, '#ffd24d', 150, 0.42);
          for (const e of this.enemies) {
            if (e.hp > 0 && !e.def.flying && e.x >= GATE_HIT_X - 160) {
              e.knockbackVel = Math.max(e.knockbackVel, 280);
            }
          }
        }
      }
    }

    if (dmg > 0) {
      this.state.gateHp = Math.max(0, this.state.gateHp - dmg);
      this.doorRecoil = 1.0;
      this.wizard.state = 'flinch';
      this.wizard.timer = 0.5;
      sound.playGateHit(isHeavy);
      this.cameraShake = Math.max(this.cameraShake, isHeavy ? 14 : 6);

      this.renderer.spawnBurst(GATE_HIT_X + 24, GROUND_Y - 34, '#995e30', isHeavy ? 14 : 7, 130, 5, 280);
      this.renderer.spawnPopup(GATE_HIT_X + 24, GROUND_Y - 62, `-${Math.round(dmg)}`, '#ff6448', 21);

      if (this.state.gateHp <= 0) this.triggerDefeat();
    }

    this.ui.updateStats(this.state);
  }

  triggerRamInterference(ramPos) {
    if (this.state.boardGuardTimer > 0) {
      this.renderer.spawnPopup(360, 520, 'Доска защищена', '#f5c76e', 17);
      return;
    }
    this.hitstopTimer = 0.045;
    const candidates = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (this.grid[r][c].tile && this.grid[r][c].frozenTimer <= 0) candidates.push({ c, r });
      }
    }
    if (candidates.length === 0) return;

    const count = Math.min(candidates.length, Math.random() < 0.55 ? 2 : 1);
    for (let i = 0; i < count; i++) {
      const pick = candidates.splice(Math.floor(Math.random() * candidates.length), 1)[0];
      const end = this.renderer.getCellCenter(pick.c, pick.r);
      this.renderer.spawnInterferenceArc(ramPos, end, '#ff9d24', () => {
        const cell = this.grid[pick.r][pick.c];
        if (!cell.tile || cell.frozenTimer > 0) return;
        cell.tile.rot = (cell.tile.rot + 1) % 4;
        cell.rotTarget = cell.tile.rot * (Math.PI / 2);
        sound.playRotateClick();
        this.renderer.spawnSpriteBurst(end.x, end.y, 'shockRing', 74, 0.34);
        this.renderer.spawnPopup(end.x, end.y - 14, 'Повёрнут', '#ffb248', 16);
        this.checkAndResolveCircuits();
      });
    }
  }

  triggerDragonScorch(dragonPos) {
    if (this.state.boardGuardTimer > 0) {
      this.renderer.spawnPopup(360, 520, 'Доска защищена', '#f5c76e', 17);
      return;
    }
    let scorchedCount = 0;
    const candidates = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (this.grid[r][c].scorchedTimer > 0) {
          scorchedCount++;
          continue;
        }
        // Never scorch the Mana Source entry cell (0, 2) so the player is never hard-locked
        if (c === 0 && r === 2) continue;
        if (this.grid[r][c].frozenTimer <= 0) candidates.push({ c, r });
      }
    }
    if (scorchedCount >= 3 || candidates.length === 0) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    const end = this.renderer.getCellCenter(pick.c, pick.r);

    sound.playDragonRoar();
    this.renderer.spawnInterferenceArc(dragonPos, end, '#ff4514', () => {
      const cell = this.grid[pick.r][pick.c];
      if (cell.tile) {
        this.renderer.spawnTileShatter(end.x, end.y, '#40261d', 8);
        cell.tile = null;
      }
      cell.scorchedTimer = 8.0;
      sound.playFireExplosion(1);
      this.renderer.spawnPopup(end.x, end.y - 14, 'Выжжено', '#ff6438', 16);
    });
  }

  triggerIceMageFreeze(magePos) {
    if (this.state.boardGuardTimer > 0) {
      this.renderer.spawnPopup(360, 520, 'Доска защищена', '#f5c76e', 17);
      return;
    }
    let frozenCount = 0;
    const candidates = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (this.grid[r][c].frozenTimer > 0) {
          frozenCount++;
          continue;
        }
        if (this.grid[r][c].tile) candidates.push({ c, r });
      }
    }
    if (frozenCount >= 3 || candidates.length === 0) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    const end = this.renderer.getCellCenter(pick.c, pick.r);

    this.renderer.spawnInterferenceArc(magePos, end, '#62ebff', () => {
      const cell = this.grid[pick.r][pick.c];
      if (!cell.tile) return;
      cell.frozenTimer = 10.0;
      sound.playIceFreeze();
      this.renderer.spawnSpriteBurst(end.x, end.y, 'frostBurst', 82, 0.42);
      this.renderer.spawnPopup(end.x, end.y - 14, 'Заморожено', '#94f2ff', 16);
    });
  }

  handleHitThief() {
    if (!this.thief.active) return;
    this.thief.hits += 1;
    this.ui.pulseThiefHit();

    if (this.thief.hits >= 2) {
      sound.playThiefBonk(true);
      sound.playCoin();
      this.thief.active = false;
      this.thief.slotIdx = -1;
      this.state.gold += 15;
      this.state.score += 50;
      this.ui.updateThiefUI(this.thief);
      this.refreshTrayUI();
      this.ui.updateStats(this.state);
      this.renderer.spawnPopup(360, 820, 'Воришка прогнан +15 зол.', '#ffd95e', 18);
    } else {
      sound.playThiefBonk(false);
      this.ui.updateThiefUI(this.thief);
    }
  }

  // =========================================================================
  // ARMORY & DEFEAT
  // =========================================================================
  openStageArmory() {
    this.state.phase = 'shop';
    this.cancelSelection();
    sound.setSlowMotion(false);
    this.ui.setSlowMotionUI(false);
    this.syncMusicMode();
    this.wizard.state = 'cheer';
    this.wizard.timer = 3.0;

    const hpRatio = this.state.gateHp / this.state.maxGateHp;
    const dustGain = Math.max(15, Math.round(25 + hpRatio * 35 + this.state.stage * 5));
    this.state.dust += dustGain;
    this.state.score += dustGain * 10;

    sound.playUpgradeFanfare();
    this.ui.updateStats(this.state);
    this.ui.openArmory(this.state, dustGain);
  }

  buyShopItem(tab, id) {
    const list = SHOP_CATALOG[tab] || [];
    const item = list.find(x => x.id === id);
    if (!item) return;

    const curLvl = tab === 'forge'
      ? this.state.deckCounts[item.tileType]
      : (tab === 'runes' ? this.state.upgrades[id] - 1 : this.state.upgrades[id]);
    if (curLvl >= item.maxLevel) return;

    const cost = item.baseCost + curLvl * item.costStep;
    if (item.currency === 'dust') {
      if (this.state.dust < cost) return;
      this.state.dust -= cost;
    } else {
      if (this.state.gold < cost) return;
      this.state.gold -= cost;
    }

    if (tab === 'runes') {
      this.state.upgrades[id] += 1;
    } else if (tab === 'tower') {
      this.state.upgrades[id] += 1;
      if (id === 'tower_reinforce') {
        this.state.maxGateHp += 25;
        this.state.gateHp = this.state.maxGateHp;
      }
    } else if (tab === 'forge') {
      this.state.deckCounts[item.tileType] += 1;
    }

    sound.playUpgradeFanfare();
    this.saveCampaignProgress();
    this.ui.updateStats(this.state);
    this.ui.updateInventory(this.state);
    this.ui.renderArmory(this.state);
  }

  unlockGem(gemId, targetSlot = -1) {
    const def = GEM_DEFS[gemId];
    if (!def || this.state.unlockedGems[gemId]) return;
    if (this.state.dust < def.unlockCost) return;

    this.state.dust -= def.unlockCost;
    this.state.unlockedGems[gemId] = true;
    this.state.gemLevels[gemId] = this.state.gemLevels[gemId] || 1;
    if (targetSlot >= 0 && targetSlot <= 2) {
      this.equipGem(targetSlot, gemId, true);
    }

    sound.playUpgradeFanfare();
    this.saveCampaignProgress();
    this.ui.updateStats(this.state);
    this.ui.renderArmory(this.state);
  }

  upgradeGem(gemId) {
    const def = GEM_DEFS[gemId];
    if (!def || !this.state.unlockedGems[gemId]) return;
    const curLvl = this.state.gemLevels[gemId] || 1;
    if (curLvl >= GEM_MAX_LEVEL) return;
    const cost = GEM_UPGRADE_COSTS[curLvl] || 85;
    if (this.state.dust < cost) return;

    this.state.dust -= cost;
    this.state.gemLevels[gemId] = curLvl + 1;

    sound.playUpgradeFanfare();
    this.saveCampaignProgress();
    this.ui.updateStats(this.state);
    this.ui.renderArmory(this.state);
  }

  equipGem(slotIndex, gemId, silent = false) {
    if (slotIndex < 0 || slotIndex > 2) return;
    if (!this.state.unlockedGems[gemId]) return;

    const existingSlot = this.state.equippedGems.indexOf(gemId);
    if (existingSlot === slotIndex) return;
    if (existingSlot !== -1) {
      // Swap with the other socket so no duplicate gems exist
      const prev = this.state.equippedGems[slotIndex];
      this.state.equippedGems[slotIndex] = gemId;
      this.state.equippedGems[existingSlot] = prev;
    } else {
      this.state.equippedGems[slotIndex] = gemId;
    }

    if (!silent) {
      sound.playStonePlace();
      this.saveCampaignProgress();
      this.ui.updateStats(this.state);
      this.ui.renderArmory(this.state);
    }
  }

  swapGemSockets(slotA, slotB) {
    if (slotA < 0 || slotA > 2 || slotB < 0 || slotB > 2 || slotA === slotB) return;
    const tmp = this.state.equippedGems[slotA];
    this.state.equippedGems[slotA] = this.state.equippedGems[slotB];
    this.state.equippedGems[slotB] = tmp;

    sound.playRotateClick();
    this.saveCampaignProgress();
    this.ui.updateStats(this.state);
    this.ui.renderArmory(this.state);
  }

  triggerDefeat() {
    this.saveCampaignProgress();
    this.state.phase = 'defeat';
    this.cancelSelection();
    sound.setSlowMotion(false);
    this.ui.setSlowMotionUI(false);
    this.syncMusicMode();
    sound.playDefeat();
    const canRevive = !this.isTutorialLevel && !this.reviveUsedThisLevel && ads.isRewardedAvailable();
    this.ui.showDefeat(this.state, canRevive);
  }

  // =========================================================================
  // MAIN SIMULATION LOOP
  // =========================================================================
  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const rawDt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;

    if (this.state.phase === 'playing') {
      this.updateGame(rawDt);
    } else {
      this.clockTime += rawDt * 0.4;
    }

    this.renderFrame();
  }

  updateGame(rawDt) {
    this.clockTime += rawDt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      return;
    }

    // Tactical Slow-Motion ("Замедление ×0.25")
    const shouldSlowMo = this.isPointerDragging || (this.selectedTrayIdx !== -1 && this.hoverCell !== null);
    if (shouldSlowMo !== this.slowMoActive) {
      this.slowMoActive = shouldSlowMo;
      this.ui.setSlowMotionUI(shouldSlowMo);
      sound.setSlowMotion(shouldSlowMo);
    }
    const targetScale = shouldSlowMo ? 0.25 : this.battleSpeed;
    this.battleTimeScale += (targetScale - this.battleTimeScale) * Math.min(1, rawDt * 6.5);
    this.slowMoAlpha += ((shouldSlowMo ? 1 : 0) - this.slowMoAlpha) * Math.min(1, rawDt * 5.5);
    this.camZoom += ((shouldSlowMo ? 1.035 : 1.0) - this.camZoom) * Math.min(1, rawDt * 6.0);

    const battleDt = rawDt * this.battleTimeScale;

    // Ghost rotation & spring physics
    let gDiff = this.ghostRotTarget - this.ghostRotAnim;
    while (gDiff > Math.PI) gDiff -= Math.PI * 2;
    while (gDiff < -Math.PI) gDiff += Math.PI * 2;
    this.ghostRotAnim += gDiff * Math.min(1, rawDt * 13);
    this.ghostScaleSpring += (1.0 - this.ghostScaleSpring) * Math.min(1, rawDt * 11);

    // Shake cooldown
    if (this.state.shakeCooldown > 0) {
      this.state.shakeCooldown = Math.max(0, this.state.shakeCooldown - rawDt);
      this.ui.updateShakeCooldown(this.state.shakeCooldown, SHAKE_COOLDOWN_SEC);
    }

    // Active Shield, Stone Wall, Board Guard & Blizzard Timers
    if (this.state.shieldTimer > 0) {
      this.state.shieldTimer -= battleDt;
      if (this.state.shieldTimer <= 0 || this.state.shieldHp <= 0) {
        this.state.shieldTimer = 0;
        this.state.shieldHp = 0;
        this.state.shieldTier = 0;
      }
      this.ui.updateStats(this.state);
    }
    if (this.state.stoneWallTimer > 0) {
      this.state.stoneWallTimer -= battleDt;
      if (this.state.stoneWallTimer <= 0 || this.state.stoneWallHp <= 0) {
        this.state.stoneWallTimer = 0;
        this.state.stoneWallHp = 0;
        this.state.stoneWallTier = 0;
      }
    }
    if (this.state.boardGuardTimer > 0) {
      this.state.boardGuardTimer = Math.max(0, this.state.boardGuardTimer - battleDt);
    }
    if (this.blizzardTimer > 0) {
      this.blizzardTimer = Math.max(0, this.blizzardTimer - battleDt);
    }

    // Active Storm Clouds (Lightning T3)
    for (let i = this.stormClouds.length - 1; i >= 0; i--) {
      const sc = this.stormClouds[i];
      sc.life -= battleDt;
      sc.strikeTimer -= battleDt;
      if (sc.strikeTimer <= 0 && sc.strikesLeft > 0) {
        sc.strikesLeft--;
        sc.strikeTimer = 0.55;
        const alive = this.enemies.filter(e => e.hp > 0);
        if (alive.length > 0) {
          alive.sort((a, b) => b.hp - a.hp);
          const tgt = alive[0];
          const ep = this.getEnemyCenter(tgt);
          sound.playLightningZap(1);
          this.renderer.spawnLightningArc({ x: ep.x + (Math.random() - 0.5) * 30, y: sc.y + 18 }, ep, '#ffe64d', 0.34);
          this.renderer.spawnBurst(ep.x, ep.y, '#fff27a', 10, 140, 4, 90);
          tgt.stunTimer = Math.max(tgt.stunTimer, 0.8);
          this.damageEnemy(tgt, sc.dmg, 10, true);
        } else {
          const rx = 140 + Math.random() * 280;
          this.renderer.spawnLightningArc({ x: rx, y: sc.y + 18 }, { x: rx, y: GROUND_Y }, '#ffe64d', 0.25);
        }
      }
      if (sc.life <= 0) this.stormClouds.splice(i, 1);
    }

    // Active Acid / Poison Puddles (Poison T2)
    for (let i = this.poisonZones.length - 1; i >= 0; i--) {
      const pz = this.poisonZones[i];
      pz.life -= battleDt;
      pz.tickAcc -= battleDt;
      if (pz.tickAcc <= 0) {
        pz.tickAcc = 0.5;
        for (const e of this.enemies.slice()) {
          if (e.hp > 0 && !e.def.flying && Math.abs(e.x - pz.x) <= pz.radius) {
            e.poisonTimer = Math.max(e.poisonTimer, 2.0);
            e.poisonDps = Math.max(e.poisonDps, pz.dps);
            this.damageEnemy(e, Math.round(pz.dps * 0.5), 0, false, true);
          }
        }
      }
      if (pz.life <= 0) this.poisonZones.splice(i, 1);
    }

    // Grid tile slam, enemy rotation spring, scorch & freeze timers
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const cell = this.grid[r][c];
        if (cell.slamAnim > 0) cell.slamAnim = Math.max(0, cell.slamAnim - rawDt * 4.2);
        let diff = cell.rotTarget - cell.rotAnim;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > 0.004) cell.rotAnim += diff * Math.min(1, rawDt * 10);
        if (cell.scorchedTimer > 0) cell.scorchedTimer = Math.max(0, cell.scorchedTimer - battleDt);
        if (cell.frozenTimer > 0) cell.frozenTimer = Math.max(0, cell.frozenTimer - battleDt);
      }
    }

    // Waves & Thief pause only during the initial guided steps (0..2) so Waves 1..3 play live in tutorial!
    const tutorialBlocksWaves = this.tutorial.active && this.tutorial.step < 3;
    if (!tutorialBlocksWaves) {
      this.waveElapsed += battleDt;
      while (
        this.waveConfig &&
        this.spawnCursor < this.waveConfig.spawns.length &&
        this.waveElapsed >= this.waveConfig.spawns[this.spawnCursor].spawnTime
      ) {
        const sp = this.waveConfig.spawns[this.spawnCursor++];
        this.spawnEnemy(sp.type, sp.hpScale);
      }

      if (this.waveConfig && this.spawnCursor >= this.waveConfig.spawns.length && this.enemies.length === 0) {
        this.waveClearedWait += rawDt;
        if (this.waveClearedWait >= 1.35) {
          if (this.state.waveIndex < 2) {
            this.startWave(this.state.stage, this.state.waveIndex + 1);
          } else {
            this.completeCampaignLevel();
            return;
          }
        }
      }

      this.updateGoblinThief(battleDt);
    }

    this.updateEnemies(battleDt);
    this.updateAlliesAndTurrets(battleDt);

    if (this.doorRecoil > 0) this.doorRecoil = Math.max(0, this.doorRecoil - rawDt * 3.8);
    if (this.wizard.timer > 0) {
      this.wizard.timer -= rawDt;
      if (this.wizard.timer <= 0) this.wizard.state = 'idle';
    }
    if (this.cameraShake > 0.2) {
      this.cameraShake *= Math.pow(0.012, rawDt);
    } else {
      this.cameraShake = 0;
    }
    if (this.boardShakeTimer > 0) {
      this.boardShakeTimer = Math.max(0, this.boardShakeTimer - rawDt);
    }

    this.renderer.updateVfx(rawDt, battleDt, this.slowMoActive);
  }

  updateGoblinThief(battleDt) {
    if (this.thief.active) {
      this.thief.timer -= battleDt;
      this.ui.updateThiefUI(this.thief);
      if (this.thief.timer <= 0) {
        const stolenIdx = this.thief.slotIdx;
        this.thief.active = false;
        this.thief.slotIdx = -1;
        this.tray[stolenIdx] = this.drawTileFromDeck();
        if (this.selectedTrayIdx === stolenIdx) {
          this.selectedTrayIdx = -1;
          this.ui.updateDragGhost(false, null, 0, 0);
        }
        sound.playGoblinSupport(1);
        this.ui.updateThiefUI(this.thief);
        this.refreshTrayUI();
        this.renderer.spawnPopup(360, 820, 'Желоб украден', '#ff6448', 18);
      }
    } else {
      this.thief.nextSpawnTimer -= battleDt;
      if (this.thief.nextSpawnTimer <= 0) {
        this.thief.nextSpawnTimer = 22 + Math.random() * 12;
        this.thief.active = true;
        this.thief.slotIdx = Math.floor(Math.random() * 3);
        this.thief.timer = this.thief.duration;
        this.thief.hits = 0;
        sound.playGoblinSupport(1);
        this.refreshTrayUI();
        this.ui.updateThiefUI(this.thief);
      }
    }
  }

  updateEnemies(battleDt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) continue;

      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - battleDt * 1.5);
      if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - battleDt);
      if (e.attackStrikeTimer > 0) e.attackStrikeTimer = Math.max(0, e.attackStrikeTimer - battleDt);
      if (e.blindTimer > 0) e.blindTimer = Math.max(0, e.blindTimer - battleDt);
      if (e.goldMarkTimer > 0) e.goldMarkTimer = Math.max(0, e.goldMarkTimer - battleDt);
      if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - battleDt);
      if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - battleDt);

      // Poison DoT ticking every 0.5s
      if (e.poisonTimer > 0) {
        e.poisonTimer = Math.max(0, e.poisonTimer - battleDt);
        e.poisonTickAcc = (e.poisonTickAcc || 0) + battleDt;
        if (e.poisonTickAcc >= 0.5) {
          e.poisonTickAcc -= 0.5;
          const tickDmg = Math.max(2, Math.round((e.poisonDps || 18) * 0.5));
          this.damageEnemy(e, tickDmg, 0, false, true);
          if (e.hp <= 0) continue;
        }
      }

      if (e.knockbackVel > 1) {
        e.x = Math.max(-24, e.x - e.knockbackVel * battleDt);
        e.knockbackVel *= Math.pow(0.06, battleDt);
      }

      // Frozen or Stunned enemies cannot move or advance attacks
      if (e.freezeTimer > 0 || e.stunTimer > 0) {
        if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - battleDt);
        continue;
      }

      const slowMult = e.slowTimer > 0 ? 0.5 : 1.0;
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - battleDt);

      const wallActive = this.state.stoneWallHp > 0 && this.state.stoneWallTimer > 0;
      const wallStopX = this.getStoneWallX() - 48;
      const effectiveStopX = (wallActive && !e.def.flying && e.type !== 'ice_mage')
        ? Math.min(e.def.stopX, wallStopX)
        : e.def.stopX;

      e.atRange = e.x >= effectiveStopX;
      if (!e.atRange) {
        e.x = Math.min(effectiveStopX, e.x + e.speed * slowMult * battleDt);
        e.telegraphProgress = 0;
        e.animTime += battleDt * slowMult;

        // Road footstep dust, frost mist, and dragon wing embers synced to calm stride cadence
        e.stepDustAcc = (e.stepDustAcc || 0) - battleDt * slowMult;
        if (e.stepDustAcc <= 0 && e.x > 8) {
          if (e.type === 'goblin_scout') {
            e.stepDustAcc = 0.36;
            this.renderer.spawnStepDust(e.x, GROUND_Y + e.yOff, 'dirt');
          } else if (e.type === 'knight') {
            e.stepDustAcc = 0.48;
            this.renderer.spawnStepDust(e.x, GROUND_Y + e.yOff, 'heavy');
          } else if (e.type === 'battering_ram') {
            e.stepDustAcc = 0.4;
            this.renderer.spawnStepDust(e.x - 16, GROUND_Y + e.yOff, 'heavy');
          } else if (e.type === 'ice_mage') {
            e.stepDustAcc = 0.44;
            this.renderer.spawnStepDust(e.x, GROUND_Y + e.yOff - 8, 'frost');
          } else if (e.type === 'dragon') {
            e.stepDustAcc = 0.52;
            this.renderer.spawnStepDust(e.x, 156, 'ember');
          }
        }
      } else {
        e.attackTimer -= battleDt * slowMult;
        e.telegraphProgress = 1 - Math.max(0, e.attackTimer / e.def.attackInterval);
        // Flying dragon and floating ice mage continue looping flight/hover frames while waiting
        if (e.def.flying || e.type === 'ice_mage') {
          e.animTime += battleDt * slowMult;
          e.stepDustAcc = (e.stepDustAcc || 0) - battleDt * slowMult;
          if (e.stepDustAcc <= 0) {
            e.stepDustAcc = 0.58;
            this.renderer.spawnStepDust(e.x, e.def.flying ? 156 : GROUND_Y + e.yOff - 8, e.def.flying ? 'ember' : 'frost');
          }
        }
        if (e.attackTimer <= 0) {
          e.attackTimer = e.def.attackInterval;
          e.attackStrikeTimer = 0.46;
          this.performEnemyAttack(e);
        }
      }

      // Resolve character sprite animation state: hurt > attack_strike > attack_windup > walk
      if (e.hurtTimer > 0) {
        e.animState = 'hurt';
      } else if (e.attackStrikeTimer > 0) {
        e.animState = 'attack_strike';
      } else if (e.atRange && e.telegraphProgress >= 0.72) {
        e.animState = 'attack_windup';
      } else {
        e.animState = 'walk';
      }
    }
  }

  performEnemyAttack(e) {
    if (e.blindTimer > 0) {
      const p = this.getEnemyCenter(e);
      this.renderer.spawnPopup(p.x, p.y - 38, 'Промах', '#fff3b8', 16);
      return;
    }
    if (e.type === 'battering_ram') {
      this.applyDamageToTower(e.def.damage, e, true);
      this.triggerRamInterference(this.getEnemyCenter(e));
    } else if (e.type === 'dragon') {
      const mouthPos = { x: e.x + 62, y: 146 };
      this.renderer.spawnProjectile({
        type: 'fireball',
        start: mouthPos,
        target: { x: GATE_HIT_X + 26, y: GROUND_Y - 56 },
        speed: 440,
        onImpact: (pos) => {
          this.renderer.spawnBurst(pos.x, pos.y, '#ff5a1a', 14, 150, 6, 180);
          this.applyDamageToTower(e.def.damage, e, true);
        }
      });
      this.triggerDragonScorch(mouthPos);
    } else if (e.type === 'ice_mage') {
      this.applyDamageToTower(e.def.damage, e, false);
      this.triggerIceMageFreeze(this.getEnemyCenter(e));
    } else {
      this.applyDamageToTower(e.def.damage, e, false);
    }
  }

  updateAlliesAndTurrets(battleDt) {
    for (let i = this.allies.length - 1; i >= 0; i--) {
      const a = this.allies[i];
      a.life -= battleDt;
      a.animTime += battleDt;
      if (a.strikeTimer > 0) a.strikeTimer = Math.max(0, a.strikeTimer - battleDt);
      if (a.hurtTimer > 0) a.hurtTimer = Math.max(0, a.hurtTimer - battleDt);

      const target = this.getFrontmostEnemy(true);
      if (target) {
        const dist = a.x - target.x;
        if (dist > 34) {
          a.x -= 118 * battleDt;
          a.animState = 'walk';
        } else {
          a.atkTimer -= battleDt;
          if (a.atkTimer <= 0) {
            a.atkTimer = a.role === 'worker' ? 0.9 : 0.72;
            a.strikeTimer = 0.28;
            const kb = a.role === 'worker' && !a.hasKnocked ? 48 : 18;
            a.hasKnocked = true;
            this.damageEnemy(target, a.dmg, kb, false);
          }
          if (a.hurtTimer > 0) {
            a.animState = 'hurt';
          } else if (a.strikeTimer > 0) {
            a.animState = 'attack_strike';
          } else if (a.atkTimer < 0.24) {
            a.animState = 'attack_windup';
          } else {
            a.animState = 'walk';
          }
        }
      } else {
        a.x += (GATE_HIT_X - 24 - a.x) * Math.min(1, battleDt * 3);
        a.animState = a.strikeTimer > 0 ? 'attack_strike' : 'walk';
      }

      if (a.life <= 0) {
        this.renderer.spawnBurst(a.x, GROUND_Y - 18, '#7ef249', 6, 80, 4, 100);
        this.allies.splice(i, 1);
      }
    }

    if (this.ballista) {
      this.ballista.life -= battleDt;
      if (this.ballista.life <= 0) {
        this.renderer.spawnBurst(this.ballista.x, GROUND_Y - 16, '#8cf57a', 10, 95, 4, 140);
        this.ballista = null;
      } else {
        this.ballista.fireTimer -= battleDt;
        if (this.ballista.fireTimer <= 0) {
          const target = this.getFrontmostEnemy();
          if (target) {
            this.ballista.fireTimer = 1.8;
            const ballistaDmg = this.ballista.dmg;
            sound.playBoltShot();
            this.renderer.spawnProjectile({
              type: 'bolt',
              tier: 'emerald',
              start: { x: this.ballista.x - 28, y: 304 },
              target: this.getEnemyCenter(target),
              speed: 680,
              onImpact: () => {
                if (target.hp > 0) this.damageEnemy(target, ballistaDmg, 8, false);
              }
            });
          }
        }
      }
    }

    if (this.crossbowRecoil > 0) {
      this.crossbowRecoil = Math.max(0, this.crossbowRecoil - battleDt * 6.5);
    }

    if (this.state.upgrades.tower_crossbow > 0) {
      const target = this.getFrontmostEnemy();
      const cbOrigin = { x: 622, y: 336 };
      if (target) {
        const tp = this.getEnemyCenter(target);
        this.crossbowAngle = Math.atan2(cbOrigin.y - tp.y, cbOrigin.x - tp.x) * 0.45;
      }
      this.state.crossbowTimer -= battleDt;
      if (this.state.crossbowTimer <= 0 && target) {
        const cbLvl = this.state.upgrades.tower_crossbow;
        this.state.crossbowTimer = 3.9 - cbLvl * 0.3; // 3.6s / 3.3s / 3.0s
        const dmg = 10 + (cbLvl - 1) * 5; // 10 / 15 / 20
        this.crossbowRecoil = 1.0;
        sound.playBoltShot();
        this.renderer.spawnProjectile({
          type: 'bolt',
          tier: cbLvl,
          start: cbOrigin,
          target: this.getEnemyCenter(target),
          speed: 740,
          onImpact: () => {
            if (target.hp > 0) this.damageEnemy(target, dmg, 6, false);
          }
        });
      }
    }
  }

  renderFrame() {
    const activeIdx = this.getActiveTrayIndex();
    const activeTile = activeIdx !== -1 ? this.tray[activeIdx] : null;
    const validHover = activeTile && this.hoverCell && this.canPlaceAt(this.hoverCell.col, this.hoverCell.row);

    const ghostArg = validHover
      ? { col: this.hoverCell.col, row: this.hoverCell.row, type: activeTile.type, rot: activeTile.rot }
      : null;
    const evalRes = evaluateBoard(this.grid, ghostArg, this.state.equippedGems, this.state.nextChainBonus);

    if (validHover && evalRes.circuits.length > 0) {
      const center = this.renderer.getCellCenter(this.hoverCell.col, this.hoverCell.row);
      const screenPos = this.renderer.stageToContainer(center.x, center.y - 26);
      this.ui.updateCircuitPreviewBadge(evalRes.circuits, screenPos);
    } else {
      this.ui.updateCircuitPreviewBadge(null, null);
    }

    const reducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const allowShake = this.settings.screenShake !== false && !reducedMotion;
    const shakeX = allowShake && this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
    const shakeY = allowShake && this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
    const boardShakeX = this.boardShakeTimer > 0 ? Math.sin(this.boardShakeTimer * 56) * this.boardShakeTimer * 24 : 0;
    const boardShakeY = this.boardShakeTimer > 0 ? Math.cos(this.boardShakeTimer * 44) * this.boardShakeTimer * 14 : 0;

    this.renderer.render({
      time: this.clockTime,
      state: this.state,
      grid: this.grid,
      enemies: this.enemies,
      allies: this.allies,
      ballista: this.ballista,
      stoneWallX: this.getStoneWallX(),
      stormClouds: this.stormClouds,
      poisonZones: this.poisonZones,
      blizzardTimer: this.blizzardTimer,
      wizard: this.wizard,
      doorRecoil: this.doorRecoil,
      crossbowAngle: this.crossbowAngle,
      crossbowRecoil: this.crossbowRecoil,
      evalRes,
      ghost: validHover ? {
        col: this.hoverCell.col,
        row: this.hoverCell.row,
        type: activeTile.type,
        rotAnim: this.ghostRotAnim,
        scaleSpring: this.ghostScaleSpring
      } : null,
      tutorialHighlightCell: this.tutorial.active && this.tutorial.step === 2 ? { col: 4, row: 2 } : null,
      zoom: this.camZoom,
      slowMoAlpha: this.slowMoAlpha,
      shakeX,
      shakeY,
      boardShakeX,
      boardShakeY
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__runeStaffGame = new RuneStaffGame2D();
});
