import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  chunkStringsForTranslation,
  getTranslationLanguage,
  normalizeLanguageCode,
  shouldTranslateUiText,
  SUPPORTED_TRANSLATION_LANGUAGES,
  TranslationLanguage,
} from '../utils/liveTranslation';
import { getActiveByokRequestHeaders } from '../utils/byokVault';
import { getAuthenticatedBearerHeaders } from '../services/commerceClient';

const STORAGE_LANG_KEY = 'mimi_live_translation_lang';

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'CODE',
  'PRE',
  'TEXTAREA',
  'INPUT',
  'SELECT',
  'OPTION',
  'SVG',
  'CANVAS',
  'IFRAME',
]);

export type LiveTranslationModalTab = 'app' | 'voice';

interface LiveTranslationContextValue {
  targetLanguage: string;
  languageMeta: TranslationLanguage;
  supportedLanguages: readonly TranslationLanguage[];
  isTranslating: boolean;
  translatedNodeCount: number;
  translationError: string | null;
  setTargetLanguage: (code: string) => void;
  restoreOriginalLanguage: () => void;
  retranslateCurrentView: () => void;
  translateStrings: (texts: string[], explicitLang?: string) => Promise<string[]>;
  isModalOpen: boolean;
  modalTab: LiveTranslationModalTab;
  openTranslationModal: (tab?: LiveTranslationModalTab) => void;
  closeTranslationModal: () => void;
  setModalTab: (tab: LiveTranslationModalTab) => void;
}

const LiveTranslationContext = createContext<LiveTranslationContextValue | null>(null);

