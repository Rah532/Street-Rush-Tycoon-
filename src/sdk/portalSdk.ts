export type PortalEnvironment = 'local' | 'crazygames' | 'disabled' | 'unavailable';

export interface AdHooks {
  onPause: () => void;
  onResume: () => void;
}

let environment: PortalEnvironment = 'unavailable';
let initialized = false;
let initPromise: Promise<void> | null = null;
let gameplayActive = false;

function sdk() {
  return window.CrazyGames?.SDK;
}

function canUseSdk(): boolean {
  return initialized && (environment === 'local' || environment === 'crazygames');
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export function getPortalEnvironment(): PortalEnvironment {
  return environment;
}

export function initPortalSdk(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const api = sdk();
    if (!api) {
      environment = 'unavailable';
      return;
    }
    try {
      await withTimeout(api.init(), 2800);
      const env = api.environment;
      if (env === 'local' || env === 'crazygames') {
        environment = env;
        initialized = true;
        try {
          api.game.loadingStart();
          api.game.loadingStop();
        } catch {
          // Ignore SDK event errors so GitHub Pages stays quiet.
        }
      } else {
        environment = 'disabled';
      }
    } catch {
      environment = sdk() ? 'disabled' : 'unavailable';
      initialized = false;
    }
  })();
  return initPromise;
}

export function gameplayStart(): void {
  if (!canUseSdk() || gameplayActive) return;
  gameplayActive = true;
  try {
    sdk()?.game.gameplayStart();
  } catch {
    gameplayActive = false;
  }
}

export function gameplayStop(): void {
  if (!canUseSdk() || !gameplayActive) return;
  gameplayActive = false;
  try {
    sdk()?.game.gameplayStop();
  } catch {
    // Safe no-op outside a live CrazyGames session.
  }
}

export function happytime(): void {
  if (!canUseSdk()) return;
  try {
    sdk()?.game.happytime();
  } catch {
    // Safe no-op outside a live CrazyGames session.
  }
}

function simulateRewardedAd(hooks: AdHooks): Promise<boolean> {
  hooks.onPause();
  return new Promise((resolve) => {
    window.setTimeout(() => {
      hooks.onResume();
      resolve(true);
    }, 850);
  });
}

export function requestRewardedAd(hooks: AdHooks): Promise<boolean> {
  if (!canUseSdk()) {
    return simulateRewardedAd(hooks);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (rewarded: boolean) => {
      if (settled) return;
      settled = true;
      hooks.onResume();
      resolve(rewarded);
    };

    try {
      hooks.onPause();
      sdk()?.ad.requestAd('rewarded', {
        adStarted: () => {
          hooks.onPause();
        },
        adFinished: () => finish(true),
        adError: () => finish(false),
      });
    } catch {
      finish(false);
    }
  });
}
