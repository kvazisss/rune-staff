import {
  ENEMY_DEFS,
  BOARD_SOCKETS,
  GEM_CLASSES,
  GEM_DEFS,
  GEM_ORDER,
  GEM_MAX_LEVEL,
  GEM_UPGRADE_COSTS,
  DEFAULT_EQUIPPED_GEMS,
  CAMPAIGN_LEVELS,
  CAMPAIGN_ROAD_CONTROLS,
  getCampaignLevel,
  SHOP_CATALOG,
  TILE_DEFS,
  getTierInfo,
  renderTileSVG
} from './constants.js?v=tip1';
import { iconSvg } from './icons.js?v=ico2';
import { sprites, SPRITE_META } from './sprites.js?v=pol2';

const SHOPKEEPER_QUOTES = [
  'Товар для защиты',
  'Выбирай перед осадой',
  'Руны, сталь и желоба',
  'Крепче ворота — дольше бой'
];

const TUTORIAL_STEPS = [
  {
    title: 'Выбери желоб',
    body: 'Нажми на желоб в нижнем лотке',
    btnLabel: null
  },
  {
    title: 'Поверни желоб',
    body: 'Клавиша R, правая кнопка или колесо мыши',
    btnLabel: null
  },
  {
    title: 'Замкни цепь',
    body: 'Поставь желоб в подсвеченную клетку, чтобы пустить ману',
    btnLabel: null
  },
  {
    title: 'Самоцветы посоха',
    body: 'Проведи ману к верхней оправе (Огонь), чтобы нанести урон и убить врагов. В Оружейной всего 9 самоцветов',
    btnLabel: null
  },
  {
    title: 'Усиление потока',
    body: 'Длина цепи усиливает чары: 5 — база, 6–8 — усиление, 9+ — ультимейт',
    btnLabel: null
  },
  {
    title: 'Сброс доски',
    body: 'Кнопка «Встряхнуть» очищает поле раз в 9 с. Отбей последнюю волну',
    btnLabel: null
  }
];

export class GameUI {
  constructor(callbacks) {
    this.cb = callbacks;
    this.activeShopTab = 'gems';
    this.selectedGemSlot = 0;

    this.el = {
      inventoryGrid: document.getElementById('inventory-grid'),
      inventoryHint: document.getElementById('inventory-empty-hint'),
      grimoireRows: document.getElementById('grimoire-rows'),
      testCastBtns: [
        document.getElementById('test-cast-0'),
        document.getElementById('test-cast-1'),
        document.getElementById('test-cast-2')
      ],

      statHpText: document.getElementById('stat-hp-text'),
      statHpFill: document.getElementById('stat-hp-fill'),
      statShieldRow: document.getElementById('stat-shield-row'),
      statShieldFill: document.getElementById('stat-shield-fill'),
      statShieldText: document.getElementById('stat-shield-text'),
      statStageWave: document.getElementById('stat-stage-wave'),
      statGold: document.getElementById('stat-gold'),
      statDust: document.getElementById('stat-dust'),
      statScore: document.getElementById('stat-score'),

      mHp: document.getElementById('m-hp'),
      mGold: document.getElementById('m-gold'),
      mDust: document.getElementById('m-dust'),

      stageWaveLabel: document.getElementById('stage-wave-label'),
      waveCounterBadge: document.getElementById('wave-counter-badge'),
      enemyRoster: document.getElementById('enemy-roster'),

      slowmoVignette: document.getElementById('slowmo-vignette'),
      slowmoBadge: document.getElementById('slowmo-badge'),
      waveBanner: document.getElementById('wave-banner'),
      waveBannerSub: document.getElementById('wave-banner-sub'),
      waveBannerTitle: document.getElementById('wave-banner-title'),

      circuitPreviewBadge: document.getElementById('circuit-preview-badge'),

      traySlots: Array.from(document.querySelectorAll('.tray-slot')),
      dragGhost: document.getElementById('drag-ghost'),

      btnShake: document.getElementById('btn-shake'),
      shakeCdRing: document.getElementById('shake-cd-ring'),
      shakeCdText: document.getElementById('shake-cd-text'),

      thiefEl: document.getElementById('goblin-thief-el'),
      thiefRing: document.getElementById('thief-ring-progress'),
      thiefHitsBadge: document.getElementById('thief-hits-badge'),

      btnOpenMap: document.getElementById('btn-open-map'),
      btnTutorial: document.getElementById('btn-tutorial'),
      btnTest: document.getElementById('btn-test'),
      testPanel: document.getElementById('test-panel'),
      btnTestClose: document.getElementById('btn-test-close'),
      testGemSelect: document.getElementById('test-gem-select'),
      testGemLvl: document.getElementById('test-gem-lvl'),
      gemHoverTip: document.getElementById('gem-hover-tip'),
      btnSpeed: document.getElementById('btn-speed'),
      btnMusic: document.getElementById('btn-music'),
      spriteModal: document.getElementById('sprite-modal'),
      btnSpriteClose: document.getElementById('btn-sprite-close'),
      spritePreviewCanvas: document.getElementById('sprite-preview-canvas'),
      spriteModeBtns: Array.from(document.querySelectorAll('.sprite-mode-btn')),
      tutorialCard: document.getElementById('tutorial-card'),
      tutStepLabel: document.getElementById('tut-step-label'),
      tutTitle: document.getElementById('tut-title'),
      tutBody: document.getElementById('tut-body'),
      tutDots: document.getElementById('tut-dots'),
      btnTutSkip: document.getElementById('btn-tut-skip'),
      btnTutNext: document.getElementById('btn-tut-next'),

      btnPause: document.getElementById('btn-pause'),
      btnMute: document.getElementById('btn-mute'),
      btnMuteMobile: document.getElementById('btn-mute-mobile'),
      pauseOverlay: document.getElementById('pause-overlay'),
      btnResume: document.getElementById('btn-resume'),
      btnPauseSettings: document.getElementById('btn-pause-settings'),
      btnPauseMap: document.getElementById('btn-pause-map'),
      btnPauseMenu: document.getElementById('btn-pause-menu'),
      btnRestartPause: document.getElementById('btn-restart-pause'),

      armoryModal: document.getElementById('armory-modal'),
      btnArmoryX: document.getElementById('btn-armory-x'),
      shopQuote: document.getElementById('shopkeeper-quote'),
      shopGold: document.getElementById('shop-gold'),
      shopDust: document.getElementById('shop-dust'),
      stageRewardStrip: document.getElementById('stage-reward-strip'),
      rewardDustGain: document.getElementById('reward-dust-gain'),
      armoryTabs: Array.from(document.querySelectorAll('.armory-tab')),
      armoryItems: document.getElementById('armory-items'),
      btnNextStage: document.getElementById('btn-next-stage'),

      defeatModal: document.getElementById('defeat-modal'),
      defStage: document.getElementById('def-stage'),
      defKills: document.getElementById('def-kills'),
      defCasts: document.getElementById('def-casts'),
      defMaxChain: document.getElementById('def-maxchain'),
      defScore: document.getElementById('def-score'),
      btnReviveAd: document.getElementById('btn-revive-ad'),
      btnRetry: document.getElementById('btn-retry'),
      btnDefeatMap: document.getElementById('btn-defeat-map'),
      btnDefeatMenu: document.getElementById('btn-defeat-menu'),

      victoryModal: document.getElementById('victory-modal'),
      vicStars: document.getElementById('vic-stars'),
      vicTitle: document.getElementById('vic-title'),
      vicLevel: document.getElementById('vic-level'),
      vicHp: document.getElementById('vic-hp'),
      vicGems: document.getElementById('vic-gems'),
      vicScore: document.getElementById('vic-score'),
      btnDoubleGemsAd: document.getElementById('btn-double-gems-ad'),
      btnDoubleGemsLabel: document.getElementById('btn-double-gems-label'),
      btnVicMap: document.getElementById('btn-vic-map'),
      btnVicArmory: document.getElementById('btn-vic-armory'),
      btnVicNext: document.getElementById('btn-vic-next'),

      campaignScreen: document.getElementById('campaign-screen'),
      btnCampMenu: document.getElementById('btn-camp-menu'),
      campStarsTotal: document.getElementById('camp-stars-total'),
      campGold: document.getElementById('camp-gold'),
      campDust: document.getElementById('camp-dust'),
      btnCampArmory: document.getElementById('btn-camp-armory'),
      btnCampTest: document.getElementById('btn-camp-test'),
      campTestMenu: document.getElementById('camp-test-menu'),
      campaignTrailSvg: document.getElementById('campaign-trail-svg'),
      campaignNodesLayer: document.getElementById('campaign-nodes-layer'),
      campLvlBadge: document.getElementById('camp-lvl-badge'),
      campLvlName: document.getElementById('camp-lvl-name'),
      campLvlBiome: document.getElementById('camp-lvl-biome'),
      campLvlStars: document.getElementById('camp-lvl-stars'),
      campLvlWaves: document.getElementById('camp-lvl-waves'),
      campLvlReward: document.getElementById('camp-lvl-reward'),
      campLvlEnemies: document.getElementById('camp-lvl-enemies'),
      btnCampPlay: document.getElementById('btn-camp-play'),

      mainMenuScreen: document.getElementById('main-menu-screen'),
      menuProgLevel: document.getElementById('menu-prog-level'),
      menuProgStars: document.getElementById('menu-prog-stars'),
      btnMenuContinue: document.getElementById('btn-menu-continue'),
      menuContinueLabel: document.getElementById('menu-continue-label'),
      btnMenuCampaign: document.getElementById('btn-menu-campaign'),
      btnMenuArmory: document.getElementById('btn-menu-armory'),
      btnMenuTutorial: document.getElementById('btn-menu-tutorial'),
      btnMenuSettings: document.getElementById('btn-menu-settings'),

      settingsModal: document.getElementById('settings-modal'),
      btnSettingsX: document.getElementById('btn-settings-x'),
      btnSettingsClose: document.getElementById('btn-settings-close'),
      setMusicBtn: document.getElementById('set-music-btn'),
      setSfxBtn: document.getElementById('set-sfx-btn'),
      setVolRange: document.getElementById('set-vol-range'),
      setVolVal: document.getElementById('set-vol-val'),
      setShakeBtn: document.getElementById('set-shake-btn'),
      setTutReset: document.getElementById('set-tut-reset'),
      setCampReset: document.getElementById('set-camp-reset'),

      sidebarLeft: document.getElementById('sidebar-left'),
      sidebarRight: document.getElementById('sidebar-right'),
      drawerBackdrop: document.getElementById('drawer-backdrop'),
      btnDrawerLeft: document.getElementById('btn-drawer-left'),
      btnDrawerRight: document.getElementById('btn-drawer-right')
    };

    this.bannerTimer = null;
    this.focusStack = [];
    this.hydrateStaticIcons();
    this.bindEvents();
    this.bindModalFocusTrap();
  }

