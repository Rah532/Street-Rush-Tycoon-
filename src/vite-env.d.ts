/// <reference types="vite/client" />

interface CrazyGamesAdCallbacks {
  adStarted: () => void;
  adFinished: () => void;
  adError: (error: { code?: string; message?: string }) => void;
}

interface CrazyGamesSdk {
  init: () => Promise<void>;
  environment: 'local' | 'crazygames' | 'disabled' | 'uninitialized';
  game: {
    gameplayStart: () => void;
    gameplayStop: () => void;
    loadingStart: () => void;
    loadingStop: () => void;
    happytime: () => void;
  };
  ad: {
    requestAd: (type: 'midgame' | 'rewarded', callbacks: CrazyGamesAdCallbacks) => void;
  };
}

interface Window {
  CrazyGames?: {
    SDK: CrazyGamesSdk;
  };
}
