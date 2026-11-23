import { useCallback, useEffect, useState } from 'react';
import {
  POCKET_DISMISS_STORAGE_KEY,
  POCKET_INTERACTION_STORAGE_KEY,
  PocketInstallPlatform,
  detectStandaloneMode,
  resolvePocketInstallPlatform,
  shouldShowPocketEditionPrompt,
} from '../utils/pocketEditionPwa';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() =>
    typeof window !== 'undefined' ? detectStandaloneMode(window as any) : false
  );
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    try {
      return typeof localStorage !== 'undefined' &&
        localStorage.getItem(POCKET_DISMISS_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [hasMeaningfulInteraction, setHasMeaningfulInteraction] = useState<boolean>(() => {
    try {
      return typeof sessionStorage !== 'undefined' &&
        sessionStorage.getItem(POCKET_INTERACTION_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsInstalled(detectStandaloneMode(window as any));

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const handleMeaningfulCreation = () => {
      setHasMeaningfulInteraction(true);
      try {
        sessionStorage.setItem(POCKET_INTERACTION_STORAGE_KEY, 'true');
      } catch {}
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('mimi:meaningful-creation', handleMeaningfulCreation);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('mimi:meaningful-creation', handleMeaningfulCreation);
    };
  }, []);

  const install = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  const dismiss = useCallback(() => {
    setIsDismissed(true);
    try {
      localStorage.setItem(POCKET_DISMISS_STORAGE_KEY, 'true');
    } catch {}
  }, []);

  const recordMeaningfulInteraction = useCallback(() => {
    setHasMeaningfulInteraction(true);
    try {
      sessionStorage.setItem(POCKET_INTERACTION_STORAGE_KEY, 'true');
    } catch {}
  }, []);

  const platform: PocketInstallPlatform = resolvePocketInstallPlatform(
    typeof navigator !== 'undefined' ? navigator.userAgent : '',
    Boolean(deferredPrompt)
  );

  const canShowQuietInvitation = shouldShowPocketEditionPrompt({
    isStandalone: isInstalled,
    isDismissed,
    hasMeaningfulInteraction,
  });

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isDismissed,
    hasMeaningfulInteraction,
    canShowQuietInvitation,
    platform,
    install,
    dismiss,
    recordMeaningfulInteraction,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