  bindModalFocusTrap() {
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || this.focusStack.length === 0) return;
      const top = this.focusStack[this.focusStack.length - 1];
      if (!top || !top.modal || top.modal.classList.contains('hidden')) return;
      const focusables = Array.from(
        top.modal.querySelectorAll('button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])')
      ).filter(el => el.offsetParent !== null);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !top.modal.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !top.modal.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  pushModalFocus(modalEl, preferredEl = null) {
    if (!modalEl) return;
    if (this.focusStack.some(entry => entry.modal === modalEl)) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.focusStack.push({ modal: modalEl, opener });
    const target = preferredEl && !preferredEl.disabled && !preferredEl.classList.contains('hidden')
      ? preferredEl
      : modalEl.querySelector('button:not(:disabled), input:not(:disabled)');
    if (target) {
      requestAnimationFrame(() => {
        if (!modalEl.classList.contains('hidden')) target.focus({ preventScroll: true });
      });
    }
  }

  popModalFocus(modalEl) {
    const idx = this.focusStack.findIndex(entry => entry.modal === modalEl);
    if (idx === -1) return;
    const [removed] = this.focusStack.splice(idx, 1);
    const nextTop = this.focusStack[this.focusStack.length - 1];
    if (nextTop && !nextTop.modal.classList.contains('hidden')) {
      const btn = nextTop.modal.querySelector('.primary-btn:not(:disabled), button:not(:disabled)');
      if (btn) btn.focus({ preventScroll: true });
      return;
    }
    if (removed.opener && removed.opener.isConnected && removed.opener.offsetParent !== null) {
      removed.opener.focus({ preventScroll: true });
    }
  }

  hydrateStaticIcons() {
    document.querySelectorAll('[data-ico]').forEach(node => {
      let sz = 16;
      if (node.classList.contains('grimoire-ico')) sz = 26;
      else if (node.classList.contains('bar-emblem')) sz = 22;
      else if (node.classList.contains('kc-ico')) sz = 14;
      else if (node.closest('.defeat-cell')) sz = 24;
      else if (node.closest('.stat-tile')) sz = 24;
      else if (node.dataset.ico === 'coin' || node.dataset.ico === 'dust') sz = 20;
      node.innerHTML = iconSvg(node.dataset.ico, sz);
    });
    document.querySelectorAll('.drawer-close-btn').forEach(btn => {
      btn.innerHTML = iconSvg('close', 16);
    });
    this.el.btnTutorial.innerHTML = iconSvg('help', 16);
    this.el.btnTestClose.innerHTML = iconSvg('close', 16);
    this.el.btnSpriteClose.innerHTML = iconSvg('close', 16);
    this.el.btnSettingsX.innerHTML = iconSvg('close', 16);
    if (this.el.btnArmoryX) this.el.btnArmoryX.innerHTML = iconSvg('close', 16);
    this.resetConfirmArmed = false;
    this.spritePreviewMode = 'walk';
    this.spritePreviewRaf = null;
    this.setPauseVisible(false);
    this.setMutedIcon(false);
    this.setMusicIcon(true);
  }

