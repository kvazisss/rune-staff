// Unified Platform SDK Adapter for "Рунный посох"
// Exact official Pikabu Games SDK (PkbSDK: https://games.pikabu.ru/sdk/sdk.js):
// - PkbSDK.init() -> sdk
// - sdk.storage.get('campaign') / sdk.storage.set('campaign', data) / sdk.storage.flush()
// - sdk.ads.preloader (mobile only, before sdk.gameStarted())
// - sdk.gameStarted()
// - sdk.ads.rewarded.isSupported / canShow() / show() -> { rendered, reward }
// Also keeps GamePush (window.gp) compatibility and safe local fallback.

class AdsManager {
  constructor() {
    this.pkb = null;
    this.gp = null;
    this.ready = false;
    this.language = 'ru';
    this._busy = false;
    this._gameStartSent = false;
    this._gameStartDispatched = false;
    this._preloaderShown = false;
    this._pkbReadyToStart = false;
    this._gameplayActive = false;
    this._pkbInitStarted = false;
    this._gpAttached = false;
    this._lastFlushAt = 0;
    this._handlers = {
      onPause: null,
      onResume: null,
      onSoundChange: null,
      onCloudLoaded: null,
      onLanguageDetected: null
    };
    this._init();
  }

  _init() {
    if (typeof window === 'undefined') return;

    // Required by Pikabu Games: pause & mute audio on tab switch / window blur
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this._emitPause('visibility');
      } else if (!this._busy) {
        this._emitResume('visibility');
      }
    });
    window.addEventListener('blur', () => this._emitPause('blur'));
    window.addEventListener('focus', () => {
      if (document.visibilityState !== 'hidden' && !this._busy) {
        this._emitResume('focus');
      }
    });

    // 1) Native Pikabu Games SDK (PkbSDK)
    window.__onPkbSdkLoaded = () => this._initPikabuSDK();
    if (window.PkbSDK) {
      this._initPikabuSDK();
    }

    // 2) Fallback: GamePush SDK if injected externally
    if (window.gp) {
      this._attachGP(window.gp);
    } else {
      const prevReady = window.onGPInit;
      window.onGPInit = (gp) => {
        this._attachGP(gp);
        if (typeof prevReady === 'function') prevReady(gp);
      };
    }
  }

  async _initPikabuSDK() {
    if (this._pkbInitStarted || typeof window === 'undefined' || !window.PkbSDK) return;
    this._pkbInitStarted = true;
    try {
      const sdk = await window.PkbSDK.init();
      if (!sdk) return;
      this.pkb = sdk;
      this.ready = true;
      this.language = 'ru';

      // 1) Load cloud save synchronously from Pikabu sdk.storage
      const cloud = this._loadPikabuSave();
      if (cloud && typeof this._handlers.onCloudLoaded === 'function') {
        this._handlers.onCloudLoaded(cloud);
      }

      // 2) Optional mobile preloader ad BEFORE sdk.gameStarted()
      try {
        const pre = sdk.ads && sdk.ads.preloader;
        if (!this._preloaderShown && pre && pre.isSupported && typeof pre.canShow === 'function') {
          const can = await pre.canShow();
          if (can) {
            this._preloaderShown = true;
            this._busy = true;
            this._emitPause('ad');
            try {
              await pre.show();
            } finally {
              this._busy = false;
              this._emitResume('ad');
            }
          }
        }
      } catch {}

      // 3) Signal gameStarted() once game & first screen are ready
      this._pkbReadyToStart = true;
      if (this._gameStartSent) {
        this._sendGameStartNow();
      }
    } catch {
      // Safe fallback outside Pikabu host or with adblockers
    }
  }

  _loadPikabuSave() {
    if (!this.pkb || !this.pkb.storage || typeof this.pkb.storage.get !== 'function') return null;
    try {
      const data = this.pkb.storage.get('campaign');
      if (!data) return null;
      return typeof data === 'string' ? JSON.parse(data) : data;
    } catch {
      return null;
    }
  }

  async _attachGP(gp) {
    if (!gp || this._gpAttached) return;
    this._gpAttached = true;
    this.gp = gp;
    this.ready = true;

    try {
      const rawLang = String(gp.language || 'ru').toLowerCase().slice(0, 2);
      this.language = rawLang === 'ru' ? 'ru' : 'en';
      if (typeof this._handlers.onLanguageDetected === 'function') {
        this._handlers.onLanguageDetected(this.language);
      }
    } catch {}

    try {
      if (gp.ads && typeof gp.ads.on === 'function') {
        gp.ads.on('start', () => this._emitPause('ad'));
        gp.ads.on('close', () => this._emitResume('ad'));
      }
      if (typeof gp.on === 'function') {
        gp.on('pause', () => this._emitPause('gp'));
        gp.on('resume', () => this._emitResume('gp'));
      }
      if (gp.sounds && typeof gp.sounds.on === 'function') {
        gp.sounds.on('mute', () => this._emitSound('all', true));
        gp.sounds.on('unmute', () => this._emitSound('all', false));
        gp.sounds.on('mute:sfx', () => this._emitSound('sfx', true));
        gp.sounds.on('unmute:sfx', () => this._emitSound('sfx', false));
        gp.sounds.on('mute:music', () => this._emitSound('music', true));
        gp.sounds.on('unmute:music', () => this._emitSound('music', false));
      }
    } catch {}

    try {
      if (gp.player && gp.player.ready) await gp.player.ready;
    } catch {}

    const cloud = this.loadCloudSave();
    if (cloud && typeof this._handlers.onCloudLoaded === 'function') {
      this._handlers.onCloudLoaded(cloud);
    }

    if (!this._preloaderShown && gp.ads && typeof gp.ads.showPreloader === 'function') {
      this._preloaderShown = true;
      try { await gp.ads.showPreloader(); } catch {}
    }

    this._sendGameStartNow();
  }

  setLifecycleHandlers({ onPause, onResume, onSoundChange, onCloudLoaded, onLanguageDetected }) {
    this._handlers.onPause = onPause || null;
    this._handlers.onResume = onResume || null;
    this._handlers.onSoundChange = onSoundChange || null;
    this._handlers.onCloudLoaded = onCloudLoaded || null;
    this._handlers.onLanguageDetected = onLanguageDetected || null;

    if (this.pkb) {
      const cloud = this._loadPikabuSave();
      if (cloud && typeof this._handlers.onCloudLoaded === 'function') {
        this._handlers.onCloudLoaded(cloud);
      }
    }
  }

  _emitPause(reason) {
    if (typeof this._handlers.onPause === 'function') this._handlers.onPause(reason);
  }

  _emitResume(reason) {
    if (typeof this._handlers.onResume === 'function') this._handlers.onResume(reason);
  }

  _emitSound(channel, muted) {
    if (typeof this._handlers.onSoundChange === 'function') this._handlers.onSoundChange(channel, muted);
  }

  syncSoundToggle(channel, enabled) {
    if (!this.gp || !this.gp.sounds) return;
    try {
      if (channel === 'sfx') {
        if (enabled && typeof this.gp.sounds.unmuteSFX === 'function') this.gp.sounds.unmuteSFX();
        else if (!enabled && typeof this.gp.sounds.muteSFX === 'function') this.gp.sounds.muteSFX();
      } else if (channel === 'music') {
        if (enabled && typeof this.gp.sounds.unmuteMusic === 'function') this.gp.sounds.unmuteMusic();
        else if (!enabled && typeof this.gp.sounds.muteMusic === 'function') this.gp.sounds.muteMusic();
      }
    } catch {}
  }

  signalGameReady() {
    this._gameStartSent = true;
    if ((this.pkb && this._pkbReadyToStart) || (this.gp && this._preloaderShown)) {
      this._sendGameStartNow();
    }
  }

  _sendGameStartNow() {
    if (this._gameStartDispatched) return;
    if (this.pkb) {
      this._gameStartDispatched = true;
      try {
        if (typeof this.pkb.gameStarted === 'function') {
          this.pkb.gameStarted();
        }
      } catch {}
      return;
    }
    if (this.gp) {
      this._gameStartDispatched = true;
      try {
        if (typeof this.gp.gameStart === 'function') this.gp.gameStart();
      } catch {}
    }
  }

  setGameplayState(active) {
    const next = !!active;
    if (this._gameplayActive === next) return;
    this._gameplayActive = next;
    if (this.gp) {
      try {
        if (next && typeof this.gp.gameplayStart === 'function') this.gp.gameplayStart();
        else if (!next && typeof this.gp.gameplayStop === 'function') this.gp.gameplayStop();
      } catch {}
    }
  }

  isRewardedAvailable() {
    if (this.pkb) {
      return !!(this.pkb.ads && this.pkb.ads.rewarded && this.pkb.ads.rewarded.isSupported);
    }
    if (this.gp) {
      if (!this.gp.ads) return false;
      if (typeof this.gp.ads.isRewardedAvailable === 'boolean') return this.gp.ads.isRewardedAvailable;
      return typeof this.gp.ads.showRewardedVideo === 'function';
    }
    return true;
  }

  async showRewarded(placement = 'reward') {
    if (this._busy) return false;

    // 1) Official Pikabu Games SDK Rewarded Ad (sdk.ads.rewarded.canShow() + show() -> { rendered, reward })
    if (this.pkb && this.pkb.ads && this.pkb.ads.rewarded) {
      const rw = this.pkb.ads.rewarded;
      if (!rw.isSupported) return false;
      this._busy = true;
      this._emitPause('ad');
      try {
        if (typeof rw.canShow === 'function') {
          const can = await rw.canShow();
          if (!can) return false;
        }
        const res = await rw.show();
        return !!(res && res.reward === true);
      } catch {
        return false;
      } finally {
        this._busy = false;
        this._emitResume('ad');
      }
    }

    // 2) GamePush SDK Rewarded Ad
    if (this.gp && this.gp.ads && typeof this.gp.ads.showRewardedVideo === 'function') {
      this._busy = true;
      this._emitPause('ad');
      try {
        const res = await this.gp.ads.showRewardedVideo({ id: placement });
        if (res === true) return true;
        if (res && typeof res === 'object' && res.success === true) return true;
        return false;
      } catch {
        return false;
      } finally {
        this._busy = false;
        this._emitResume('ad');
      }
    }

    // 3) Standalone / local preview fallback
    this._busy = true;
    await new Promise((r) => setTimeout(r, 320));
    this._busy = false;
    return true;
  }

  syncSave(payload) {
    // 1) Official Pikabu Games SDK Storage (sync local cache + throttled flush)
    if (this.pkb && this.pkb.storage && typeof this.pkb.storage.set === 'function') {
      try {
        this.pkb.storage.set('campaign', payload);
        const now = Date.now();
        if (typeof this.pkb.storage.flush === 'function' && now - this._lastFlushAt >= 4000) {
          this._lastFlushAt = now;
          this.pkb.storage.flush().catch(() => {});
        }
      } catch {}
    }

    // 2) GamePush Player Sync
    if (this.gp && this.gp.player) {
      try {
        if (typeof this.gp.player.set === 'function') {
          this.gp.player.set('campaign_json', JSON.stringify(payload));
          const totalStars = Object.values(payload.stars || {}).reduce((s, v) => s + (Number(v) || 0), 0);
          this.gp.player.set('score', totalStars * 100 + (Number(payload.gold) || 0));
        }
        if (typeof this.gp.player.sync === 'function') {
          this.gp.player.sync().catch(() => {});
        }
      } catch {}
    }
  }

  loadCloudSave() {
    if (this.pkb) return this._loadPikabuSave();
    if (this.gp && this.gp.player && typeof this.gp.player.get === 'function') {
      try {
        const raw = this.gp.player.get('campaign_json');
        if (raw && typeof raw === 'string') return JSON.parse(raw);
      } catch {}
    }
    return null;
  }
}

export const ads = new AdsManager();