function isInsideNoTranslate(node: Node | null): boolean {
  let el: HTMLElement | null =
    node?.nodeType === Node.ELEMENT_NODE
      ? (node as HTMLElement)
      : node?.parentElement || null;
  while (el) {
    if (el.getAttribute('data-no-translate') === 'true' || el.getAttribute('translate') === 'no') {
      return true;
    }
    if (SKIP_TAGS.has(el.tagName)) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

export const LiveTranslationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [targetLanguage, setTargetLanguageState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LANG_KEY);
      return normalizeLanguageCode(saved) || 'en';
    } catch {
      return 'en';
    }
  });
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedNodeCount, setTranslatedNodeCount] = useState(0);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<LiveTranslationModalTab>('app');

  // Lossless original text & attribute storage so restoring English or switching languages is instant
  const originalTextMapRef = useRef<WeakMap<Text, string>>(new WeakMap());
  const trackedNodesRef = useRef<Set<Text>>(new Set());
  const originalPlaceholderMapRef = useRef<WeakMap<HTMLElement, string>>(new WeakMap());
  const trackedPlaceholderElsRef = useRef<Set<HTMLElement>>(new Set());

  // Client-side translation cache keyed by `${lang}::${trimmedSource}`
  const cacheRef = useRef<Map<string, string>>(new Map());
  const activeRunIdRef = useRef(0);
  const isApplyingDomRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);

  const languageMeta = useMemo(() => getTranslationLanguage(targetLanguage), [targetLanguage]);

  const translateStrings = useCallback(
    async (texts: string[], explicitLang?: string): Promise<string[]> => {
      const lang = normalizeLanguageCode(explicitLang || targetLanguage) || 'en';
      if (lang === 'en' || texts.length === 0) {
        return texts;
      }

      const uniqueMissing: string[] = [];
      const seenMissing = new Set<string>();

      for (const raw of texts) {
        const trimmed = (raw || '').trim();
        if (!trimmed) continue;
        const key = `${lang}::${trimmed}`;
        if (!cacheRef.current.has(key) && !seenMissing.has(trimmed)) {
          seenMissing.add(trimmed);
          uniqueMissing.push(trimmed);
        }
      }

      if (uniqueMissing.length > 0) {
        const batches = chunkStringsForTranslation(uniqueMissing, 30, 8000);
        const byokHeaders = getActiveByokRequestHeaders();
        const authHeaders = (await getAuthenticatedBearerHeaders().catch(() => null)) || {};

        for (const batch of batches) {
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            ...authHeaders,
            ...byokHeaders,
          };
          const response = await fetch('/api/translate/batch', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              targetLanguage: lang,
              texts: batch,
            }),
          });
          if (!response.ok) {
            const errBody = await response.json().catch(() => ({}));
            throw new Error(errBody.error || `Translation failed (${response.status})`);
          }
          const data = await response.json();
          const translatedList: string[] = Array.isArray(data.translations)
            ? data.translations
            : [];
          batch.forEach((src, idx) => {
            const translated =
              typeof translatedList[idx] === 'string' && translatedList[idx].trim()
                ? translatedList[idx]
                : src;
            cacheRef.current.set(`${lang}::${src}`, translated);
          });
        }
      }

      return texts.map((raw) => {
        const trimmed = (raw || '').trim();
        if (!trimmed) return raw;
        const hit = cacheRef.current.get(`${lang}::${trimmed}`);
        if (!hit) return raw;
        // Preserve leading/trailing whitespace around inline text nodes
        const leadMatch = raw.match(/^\s*/);
        const trailMatch = raw.match(/\s*$/);
        return `${leadMatch ? leadMatch[0] : ''}${hit}${trailMatch ? trailMatch[0] : ''}`;
      });
    },
    [targetLanguage]
  );

  const restoreOriginalDom = useCallback(() => {
    isApplyingDomRef.current = true;
    try {
      trackedNodesRef.current.forEach((node) => {
        if (!node.isConnected) {
          trackedNodesRef.current.delete(node);
          return;
        }
        const orig = originalTextMapRef.current.get(node);
        if (orig !== undefined && node.nodeValue !== orig) {
          node.nodeValue = orig;
        }
      });
      trackedPlaceholderElsRef.current.forEach((el) => {
        if (!el.isConnected) {
          trackedPlaceholderElsRef.current.delete(el);
          return;
        }
        const orig = originalPlaceholderMapRef.current.get(el);
        if (orig !== undefined && el.getAttribute('placeholder') !== orig) {
          el.setAttribute('placeholder', orig);
        }
      });
      setTranslatedNodeCount(0);
    } finally {
      isApplyingDomRef.current = false;
    }
  }, []);

  const translateDomTree = useCallback(
    async (langCode: string) => {
      if (typeof document === 'undefined') return;
      const runId = ++activeRunIdRef.current;

      if (langCode === 'en') {
        restoreOriginalDom();
        setIsTranslating(false);
        setTranslationError(null);
        return;
      }

      const root = document.getElementById('root') || document.body;
      if (!root) return;

      // 1. Collect all eligible text nodes & input placeholders
      const textNodes: Text[] = [];
      const sourceStrings: string[] = [];

      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (isInsideNoTranslate(node)) return NodeFilter.FILTER_REJECT;
          const existingOrig = originalTextMapRef.current.get(node as Text);
          const candidate = existingOrig !== undefined ? existingOrig : node.nodeValue || '';
          if (!shouldTranslateUiText(candidate)) return NodeFilter.FILTER_SKIP;
          return NodeFilter.FILTER_ACCEPT;
        },
      });

      let currentNode = walker.nextNode();
      while (currentNode) {
        const tNode = currentNode as Text;
        if (!originalTextMapRef.current.has(tNode)) {
          originalTextMapRef.current.set(tNode, tNode.nodeValue || '');
          trackedNodesRef.current.add(tNode);
        }
        const orig = originalTextMapRef.current.get(tNode) || '';
        textNodes.push(tNode);
        sourceStrings.push(orig);
        currentNode = walker.nextNode();
      }

      // Collect placeholders on inputs/textareas outside data-no-translate
      const placeholderEls: HTMLElement[] = [];
      const placeholderSources: string[] = [];
      root.querySelectorAll<HTMLElement>('input[placeholder], textarea[placeholder]').forEach((el) => {
        let ancestor: HTMLElement | null = el;
        while (ancestor) {
          if (ancestor.getAttribute('data-no-translate') === 'true') return;
          ancestor = ancestor.parentElement;
        }
        const orig = originalPlaceholderMapRef.current.has(el)
          ? originalPlaceholderMapRef.current.get(el)!
          : el.getAttribute('placeholder') || '';
        if (!shouldTranslateUiText(orig)) return;
        if (!originalPlaceholderMapRef.current.has(el)) {
          originalPlaceholderMapRef.current.set(el, orig);
          trackedPlaceholderElsRef.current.add(el);
        }
        placeholderEls.push(el);
        placeholderSources.push(orig);
      });

      if (textNodes.length === 0 && placeholderEls.length === 0) {
        setIsTranslating(false);
        return;
      }

      // Apply immediately from cache where already available
      const applyCachedNow = () => {
        let applied = 0;
        isApplyingDomRef.current = true;
        try {
          textNodes.forEach((node, idx) => {
            if (!node.isConnected) return;
            const orig = sourceStrings[idx];
            const trimmed = orig.trim();
            const hit = cacheRef.current.get(`${langCode}::${trimmed}`);
            if (hit) {
              const lead = orig.match(/^\s*/)?.[0] || '';
              const trail = orig.match(/\s*$/)?.[0] || '';
              const nextVal = `${lead}${hit}${trail}`;
              if (node.nodeValue !== nextVal) {
                node.nodeValue = nextVal;
              }
              applied++;
            }
          });
          placeholderEls.forEach((el, idx) => {
            if (!el.isConnected) return;
            const orig = placeholderSources[idx];
            const hit = cacheRef.current.get(`${langCode}::${orig.trim()}`);
            if (hit) {
              el.setAttribute('placeholder', hit);
              applied++;
            }
          });
        } finally {
          isApplyingDomRef.current = false;
        }
        return applied;
      };

      const initialApplied = applyCachedNow();
      setTranslatedNodeCount((prev) => (prev === initialApplied ? prev : initialApplied));

      // Find remaining uncached unique strings
      const allSources = [...sourceStrings, ...placeholderSources];
      const missingUnique: string[] = [];
      const seen = new Set<string>();
      for (const s of allSources) {
        const trimmed = s.trim();
        if (!trimmed || seen.has(trimmed)) continue;
        if (!cacheRef.current.has(`${langCode}::${trimmed}`)) {
          seen.add(trimmed);
          missingUnique.push(trimmed);
        }
      }

      if (missingUnique.length === 0) {
        setIsTranslating(false);
        setTranslationError(null);
        return;
      }

      setIsTranslating(true);
      setTranslationError(null);

      try {
        const batches = chunkStringsForTranslation(missingUnique, 28, 7500);
        for (const batch of batches) {
          if (activeRunIdRef.current !== runId) return;
          await translateStrings(batch, langCode);
          if (activeRunIdRef.current !== runId) return;
          const appliedCount = applyCachedNow();
          setTranslatedNodeCount((prev) => (prev === appliedCount ? prev : appliedCount));
        }
      } catch (err: any) {
        if (activeRunIdRef.current === runId) {
          setTranslationError(err?.message || 'Unable to translate page right now.');
        }
      } finally {
        if (activeRunIdRef.current === runId) {
          setIsTranslating(false);
        }
      }
    },
    [restoreOriginalDom, translateStrings]
  );

  // Sync <html lang> and <html dir> + persist choice + run DOM translation
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LANG_KEY, targetLanguage);
    } catch {}
    if (typeof document !== 'undefined') {
      document.documentElement.lang = targetLanguage;
      document.documentElement.dir = languageMeta.rtl ? 'rtl' : 'ltr';
    }
    void translateDomTree(targetLanguage);
  }, [targetLanguage, languageMeta.rtl, translateDomTree]);

  // Observe DOM mutations so navigating chambers, opening modals, or loading zines translates live
  useEffect(() => {
    if (typeof document === 'undefined' || targetLanguage === 'en') return;
    const root = document.getElementById('root') || document.body;
    if (!root) return;

    const observer = new MutationObserver((mutations) => {
      if (isApplyingDomRef.current) return;
      const hasRelevantMutation = mutations.some(
        (m) =>
          m.type === 'childList' &&
          m.addedNodes.length > 0 &&
          !isInsideNoTranslate(m.target)
      );
      if (!hasRelevantMutation) return;

      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        void translateDomTree(targetLanguage);
      }, 600);
    });

    observer.observe(root, {
      childList: true,
      subtree: true,
    });

    return () => {
      observer.disconnect();
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [targetLanguage, translateDomTree]);

  const setTargetLanguage = useCallback((code: string) => {
    const normalized = normalizeLanguageCode(code);
    if (!normalized) return;
    setTranslationError(null);
    setTargetLanguageState(normalized);
  }, []);

  const restoreOriginalLanguage = useCallback(() => {
    setTranslationError(null);
    setTargetLanguageState('en');
  }, []);

  const retranslateCurrentView = useCallback(() => {
    void translateDomTree(targetLanguage);
  }, [targetLanguage, translateDomTree]);

  const openTranslationModal = useCallback((tab: LiveTranslationModalTab = 'app') => {
    setModalTab(tab);
    setIsModalOpen(true);
  }, []);

  const closeTranslationModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const value = useMemo<LiveTranslationContextValue>(
    () => ({
      targetLanguage,
      languageMeta,
      supportedLanguages: SUPPORTED_TRANSLATION_LANGUAGES,
      isTranslating,
      translatedNodeCount,
      translationError,
      setTargetLanguage,
      restoreOriginalLanguage,
      retranslateCurrentView,
      translateStrings,
      isModalOpen,
      modalTab,
      openTranslationModal,
      closeTranslationModal,
      setModalTab,
    }),
    [
      targetLanguage,
      languageMeta,
      isTranslating,
      translatedNodeCount,
      translationError,
      setTargetLanguage,
      restoreOriginalLanguage,
      retranslateCurrentView,
      translateStrings,
      isModalOpen,
      modalTab,
      openTranslationModal,
      closeTranslationModal,
    ]
  );

  return (
    <LiveTranslationContext.Provider value={value}>
      {children}
    </LiveTranslationContext.Provider>
  );
};

export function useLiveTranslation(): LiveTranslationContextValue {
  const ctx = useContext(LiveTranslationContext);
  if (!ctx) {
    throw new Error('useLiveTranslation must be used within a LiveTranslationProvider');
  }
  return ctx;
}