  bindEvents() {
    this.el.btnOpenMap.addEventListener('click', () => this.cb.onOpenMap());
    this.el.btnTutorial.addEventListener('click', () => this.cb.onStartTutorial());
    this.el.btnTutSkip.addEventListener('click', () => this.cb.onFinishTutorial());
    this.el.btnTutNext.addEventListener('click', () => this.cb.onFinishTutorial());

    const isDebugMode = (() => {
      try { return new URLSearchParams(window.location.search).get('debug') === '1'; } catch { return false; }
    })();
    if (isDebugMode) {
      this.el.btnTest.classList.remove('hidden');
      this.el.btnCampTest.closest('.camp-test-wrap')?.classList.remove('hidden');
    }

    this.el.btnTest.addEventListener('click', () => this.toggleTestPanel());
    this.el.btnTestClose.addEventListener('click', () => this.setTestPanelOpen(false));
    this.initDraggableTestPanel();
    this.el.testPanel.querySelectorAll('[data-test-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.cb.onTestAction(btn.dataset.testAction);
      });
    });

    this.el.btnSpriteClose.addEventListener('click', () => this.closeSpriteModal());
    this.el.spriteModeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        this.spritePreviewMode = btn.dataset.spriteMode;
        this.el.spriteModeBtns.forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    this.el.btnMusic.addEventListener('click', () => this.cb.onToggleMusic());

    this.el.btnPause.addEventListener('click', () => this.cb.onTogglePause());
    this.el.btnResume.addEventListener('click', () => this.cb.onTogglePause());
    this.el.btnPauseSettings.addEventListener('click', () => this.cb.onOpenSettings());
    this.el.btnPauseMap.addEventListener('click', () => this.cb.onOpenMap());
    this.el.btnPauseMenu.addEventListener('click', () => this.cb.onOpenMainMenu());
    this.el.btnRestartPause.addEventListener('click', () => this.cb.onRestart());
    this.el.btnRetry.addEventListener('click', () => this.cb.onRestart());
    this.el.btnDefeatMap.addEventListener('click', () => this.cb.onOpenMap());
    this.el.btnDefeatMenu.addEventListener('click', () => this.cb.onOpenMainMenu());

    this.el.btnVicMap.addEventListener('click', () => this.cb.onOpenMap());
    this.el.btnVicArmory.addEventListener('click', () => this.cb.onOpenArmoryFromVictory());
    this.el.btnVicNext.addEventListener('click', () => this.cb.onVictoryNext());

    this.el.btnCampMenu.addEventListener('click', () => this.cb.onOpenMainMenu());
    this.el.btnCampArmory.addEventListener('click', () => this.cb.onOpenArmoryFromMap('gems'));
    this.el.btnCampPlay.addEventListener('click', () => this.cb.onPlaySelectedLevel());

    this.el.btnMenuContinue.addEventListener('click', () => this.cb.onMenuContinue());
    this.el.btnMenuCampaign.addEventListener('click', () => this.cb.onOpenMap());
    this.el.btnMenuArmory.addEventListener('click', () => this.cb.onOpenArmoryFromMenu());
    if (this.el.btnMenuTutorial) {
      this.el.btnMenuTutorial.addEventListener('click', () => this.cb.onStartTutorialLevel());
    }
    this.el.btnMenuSettings.addEventListener('click', () => this.cb.onOpenSettings());

    this.el.btnSettingsX.addEventListener('click', () => this.closeSettings());
    this.el.btnSettingsClose.addEventListener('click', () => this.closeSettings());
    this.el.settingsModal.addEventListener('click', (e) => {
      if (e.target === this.el.settingsModal) this.closeSettings();
    });
    this.el.spriteModal.addEventListener('click', (e) => {
      if (e.target === this.el.spriteModal) this.closeSpriteModal();
    });
    this.el.campaignScreen.addEventListener('click', (e) => {
      if (!this.el.campTestMenu.classList.contains('hidden') && !e.target.closest('.camp-test-wrap')) {
        this.el.campTestMenu.classList.add('hidden');
      }
    });
    this.el.setMusicBtn.addEventListener('click', () => this.cb.onSettingChange('music'));
    this.el.setSfxBtn.addEventListener('click', () => this.cb.onSettingChange('sfx'));
    this.el.setShakeBtn.addEventListener('click', () => this.cb.onSettingChange('screenShake'));
    this.el.setVolRange.addEventListener('input', () => {
      this.cb.onSettingChange('volume', Number(this.el.setVolRange.value));
    });
    this.el.setTutReset.addEventListener('click', () => {
      this.cb.onSettingChange('resetTutorial');
      this.el.setTutReset.textContent = 'Сброшено';
    });
    this.el.setCampReset.addEventListener('click', () => {
      if (!this.resetConfirmArmed) {
        this.resetConfirmArmed = true;
        this.el.setCampReset.textContent = 'Подтвердить';
        this.el.setCampReset.classList.add('confirm');
        return;
      }
      this.resetConfirmArmed = false;
      this.el.setCampReset.textContent = 'Сбросить';
      this.el.setCampReset.classList.remove('confirm');
      this.cb.onSettingChange('resetCampaign');
    });
    this.el.btnCampTest.addEventListener('click', () => {
      this.el.campTestMenu.classList.toggle('hidden');
    });
    this.el.campTestMenu.querySelectorAll('[data-camp-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.el.campTestMenu.classList.add('hidden');
        this.cb.onCampaignTestAction(btn.dataset.campAction);
      });
    });

    const handleMute = () => this.cb.onToggleMute();
    this.el.btnMute.addEventListener('click', handleMute);
    this.el.btnMuteMobile.addEventListener('click', handleMute);
    if (this.el.btnSpeed) {
      this.el.btnSpeed.addEventListener('click', () => this.cb.onToggleSpeed && this.cb.onToggleSpeed());
    }
    if (this.el.btnReviveAd) {
      this.el.btnReviveAd.addEventListener('click', () => this.cb.onReviveWithAd && this.cb.onReviveWithAd());
    }
    if (this.el.btnDoubleGemsAd) {
      this.el.btnDoubleGemsAd.addEventListener('click', () => this.cb.onDoubleGemsWithAd && this.cb.onDoubleGemsWithAd());
    }
    // Dismiss touch-opened info tooltip when tapping anywhere outside info trigger
    document.addEventListener('pointerdown', (e) => {
      if (this.el.gemHoverTip && !this.el.gemHoverTip.classList.contains('hidden')) {
        if (!e.target.closest('.card-info-btn, .inv-slot.filled')) {
          this.hideGemTooltip();
        }
      }
    });

    this.el.btnShake.addEventListener('click', () => this.cb.onShakeBoard());

    this.el.thiefEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.cb.onHitThief();
    });

    for (const tab of this.el.armoryTabs) {
      tab.addEventListener('click', () => {
        this.activeShopTab = tab.dataset.tab;
        this.el.armoryTabs.forEach(t => t.classList.toggle('active', t === tab));
        this.cb.onRequestShopRefresh();
      });
    }
    this.el.btnNextStage.addEventListener('click', () => this.cb.onNextStage());
    if (this.el.btnArmoryX) {
      this.el.btnArmoryX.addEventListener('click', () => this.cb.onCloseArmory());
    }

    // Mobile slide-over drawers
    const closeDrawers = () => {
      this.el.sidebarLeft.classList.remove('open');
      this.el.sidebarRight.classList.remove('open');
      this.el.drawerBackdrop.classList.add('hidden');
    };
    this.el.btnDrawerLeft.addEventListener('click', () => {
      const opening = !this.el.sidebarLeft.classList.contains('open');
      closeDrawers();
      if (opening) {
        this.el.sidebarLeft.classList.add('open');
        this.el.drawerBackdrop.classList.remove('hidden');
      }
    });
    this.el.btnDrawerRight.addEventListener('click', () => {
      const opening = !this.el.sidebarRight.classList.contains('open');
      closeDrawers();
      if (opening) {
        this.el.sidebarRight.classList.add('open');
        this.el.drawerBackdrop.classList.remove('hidden');
      }
    });
    this.el.drawerBackdrop.addEventListener('click', closeDrawers);
    document.querySelectorAll('.drawer-close-btn').forEach(btn => {
      btn.addEventListener('click', closeDrawers);
    });
  }

  setMutedIcon(muted) {
    const svg = iconSvg(muted ? 'volumeOff' : 'volumeOn', 16);
    this.el.btnMute.innerHTML = svg;
    this.el.btnMuteMobile.innerHTML = svg;
    this.el.btnMute.classList.toggle('is-off', muted);
    this.el.btnMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
    this.el.btnMuteMobile.setAttribute('aria-pressed', muted ? 'true' : 'false');
  }

  setMusicIcon(enabled) {
    this.el.btnMusic.innerHTML = iconSvg(enabled ? 'music' : 'musicOff', 16);
    this.el.btnMusic.classList.toggle('is-off', !enabled);
    this.el.btnMusic.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    this.el.btnMusic.title = enabled ? 'Выключить музыку' : 'Включить музыку';
  }

  setSpeedMode(isFast) {
    if (!this.el.btnSpeed) return;
    this.el.btnSpeed.textContent = isFast ? '1.5×' : '1×';
    this.el.btnSpeed.classList.toggle('active', isFast);
    this.el.btnSpeed.setAttribute('aria-pressed', String(isFast));
  }

  updateArmoryUpgradeBadges(hasUpgrade) {
    const btns = [this.el.btnMenuArmory, this.el.btnCampArmory, this.el.btnVicArmory];
    for (const btn of btns) {
      if (btn) btn.classList.toggle('has-upgrade-dot', !!hasUpgrade);
    }
  }

  setTestPanelOpen(open) {
    this.el.testPanel.classList.toggle('hidden', !open);
    this.el.btnTest.classList.toggle('active', open);
    this.el.btnTest.setAttribute('aria-pressed', open ? 'true' : 'false');
  }

  toggleTestPanel() {
    const isHidden = this.el.testPanel.classList.contains('hidden');
    this.setTestPanelOpen(isHidden);
  }

  initDraggableTestPanel() {
    const panel = this.el.testPanel;
    const head = panel?.querySelector('.test-head');
    if (!panel || !head) return;

    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;

    head.addEventListener('pointerdown', (e) => {
      if (e.target.closest('#btn-test-close')) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = panel.getBoundingClientRect();
      panel.style.left = `${Math.round(rect.left)}px`;
      panel.style.top = `${Math.round(rect.top)}px`;
      panel.style.right = 'auto';
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      dragging = true;
      head.classList.add('dragging');
      head.setPointerCapture?.(e.pointerId);
    });

    head.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const w = panel.offsetWidth;
      const h = panel.offsetHeight;
      const maxX = Math.max(8, window.innerWidth - w - 8);
      const maxY = Math.max(8, window.innerHeight - Math.min(h, 80) - 8);
      const nx = Math.max(8, Math.min(maxX, e.clientX - offsetX));
      const ny = Math.max(8, Math.min(maxY, e.clientY - offsetY));
      panel.style.left = `${Math.round(nx)}px`;
      panel.style.top = `${Math.round(ny)}px`;
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      head.classList.remove('dragging');
      head.releasePointerCapture?.(e.pointerId);
    };
    head.addEventListener('pointerup', endDrag);
    head.addEventListener('pointercancel', endDrag);
  }

  setPauseVisible(paused) {
    this.el.pauseOverlay.classList.toggle('hidden', !paused);
    this.el.btnPause.innerHTML = iconSvg(paused ? 'play' : 'pause', 16);
    this.el.btnPause.setAttribute('aria-pressed', paused ? 'true' : 'false');
    if (paused) this.pushModalFocus(this.el.pauseOverlay, this.el.btnResume);
    else this.popModalFocus(this.el.pauseOverlay);
  }

  setSlowMotionUI(active) {
    this.el.slowmoVignette.classList.toggle('active', active);
    this.el.slowmoBadge.classList.toggle('hidden', !active);
  }

  renderTutorial(tutorial) {
    if (!tutorial.active) {
      this.el.tutorialCard.classList.add('hidden');
      this.el.btnShake.classList.remove('tutorial-target');
      return;
    }
    const stepData = TUTORIAL_STEPS[tutorial.step] || TUTORIAL_STEPS[0];
    this.el.tutorialCard.classList.remove('hidden');
    this.el.tutStepLabel.textContent = `Шаг ${tutorial.step + 1} из ${TUTORIAL_STEPS.length}`;
    this.el.tutTitle.textContent = stepData.title;
    this.el.tutBody.textContent = stepData.body;
    this.el.btnTutNext.classList.toggle('hidden', !stepData.btnLabel);
    if (stepData.btnLabel) this.el.btnTutNext.textContent = stepData.btnLabel;
    this.el.btnShake.classList.toggle('tutorial-target', tutorial.step === 5);

    this.el.tutDots.innerHTML = TUTORIAL_STEPS.map((_, idx) =>
      `<img class="tut-gem" src="./assets/arcade32/${idx <= tutorial.step ? 'ui_gem_on.png' : 'ui_gem_off.png'}" width="18" height="18" alt="" draggable="false" />`
    ).join('');
  }

  showWaveBanner(stage, waveNum) {
    this.el.waveBannerSub.textContent = stage === 0 ? 'Обучение' : `Этап ${stage}`;
    this.el.waveBannerTitle.textContent = `Волна ${waveNum}/3`;
    this.el.waveBanner.classList.toggle('wave-banner-tut', stage === 0);
    this.el.waveBanner.classList.remove('hidden');
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.el.waveBanner.classList.add('hidden');
    }, 2000);
  }

  updateStats(state) {
    const hp = Math.max(0, Math.ceil(state.gateHp));
    const maxHp = state.maxGateHp;
    const hpPct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    this.el.statHpText.textContent = `${hp}/${maxHp}`;
    this.el.statHpFill.style.width = `${hpPct.toFixed(1)}%`;

    if (state.shieldHp > 0 && state.shieldTimer > 0) {
      const shPct = Math.max(4, Math.min(100, (state.shieldHp / Math.max(100, state.shieldMaxHp)) * 100));
      this.el.statShieldFill.style.width = `${shPct.toFixed(1)}%`;
      if (this.el.statShieldRow) this.el.statShieldRow.classList.remove('hidden');
      this.el.statShieldText.textContent = `${Math.ceil(state.shieldHp)} · ${state.shieldTimer.toFixed(0)}с`;
    } else {
      this.el.statShieldFill.style.width = '0%';
      if (this.el.statShieldRow) this.el.statShieldRow.classList.add('hidden');
    }

    const waveDisplay = `${state.waveIndex + 1}/3`;
    const stagePrefix = state.stage === 0 ? 'Обучение' : `${state.stage}`;
    this.el.statStageWave.textContent = `${stagePrefix} · ${waveDisplay}`;
    this.el.stageWaveLabel.textContent = `${stagePrefix} · ${waveDisplay}`;
    this.el.waveCounterBadge.textContent = waveDisplay;

    this.el.statGold.textContent = state.gold;
    this.el.statDust.textContent = state.dust;
    this.el.statScore.textContent = state.score;

    this.el.mHp.textContent = `${hp}/${maxHp}`;
    this.el.mGold.textContent = state.gold;
    this.el.mDust.textContent = state.dust;

    this.renderGrimoire(state);
  }

  renderGrimoire(state) {
    const equipped = state.equippedGems || DEFAULT_EQUIPPED_GEMS;
    const levels = state.gemLevels || {};
    let html = '';
    for (let i = 0; i < 3; i++) {
      const gemId = equipped[i] || DEFAULT_EQUIPPED_GEMS[i];
      const def = GEM_DEFS[gemId] || GEM_DEFS.fire;
      const lvl = levels[gemId] || 1;
      const sock = BOARD_SOCKETS[i];
      html += `
        <div class="grimoire-row" title="${def.fullName} · ${sock.posLabel}">
          <span class="grimoire-gem-ico">
            <img src="./assets/arcade32/${def.img}?v=tut2" width="28" height="28" alt="${def.elementName}" draggable="false" />
          </span>
          <div class="grimoire-vals">
            <div class="grimoire-top">
              <span class="grimoire-name">${def.elementName}</span>
              <span class="grimoire-lvl num">Ур.${lvl}</span>
            </div>
            <div class="grimoire-nums num">${def.tiers(lvl)}</div>
          </div>
        </div>
      `;
      if (this.el.testCastBtns[i]) {
        this.el.testCastBtns[i].textContent = def.elementName;
      }
    }
    if (this.el.grimoireRows) {
      this.el.grimoireRows.innerHTML = html;
    }
  }

  updateInventory(state) {
    const items = [];
    if (state.upgrades.tower_reinforce > 0) {
      const lvl = state.upgrades.tower_reinforce;
      items.push({
        icon: 'gate',
        label: 'Стяжки ворот',
        sub: `ур. ${lvl}/4`,
        desc: `Укрепляют ворота: +${lvl * 25} к макс. здоровью башни`,
        count: `${lvl}`
      });
    }
    if (state.upgrades.tower_spikes > 0) {
      const lvl = state.upgrades.tower_spikes;
      items.push({
        icon: 'spikes',
        label: 'Шипы ворот',
        sub: `ур. ${lvl}/3`,
        desc: `Наносят ${lvl * 10} ответного урона наземным врагам при ударе по воротам`,
        count: `${lvl}`
      });
    }
    if (state.upgrades.tower_crossbow > 0) {
      const cbTier = Math.min(3, Math.max(1, state.upgrades.tower_crossbow));
      const dmg = 10 + (cbTier - 1) * 5;
      const cd = (3.9 - cbTier * 0.3).toFixed(1);
      items.push({
        icon: `crossbow${cbTier}`,
        label: 'Авто-арбалет',
        sub: `ур. ${cbTier}/3`,
        desc: `Стреляет по врагам в воздухе и на земле: ${dmg} урона раз в ${cd} с`,
        count: `${cbTier}`
      });
    }
    if (state.deckCounts.cross > 0) {
      items.push({
        icon: 'crossTile',
        label: 'Мост',
        sub: `в колоде: ${state.deckCounts.cross}`,
        desc: TILE_DEFS.cross.tooltip,
        count: `×${state.deckCounts.cross}`
      });
    }
    if (state.deckCounts.splitter > 0) {
      items.push({
        icon: 'splitterTile',
        label: 'Тройник',
        sub: `в колоде: ${state.deckCounts.splitter}`,
        desc: TILE_DEFS.splitter.tooltip,
        count: `×${state.deckCounts.splitter}`
      });
    }
    if (state.deckCounts.accumulator > 0) {
      items.push({
        icon: 'crystal',
        label: 'Накопитель',
        sub: `в колоде: ${state.deckCounts.accumulator}`,
        desc: TILE_DEFS.accumulator.tooltip,
        count: `×${state.deckCounts.accumulator}`
      });
    }

    let html = '';
    for (let i = 0; i < 6; i++) {
      const it = items[i];
      if (it) {
        html += `
          <div class="inv-slot filled" data-inv-idx="${i}">
            <span class="inv-ico">${iconSvg(it.icon, 42)}</span>
            <span class="inv-count num">${it.count}</span>
          </div>
        `;
      } else {
        html += `<div class="inv-slot"></div>`;
      }
    }
    this.el.inventoryGrid.innerHTML = html;
    this.el.inventoryGrid.querySelectorAll('.inv-slot.filled').forEach(el => {
      const it = items[Number(el.dataset.invIdx)];
      if (!it) return;
      el.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'touch') this.showInfoTooltip(it.label, it.sub, it.desc, '', e.clientX, e.clientY);
      });
      el.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'touch') this.showInfoTooltip(it.label, it.sub, it.desc, '', e.clientX, e.clientY);
      });
      el.addEventListener('pointerleave', () => this.hideGemTooltip());
      el.addEventListener('click', (e) => {
        const r = el.getBoundingClientRect();
        this.showInfoTooltip(it.label, it.sub, it.desc, '', r.left + r.width * 0.5, r.top + r.height * 0.5);
        e.stopPropagation();
      });
    });
  }

  updateWaveRoster(waveConfig) {
    const counts = new Map();
    for (const g of waveConfig.summary) {
      counts.set(g.type, (counts.get(g.type) || 0) + g.count);
    }

    let html = '';
    for (const [type, count] of counts.entries()) {
      const def = ENEMY_DEFS[type];
      const scaledHp = Math.round(def.hp * waveConfig.hpScale);
      const badgeHtml = def.badgeIcon
        ? `<span class="enemy-trait-badge" title="${def.trait}">${iconSvg(def.badgeIcon, 14)}</span>`
        : '';
      const portraitFile = def.portrait || 'enemy_goblin_scout.png';
      const displayName = def.shortName || def.name;
      html += `
        <div class="enemy-card" title="${def.name}${def.trait ? ' — ' + def.trait : ''}">
          <div class="enemy-portrait-box">
            <img class="enemy-portrait-img" src="./assets/arcade32/${portraitFile}?v=fix1" width="48" height="48" alt="${displayName}" draggable="false" />
            <span class="enemy-card-count num">×${count}</span>
          </div>
          <div class="enemy-card-info">
            <div class="enemy-card-top">
              <span class="enemy-card-name">${displayName}</span>
              ${badgeHtml}
            </div>
            <div class="enemy-card-stats num">
              <span class="ec-stat">${iconSvg('heart', 13)}<span>${scaledHp}</span></span>
              <span class="ec-stat">${iconSvg('swords', 13)}<span>${def.damage}</span></span>
            </div>
          </div>
        </div>
      `;
    }
    this.el.enemyRoster.innerHTML = html;
  }

  renderTray(tray, selectedIdx, draggingIdx, thiefSlotIdx, tutorialSlotIdx = -1) {
    this.el.traySlots.forEach((slotEl, idx) => {
      const tile = tray[idx];
      slotEl.classList.toggle('selected', idx === selectedIdx);
      slotEl.classList.toggle('dragging-source', idx === draggingIdx);
      slotEl.classList.toggle('targeted-by-thief', idx === thiefSlotIdx);
      slotEl.classList.toggle('tutorial-target', idx === tutorialSlotIdx);

      if (!tile) {
        slotEl.innerHTML = '';
        slotEl.onpointerenter = null;
        slotEl.onpointermove = null;
        slotEl.onpointerleave = null;
        return;
      }
      const def = TILE_DEFS[tile.type];
      slotEl.innerHTML = `
        <div class="tray-rotate-hint" title="Повернуть (R или повторный клик)">${iconSvg('rotate', 12)}</div>
        <div class="tray-tile-svg-wrap">${renderTileSVG(tile.type, tile.rot)}</div>
        <div class="tray-tile-badge">${def.shortName}</div>
      `;
      slotEl.onpointerenter = (e) => {
        if (e.pointerType !== 'touch' && draggingIdx === -1) {
          this.showInfoTooltip(def.name, def.isSpecial ? 'Спец-желоб' : 'Желоб', def.tooltip || '', '', e.clientX, e.clientY);
        }
      };
      slotEl.onpointermove = (e) => {
        if (e.pointerType !== 'touch' && draggingIdx === -1) {
          this.showInfoTooltip(def.name, def.isSpecial ? 'Спец-желоб' : 'Желоб', def.tooltip || '', '', e.clientX, e.clientY);
        }
      };
      slotEl.onpointerleave = () => this.hideGemTooltip();
    });
  }

  pulseTrayRotation(idx) {
    const slotEl = this.el.traySlots[idx];
    if (!slotEl) return;
    const wrap = slotEl.querySelector('.tray-tile-svg-wrap');
    if (!wrap) return;
    wrap.style.transform = 'scale(1.09)';
    setTimeout(() => {
      if (wrap) wrap.style.transform = 'scale(1)';
    }, 180);
  }

  updateDragGhost(visible, tile, clientX, clientY, isTouchDrag = false) {
    if (!visible || !tile) {
      this.el.dragGhost.classList.add('hidden');
      this.el.dragGhost.classList.remove('touch-dragging');
      this._ghostKey = null;
      return;
    }
    this.el.dragGhost.classList.remove('hidden');
    this.el.dragGhost.classList.toggle('touch-dragging', !!isTouchDrag);
    this.el.dragGhost.style.left = `${clientX}px`;
    this.el.dragGhost.style.top = `${clientY}px`;
    const key = tile.type;
    if (this._ghostKey !== key) {
      this._ghostKey = key;
      this.el.dragGhost.innerHTML = renderTileSVG(tile.type, tile.rot);
    } else {
      const img = this.el.dragGhost.querySelector('.tray-tile-img');
      if (img) img.style.transform = `rotate(${tile.rot * 90}deg)`;
    }
  }

  updateShakeCooldown(remaining, total = 9) {
    const circ = 2 * Math.PI * 35; // 219.9
    if (remaining <= 0) {
      this.el.btnShake.disabled = false;
      this.el.shakeCdText.classList.add('hidden');
      this.el.shakeCdRing.style.strokeDashoffset = '0';
    } else {
      this.el.btnShake.disabled = true;
      this.el.shakeCdText.classList.remove('hidden');
      this.el.shakeCdText.textContent = Math.ceil(remaining);
      const frac = remaining / total;
      this.el.shakeCdRing.style.strokeDashoffset = String(circ * frac);
    }
  }

  updateThiefUI(thief) {
    if (!thief.active) {
      this.el.thiefEl.classList.add('hidden');
      return;
    }
    this.el.thiefEl.classList.remove('hidden');
    const slotEl = this.el.traySlots[thief.slotIdx];
    if (slotEl) {
      const parentRect = this.el.thiefEl.parentElement.getBoundingClientRect();
      const slotRect = slotEl.getBoundingClientRect();
      const centerX = slotRect.left - parentRect.left + slotRect.width / 2;
      this.el.thiefEl.style.left = `${centerX}px`;
    }
    const circ = 2 * Math.PI * 19;
    const frac = Math.max(0, thief.timer / thief.duration);
    this.el.thiefRing.style.strokeDashoffset = String(circ * (1 - frac));
    const leftHits = 2 - thief.hits;
    this.el.thiefHitsBadge.textContent = leftHits === 2 ? 'Клик 2×' : 'Ещё 1×';
  }

  pulseThiefHit() {
    this.el.thiefEl.classList.add('hit-bounce');
    setTimeout(() => this.el.thiefEl.classList.remove('hit-bounce'), 140);
  }

  updateCircuitPreviewBadge(circuits, screenPos) {
    if (!circuits || circuits.length === 0 || !screenPos) {
      this.el.circuitPreviewBadge.classList.add('hidden');
      return;
    }
    this.el.circuitPreviewBadge.classList.remove('hidden', 'fire', 'dome', 'support', 'multi');
    this.el.circuitPreviewBadge.style.backgroundColor = '';
    this.el.circuitPreviewBadge.style.borderColor = '';
    if (circuits.length >= 2) {
      const names = circuits.map(c => `${c.runeLabel} ×${c.effectiveLength}`).join(' + ');
      this.el.circuitPreviewBadge.textContent = `${names} (75%)`;
      this.el.circuitPreviewBadge.classList.add('multi');
    } else {
      const c = circuits[0];
      const tier = getTierInfo(c.effectiveLength);
      const gemDef = c.gemDef || GEM_DEFS[c.gemId] || GEM_DEFS.fire;
      this.el.circuitPreviewBadge.textContent = `${c.runeLabel} · ×${c.effectiveLength} ${tier.label}`;
      this.el.circuitPreviewBadge.style.backgroundColor = '#281810';
      this.el.circuitPreviewBadge.style.borderColor = gemDef.hex;
    }
    this.el.circuitPreviewBadge.style.left = `${screenPos.x}px`;
    this.el.circuitPreviewBadge.style.top = `${screenPos.y}px`;
  }

  // ==================== ARMORY SHOP ====================
  openArmory(state, dustAwarded = 0, ctaLabel = 'В бой') {
    this.el.armoryModal.classList.remove('hidden');
    this.el.shopQuote.textContent = SHOPKEEPER_QUOTES[Math.floor(Math.random() * SHOPKEEPER_QUOTES.length)];
    if (dustAwarded > 0) {
      this.el.stageRewardStrip.classList.remove('hidden');
      this.el.rewardDustGain.textContent = `+${dustAwarded}`;
    } else {
      this.el.stageRewardStrip.classList.add('hidden');
    }
    this.el.btnNextStage.textContent = ctaLabel;
    this.renderArmory(state);
    this.pushModalFocus(this.el.armoryModal, this.el.btnNextStage);
  }

  setArmoryTab(tabId) {
    this.activeShopTab = tabId;
    this.el.armoryTabs.forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
  }

  closeArmory() {
    this.hideGemTooltip();
    this.el.armoryModal.classList.add('hidden');
    this.popModalFocus(this.el.armoryModal);
  }

  getTestGemChoice() {
    return {
      gemId: this.el.testGemSelect ? this.el.testGemSelect.value : 'fire',
      level: this.el.testGemLvl ? Math.max(1, Math.min(5, Number(this.el.testGemLvl.value) || 1)) : 1
    };
  }

  showInfoTooltip(title, sub, desc, extra, clientX, clientY) {
    const tip = this.el.gemHoverTip;
    if (!tip) return;
    tip.innerHTML = `
      <div class="gem-hover-tip-head">
        <span class="gem-hover-tip-name">${title}</span>
        ${sub ? `<span class="gem-hover-tip-lvl">${sub}</span>` : ''}
      </div>
      <div class="gem-hover-tip-desc">${desc}</div>
      ${extra ? `<div class="gem-hover-tip-tiers">${extra}</div>` : ''}
    `;
    tip.classList.remove('hidden');
    const pad = 12;
    const rect = tip.getBoundingClientRect();
    let left = clientX - rect.width - 14;
    if (left < pad) left = Math.min(window.innerWidth - rect.width - pad, clientX + 16);
    let top = clientY - rect.height * 0.5;
    top = Math.max(pad, Math.min(window.innerHeight - rect.height - pad, top));
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  showGemTooltip(gemId, level, clientX, clientY) {
    const def = GEM_DEFS[gemId];
    if (!def) return;
    const lvl = Math.max(1, Math.min(GEM_MAX_LEVEL, level || 1));
    this.showInfoTooltip(
      def.elementName,
      `ур. ${lvl}`,
      def.shortTooltip || def.tag,
      `5 / 6–8 / 9+: ${def.tiers(lvl)}`,
      clientX,
      clientY
    );
  }

  hideGemTooltip() {
    if (this.el.gemHoverTip) this.el.gemHoverTip.classList.add('hidden');
  }

  renderArmory(state) {
    this.el.shopGold.textContent = state.gold;
    this.el.shopDust.textContent = state.dust;

    if (this.activeShopTab === 'gems') {
      this.el.armoryItems.classList.add('gems-layout');
      this.renderGemsTab(state);
      return;
    }

    this.el.armoryItems.classList.remove('gems-layout');
    const list = SHOP_CATALOG[this.activeShopTab] || [];
    let html = '';

    for (const item of list) {
      const curLvl = this.activeShopTab === 'forge'
        ? state.deckCounts[item.tileType]
        : state.upgrades[item.id];
      const isMax = curLvl >= item.maxLevel;
      const cost = item.baseCost + curLvl * item.costStep;
      const balance = item.currency === 'dust' ? state.dust : state.gold;
      const canAfford = !isMax && balance >= cost;
      const currIco = iconSvg(item.currency === 'dust' ? 'dust' : 'coin', 18);

      let pipsHtml = '';
      for (let p = 0; p < item.maxLevel; p++) {
        pipsHtml += `<img class="shop-pip" src="./assets/arcade32/${p < curLvl ? 'ui_gem_on.png' : 'ui_gem_off.png'}" width="15" height="15" alt="" draggable="false" />`;
      }

      const cardIcon = item.id === 'tower_crossbow'
        ? `crossbow${Math.min(3, Math.max(1, curLvl + (isMax ? 0 : 1)))}`
        : item.icon;
      html += `
        <div class="shop-card" data-shop-id="${item.id}">
          <div class="shop-parchment">
            <button class="card-info-btn" data-info-shop="${item.id}" type="button" aria-label="Подробнее о ${item.name}">i</button>
            <div class="shop-card-name">${item.name}</div>
            <div class="shop-card-art">${iconSvg(cardIcon, 48)}</div>
            <div class="shop-pips">${pipsHtml}</div>
            <div class="shop-card-tag">${item.desc}</div>
          </div>
          <button
            class="shop-buy-btn ${item.currency === 'dust' ? 'dust-btn' : ''}"
            data-buy-tab="${this.activeShopTab}"
            data-buy-id="${item.id}"
            ${canAfford ? '' : 'disabled'}
          >
            ${isMax ? 'Макс.' : `<span class="num">${cost}</span>${currIco}`}
          </button>
        </div>
      `;
    }

    this.el.armoryItems.innerHTML = html;
    this.el.armoryItems.querySelectorAll('.shop-buy-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.cb.onBuyShopItem(btn.dataset.buyTab, btn.dataset.buyId);
      });
    });

    // Instant hover tooltips for Tower & Conduit upgrade cards in Armory
    const tab = this.activeShopTab;
    this.el.armoryItems.querySelectorAll('.shop-card[data-shop-id]').forEach(card => {
      const item = list.find(x => x.id === card.dataset.shopId);
      if (!item) return;
      const curLvl = tab === 'forge'
        ? state.deckCounts[item.tileType]
        : (tab === 'runes' ? state.upgrades[item.id] - 1 : state.upgrades[item.id]);
      const sub = tab === 'forge' ? `в колоде: ${curLvl}/${item.maxLevel}` : `ур. ${curLvl}/${item.maxLevel}`;
      const extra = tab === 'forge'
        ? 'Каждая покупка добавляет +1 шт. в колоду — желоб чаще выпадает в лотке'
        : '';
      card.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'touch') this.showInfoTooltip(item.name, sub, item.tooltip || item.desc, extra, e.clientX, e.clientY);
      });
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'touch') this.showInfoTooltip(item.name, sub, item.tooltip || item.desc, extra, e.clientX, e.clientY);
      });
      card.addEventListener('pointerleave', () => this.hideGemTooltip());
      const infoBtn = card.querySelector('.card-info-btn');
      if (infoBtn) {
        infoBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const r = infoBtn.getBoundingClientRect();
          this.showInfoTooltip(item.name, sub, item.tooltip || item.desc, extra, r.left + r.width * 0.5, r.top + r.height * 0.5);
        });
      }
    });
  }

  renderGemsTab(state) {
    const equipped = state.equippedGems || DEFAULT_EQUIPPED_GEMS;
    const unlocked = state.unlockedGems || { fire: true, dome: true, goblin: true };
    const levels = state.gemLevels || {};
    const currIco = iconSvg('dust', 18);
    const swapSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10h12l-3-3"/><path d="M17 14H5l3 3"/></svg>`;

    // 1) Interactive 3 Staff Sockets Tray ("Оправы посоха") aligned to the 3 carved staff holes
    const socketLeftPct = [28.155, 49.515, 70.874];
    const swapLeftPct = [38.835, 60.194];
    let socketsHtml = '';
    for (let i = 0; i < 3; i++) {
      const sock = BOARD_SOCKETS[i];
      const gemId = equipped[i] || DEFAULT_EQUIPPED_GEMS[i];
      const def = GEM_DEFS[gemId] || GEM_DEFS.fire;
      const activeCls = this.selectedGemSlot === i ? 'selected' : '';
      socketsHtml += `
        <button class="socket-slot-btn ${activeCls}" data-socket-idx="${i}" style="left:${socketLeftPct[i]}%" type="button" title="Выбрать оправу ${i + 1}">
          <span class="socket-bezel" style="--gem-hex:${def.hex}">
            <img src="./assets/arcade32/${def.img}?v=tut2" width="42" height="42" alt="${def.elementName}" draggable="false" />
          </span>
        </button>
      `;
      if (i < 2) {
        socketsHtml += `
          <button class="socket-swap-btn" data-swap-a="${i}" data-swap-b="${i + 1}" style="left:${swapLeftPct[i]}%" type="button" title="Поменять местами">
            ${swapSvg}
          </button>
        `;
      }
    }

    // 2) 3 Class Columns (Атака / Защита / Подмога) × 3 Gems each
    let colsHtml = '';
    for (const cls of GEM_CLASSES) {
      const gemsInClass = GEM_ORDER.map(id => GEM_DEFS[id]).filter(g => g.cls === cls.id);
      let cardsHtml = '';

      for (const def of gemsInClass) {
        const isUnlocked = !!unlocked[def.id];
        const eqIdx = equipped.indexOf(def.id);
        const isEquipped = eqIdx !== -1;
        const lvl = levels[def.id] || 1;
        const isMax = lvl >= GEM_MAX_LEVEL;
        const upgCost = GEM_UPGRADE_COSTS[lvl] || 85;
        const canUnlock = !isUnlocked && state.dust >= def.unlockCost;
        const canUpgrade = isUnlocked && !isMax && state.dust >= upgCost;

        let pipsHtml = '';
        for (let p = 0; p < GEM_MAX_LEVEL; p++) {
          const lit = isUnlocked && p < lvl;
          pipsHtml += `<img class="gem-pip" src="./assets/arcade32/${lit ? 'ui_gem_on.png' : 'ui_gem_off.png'}" width="12" height="12" alt="" draggable="false" />`;
        }

        let actionHtml = '';
        if (!isUnlocked) {
          actionHtml = `
            <button class="gem-action-btn dust-btn" data-unlock-gem="${def.id}" type="button" ${canUnlock ? '' : 'disabled'} title="Открыть самоцвет">
              <span class="num">${def.unlockCost}</span>${currIco}
            </button>
          `;
        } else {
          const slotBtn = isEquipped
            ? `<span class="gem-slot-pill active num">Слот ${eqIdx + 1}</span>`
            : `<button class="gem-slot-pill equip-btn" data-equip-gem="${def.id}" type="button" title="Вставить в выбранную оправу">В слот ${this.selectedGemSlot + 1}</button>`;
          const upgBtn = isMax
            ? `<span class="gem-max-pill">Макс.</span>`
            : `<button class="gem-action-btn compact dust-btn" data-upgrade-gem="${def.id}" type="button" ${canUpgrade ? '' : 'disabled'} title="Улучшить (+25%)">
                 <span class="num">${upgCost}</span>${currIco}
               </button>`;
          actionHtml = `${slotBtn}${upgBtn}`;
        }

        cardsHtml += `
          <div class="gem-mini-card ${isUnlocked ? 'unlocked' : 'locked'} ${isEquipped ? 'equipped' : ''}" data-card-gem="${def.id}">
            <button class="card-info-btn gem-info-btn" data-info-gem="${def.id}" type="button" aria-label="Подробнее о ${def.elementName}">i</button>
            <div class="gem-mini-art" style="--gem-hex:${def.hex}">
              <img src="./assets/arcade32/${def.img}?v=tut2" width="38" height="38" alt="${def.elementName}" draggable="false" />
            </div>
            <div class="gem-mini-body">
              <div class="gem-mini-name">${def.elementName}</div>
              <div class="gem-mini-pips">${pipsHtml}</div>
              <div class="gem-mini-tag">${def.tag}</div>
            </div>
            <div class="gem-mini-actions">
              ${actionHtml}
            </div>
          </div>
        `;
      }

      colsHtml += `
        <div class="gems-col">
          <div class="gems-col-head">${cls.label}</div>
          <div class="gems-col-list">${cardsHtml}</div>
        </div>
      `;
    }

    this.el.armoryItems.innerHTML = `
      <div class="staff-sockets-bar">
        <div class="sockets-bar-head">
          <div class="sockets-bar-title">Оправы посоха</div>
          <div class="sockets-hint">Выбрана оправа ${this.selectedGemSlot + 1} — нажмите на самоцвет, чтобы вставить</div>
        </div>
        <div class="staff-visual-stage">
          <img class="staff-bg-img" src="./assets/arcade32/armory_staff_bg.png?v=staff1" width="824" height="128" alt="Рунный посох" draggable="false" />
          <div class="sockets-bar-slots">${socketsHtml}</div>
        </div>
      </div>
      <div class="gems-columns">${colsHtml}</div>
    `;

    // Wire socket selection & direct click-to-swap
    this.el.armoryItems.querySelectorAll('.socket-slot-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.socketIdx);
        if (this.selectedGemSlot !== idx && this.selectedGemSlot !== -1) {
          this.selectedGemSlot = idx;
          this.renderArmory(state);
        } else {
          this.selectedGemSlot = idx;
          this.renderArmory(state);
        }
      });
    });

    this.el.armoryItems.querySelectorAll('.socket-swap-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.cb.onSwapGemSockets(Number(btn.dataset.swapA), Number(btn.dataset.swapB));
      });
    });

    this.el.armoryItems.querySelectorAll('[data-unlock-gem]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.cb.onUnlockGem(btn.dataset.unlockGem, this.selectedGemSlot);
      });
    });

    this.el.armoryItems.querySelectorAll('[data-upgrade-gem]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.cb.onUpgradeGem(btn.dataset.upgradeGem);
      });
    });

    this.el.armoryItems.querySelectorAll('[data-equip-gem]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.cb.onEquipGem(this.selectedGemSlot, btn.dataset.equipGem);
      });
    });

    // Clicking anywhere on an unlocked card equips it into the selected socket
    this.el.armoryItems.querySelectorAll('.gem-mini-card.unlocked').forEach(card => {
      card.addEventListener('click', () => {
        this.cb.onEquipGem(this.selectedGemSlot, card.dataset.cardGem);
      });
    });

    // Concise instant hover tooltips for all gem cards & equipped sockets in Armory
    this.el.armoryItems.querySelectorAll('.gem-mini-card').forEach(card => {
      const gid = card.dataset.cardGem;
      const gLvl = state.gemLevels[gid] || 1;
      card.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'touch') this.showGemTooltip(gid, gLvl, e.clientX, e.clientY);
      });
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'touch') this.showGemTooltip(gid, gLvl, e.clientX, e.clientY);
      });
      card.addEventListener('pointerleave', () => this.hideGemTooltip());
    });
    this.el.armoryItems.querySelectorAll('.socket-slot-btn').forEach(btn => {
      const idx = Number(btn.dataset.socketIdx);
      const gid = state.equippedGems[idx] || DEFAULT_EQUIPPED_GEMS[idx];
      const gLvl = state.gemLevels[gid] || 1;
      btn.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'touch') this.showGemTooltip(gid, gLvl, e.clientX, e.clientY);
      });
      btn.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'touch') this.showGemTooltip(gid, gLvl, e.clientX, e.clientY);
      });
      btn.addEventListener('pointerleave', () => this.hideGemTooltip());
    });

    // Touch-friendly 'i' buttons on gem cards
    this.el.armoryItems.querySelectorAll('.gem-info-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const gid = btn.dataset.infoGem;
        const gLvl = (state.gemLevels && state.gemLevels[gid]) || 1;
        const r = btn.getBoundingClientRect();
        this.showGemTooltip(gid, gLvl, r.left + r.width * 0.5, r.top + r.height * 0.5);
      });
    });
  }

  // ==================== DEFEAT MODAL ====================
  showDefeat(state, canRevive = false) {
    this.el.defStage.textContent = `${state.stage} · ${state.waveIndex + 1}/3`;
    this.el.defKills.textContent = state.stats.kills;
    this.el.defCasts.textContent = state.stats.casts;
    this.el.defMaxChain.textContent = state.stats.maxChain;
    this.el.defScore.textContent = state.score;
    if (this.el.btnReviveAd) {
      this.el.btnReviveAd.classList.toggle('hidden', !canRevive);
      this.el.btnReviveAd.disabled = false;
    }
    this.el.defeatModal.classList.remove('hidden');
    this.pushModalFocus(this.el.defeatModal, canRevive ? this.el.btnReviveAd : this.el.btnRetry);
  }

  hideDefeat() {
    this.el.defeatModal.classList.add('hidden');
    this.popModalFocus(this.el.defeatModal);
  }

  // ==================== VICTORY MODAL ====================
  showVictory({ levelId, stars, hpPct, gemsEarned, score, hasNext, canDoubleGems = false }) {
    this.el.vicTitle.textContent = levelId >= CAMPAIGN_LEVELS.length ? 'Кампания пройдена' : 'Уровень пройден';
    this.el.vicLevel.textContent = `${levelId}/${CAMPAIGN_LEVELS.length}`;
    this.el.vicHp.textContent = `${Math.round(hpPct * 100)}%`;
    this.el.vicGems.textContent = `+${gemsEarned}`;
    this.el.vicScore.textContent = score;
    if (this.el.btnDoubleGemsAd) {
      const showDouble = canDoubleGems && gemsEarned > 0;
      this.el.btnDoubleGemsAd.classList.toggle('hidden', !showDouble);
      this.el.btnDoubleGemsAd.disabled = false;
      if (this.el.btnDoubleGemsLabel) {
        this.el.btnDoubleGemsLabel.textContent = `×2 самоцветов (+${gemsEarned})`;
      }
    }

    let starsHtml = '';
    for (let i = 1; i <= 3; i++) {
      const lit = i <= stars;
      const cls = i === 2 ? 'center-star' : '';
      starsHtml += `<img class="${cls}" src="./assets/arcade32/${lit ? 'map_star_on.png' : 'map_star_off.png'}" width="48" height="48" alt="" draggable="false" />`;
    }
    this.el.vicStars.innerHTML = starsHtml;
    this.el.btnVicNext.classList.toggle('hidden', !hasNext);
    this.el.victoryModal.classList.remove('hidden');
    this.pushModalFocus(this.el.victoryModal, hasNext ? this.el.btnVicNext : this.el.btnVicMap);
  }

  hideVictory() {
    this.el.victoryModal.classList.add('hidden');
    this.popModalFocus(this.el.victoryModal);
  }

  // ==================== CAMPAIGN ADVENTURE MAP ====================
  showCampaignMap(state, campaign, selectedLevelId) {
    this.el.campaignScreen.classList.remove('hidden');
    this.el.campTestMenu.classList.add('hidden');
    this.renderCampaignMap(state, campaign, selectedLevelId);
  }

  hideCampaignMap() {
    this.el.campaignScreen.classList.add('hidden');
    this.el.campTestMenu.classList.add('hidden');
  }

  // ==================== MAIN MENU & SETTINGS ====================
  showMainMenu(campaign) {
    this.el.mainMenuScreen.classList.remove('hidden');
    this.renderMainMenu(campaign);
  }

  hideMainMenu() {
    this.el.mainMenuScreen.classList.add('hidden');
  }

  renderMainMenu(campaign) {
    const totalStars = Object.values(campaign.stars || {}).reduce((s, v) => s + (Number(v) || 0), 0);
    this.el.menuProgLevel.textContent = `Ур. ${campaign.unlockedMax}/${CAMPAIGN_LEVELS.length}`;
    this.el.menuProgStars.textContent = `${totalStars}/${CAMPAIGN_LEVELS.length * 3}`;
    if (this.el.menuContinueLabel) {
      this.el.menuContinueLabel.textContent = (campaign.unlockedMax <= 1 && totalStars === 0)
        ? 'Начать игру'
        : 'Продолжить';
    }
  }

  openSettings(settings) {
    this.resetConfirmArmed = false;
    this.el.setTutReset.textContent = 'Показать снова';
    this.el.setCampReset.textContent = 'Сбросить';
    this.el.setCampReset.classList.remove('confirm');
    this.renderSettings(settings);
    this.el.settingsModal.classList.remove('hidden');
    this.pushModalFocus(this.el.settingsModal, this.el.btnSettingsClose);
  }

  closeSettings() {
    this.el.settingsModal.classList.add('hidden');
    this.popModalFocus(this.el.settingsModal);
  }

  renderSettings(settings) {
    this.el.setMusicBtn.textContent = settings.music ? 'Вкл' : 'Выкл';
    this.el.setMusicBtn.classList.toggle('on', settings.music);
    this.el.setMusicBtn.classList.toggle('off', !settings.music);

    this.el.setSfxBtn.textContent = settings.sfx ? 'Вкл' : 'Выкл';
    this.el.setSfxBtn.classList.toggle('on', settings.sfx);
    this.el.setSfxBtn.classList.toggle('off', !settings.sfx);

    this.el.setShakeBtn.textContent = settings.screenShake ? 'Вкл' : 'Выкл';
    this.el.setShakeBtn.classList.toggle('on', settings.screenShake);
    this.el.setShakeBtn.classList.toggle('off', !settings.screenShake);

    this.el.setVolRange.value = String(settings.volume);
    this.el.setVolVal.textContent = `${settings.volume}%`;
  }

  renderCampaignMap(state, campaign, selectedLevelId) {
    this.el.campGold.textContent = state.gold;
    this.el.campDust.textContent = state.dust;

    const totalStars = Object.values(campaign.stars || {}).reduce((s, v) => s + (Number(v) || 0), 0);
    this.el.campStarsTotal.textContent = `${totalStars}/${CAMPAIGN_LEVELS.length * 3}`;

    // 1) Render smooth dashed Bezier road trail SVG segments
    let pathsHtml = '';
    for (let i = 0; i < CAMPAIGN_LEVELS.length - 1; i++) {
      const a = CAMPAIGN_LEVELS[i];
      const b = CAMPAIGN_LEVELS[i + 1];
      const ctrl = CAMPAIGN_ROAD_CONTROLS[i] || { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      const unlockedSeg = b.id <= campaign.unlockedMax;
      const d = `M ${a.x} ${a.y} Q ${ctrl.cx} ${ctrl.cy} ${b.x} ${b.y}`;
      pathsHtml += `
        <path d="${d}" fill="none" stroke="rgba(22, 13, 8, 0.72)" stroke-width="1.35" stroke-dasharray="1.8 1.5" stroke-linecap="round" />
        <path d="${d}" fill="none" stroke="${unlockedSeg ? '#ffd86b' : 'rgba(210, 196, 174, 0.42)'}" stroke-width="${unlockedSeg ? '0.82' : '0.55'}" stroke-dasharray="1.8 1.5" stroke-linecap="round" />
      `;
    }
    this.el.campaignTrailSvg.innerHTML = pathsHtml;

    // 2) Render 10 interactive level nodes along the painted road
    let nodesHtml = '';
    for (const lvl of CAMPAIGN_LEVELS) {
      const isUnlocked = lvl.id <= campaign.unlockedMax;
      const earnedStars = campaign.stars?.[lvl.id] || 0;
      const isCompleted = earnedStars > 0;
      const isCurrentNext = isUnlocked && !isCompleted && lvl.id === campaign.unlockedMax;
      const isSelected = lvl.id === selectedLevelId;

      let sprite = 'map_node_locked.png';
      if (lvl.isBoss && isUnlocked) sprite = 'map_node_boss.png';
      else if (isCompleted) sprite = 'map_node_done.png';
      else if (isUnlocked) sprite = 'map_node_unlocked.png';

      let starsStrip = '';
      if (isCompleted) {
        let sImgs = '';
        for (let s = 1; s <= 3; s++) {
          sImgs += `<img src="./assets/arcade32/${s <= earnedStars ? 'map_star_on.png' : 'map_star_off.png'}" width="12" height="12" alt="" draggable="false" />`;
        }
        starsStrip = `<span class="camp-node-stars">${sImgs}</span>`;
      }

      const pointer = isCurrentNext ? `<span class="camp-node-pointer" aria-hidden="true"></span>` : '';
      const clsList = [
        'camp-node',
        isUnlocked ? 'unlocked' : 'locked',
        isCompleted ? 'completed' : '',
        isSelected ? 'selected' : '',
        lvl.isBoss ? 'is-boss' : ''
      ].filter(Boolean).join(' ');

      nodesHtml += `
        <button
          class="${clsList}"
          data-level-id="${lvl.id}"
          style="left: ${lvl.x}%; top: ${lvl.y}%;"
          type="button"
          title="${lvl.id}. ${lvl.name}"
        >
          ${pointer}
          <img class="camp-node-bg" src="./assets/arcade32/${sprite}" width="64" height="64" alt="" draggable="false" />
          <span class="camp-node-num num">${isUnlocked ? lvl.id : iconSvg('lock', 16)}</span>
          ${starsStrip}
        </button>
      `;
    }
    this.el.campaignNodesLayer.innerHTML = nodesHtml;
    this.el.campaignNodesLayer.querySelectorAll('.camp-node').forEach(btn => {
      btn.addEventListener('click', () => {
        this.cb.onSelectCampaignLevel(Number(btn.dataset.levelId));
      });
    });

    // 3) Render selected level compact briefing bar
    const sel = getCampaignLevel(selectedLevelId);
    const selUnlocked = sel.id <= campaign.unlockedMax;
    const selStars = campaign.stars?.[sel.id] || 0;

    this.el.campLvlBadge.textContent = sel.isBoss ? `Босс · ${sel.id}` : `Ур. ${sel.id}`;
    this.el.campLvlName.textContent = sel.name;
    this.el.campLvlBiome.textContent = sel.biome;
    this.el.campLvlWaves.textContent = `${sel.waves.length} волны`;
    this.el.campLvlReward.textContent = `+${sel.gemReward}`;

    let detailStars = '';
    for (let s = 1; s <= 3; s++) {
      detailStars += `<img src="./assets/arcade32/${s <= selStars ? 'map_star_on.png' : 'map_star_off.png'}" width="18" height="18" alt="" draggable="false" />`;
    }
    this.el.campLvlStars.innerHTML = detailStars;

    this.el.campLvlEnemies.innerHTML = sel.enemies.map(type => {
      const def = ENEMY_DEFS[type];
      return `
        <span class="camp-enemy-ico" title="${def.name}${def.trait ? ' — ' + def.trait : ''}">
          <img src="./assets/arcade32/${def.portrait}?v=fix1" width="32" height="32" alt="${def.shortName}" draggable="false" />
        </span>
      `;
    }).join('');

    this.el.btnCampPlay.disabled = !selUnlocked;
    this.el.btnCampPlay.textContent = selUnlocked
      ? (selStars > 0 ? 'Переиграть' : 'В бой')
      : `Пройдите ур. ${Math.max(1, sel.id - 1)}`;
  }

  // ==================== SPRITE SHEET PREVIEW MODAL ====================
  openSpriteModal() {
    this.el.spriteModal.classList.remove('hidden');
    this.pushModalFocus(this.el.spriteModal, this.el.btnSpriteClose);
    if (this.spritePreviewRaf) cancelAnimationFrame(this.spritePreviewRaf);
    const charIds = Object.keys(SPRITE_META);
    const ctx = this.el.spritePreviewCanvas.getContext('2d');
    const renderLoop = (now) => {
      if (this.el.spriteModal.classList.contains('hidden')) return;
      const t = now / 1000;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 700, 104);
      ctx.fillStyle = '#3d5939';
      ctx.fillRect(0, 82, 700, 22);
      charIds.forEach((id, idx) => {
        const cx = 50 + idx * 100;
        const cy = id === 'dragon' ? 50 : 88;
        let state = 'walk';
        if (this.spritePreviewMode === 'attack') {
          state = (Math.floor(t * 2.4) % 2 === 0) ? 'attack_windup' : 'attack_strike';
        } else if (this.spritePreviewMode === 'hurt') {
          state = 'hurt';
        }
        sprites.draw(ctx, id, state, t, cx, cy, {
          scale: id === 'dragon' || id === 'battering_ram' ? 0.50 : 0.48,
          hitFlash: this.spritePreviewMode === 'hurt' && (Math.floor(t * 6) % 2 === 0)
        });
      });
      this.spritePreviewRaf = requestAnimationFrame(renderLoop);
    };
    this.spritePreviewRaf = requestAnimationFrame(renderLoop);
  }

  closeSpriteModal() {
    this.el.spriteModal.classList.add('hidden');
    this.popModalFocus(this.el.spriteModal);
    if (this.spritePreviewRaf) {
      cancelAnimationFrame(this.spritePreviewRaf);
      this.spritePreviewRaf = null;
    }
  }
}
