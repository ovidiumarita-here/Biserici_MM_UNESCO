// Language Switcher System
(function() {
  if (window.__siteLanguageSwitcherInitialized) return;
  window.__siteLanguageSwitcherInitialized = true;

  const STORAGE_KEY = 'site-language';
  const TRANSLATION_CACHE_KEY = 'site-translation-cache-ro-en';
  const IGNORED_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA']);
  const UNESCO_REGEX = /\bunesco\b/gi;
  const textNodeOriginals = new WeakMap();
  const attrOriginals = new WeakMap();
  const translationCache = new Map();
  let cachePersistTimer = null;
  let mutationObserver = null;
  let mutationDebounceTimer = null;
  let currentLang = localStorage.getItem(STORAGE_KEY) || 'ro';

  function loadTranslationCache() {
    try {
      const raw = localStorage.getItem(TRANSLATION_CACHE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      Object.entries(parsed).forEach(([key, value]) => translationCache.set(key, value));
    } catch {
      // ignore invalid cache
    }
  }

  function persistTranslationCache() {
    if (cachePersistTimer) clearTimeout(cachePersistTimer);
    cachePersistTimer = setTimeout(() => {
      try {
        const asObject = {};
        translationCache.forEach((value, key) => {
          asObject[key] = value;
        });
        localStorage.setItem(TRANSLATION_CACHE_KEY, JSON.stringify(asObject));
      } catch {
        // ignore storage quota errors
      }
    }, 250);
  }

  function isTranslatableText(text) {
    if (!text) return false;
    const trimmed = text.trim();
    if (!trimmed) return false;
    return /[A-Za-zĂÂÎȘȚăâîșț]/.test(trimmed);
  }

  function normalizeUnesco(text) {
    if (typeof text !== 'string') return text;
    return text.replace(UNESCO_REGEX, 'UNESCO');
  }

  function protectUnesco(text) {
    if (typeof text !== 'string') return { masked: text, hadUnesco: false };
    if (!UNESCO_REGEX.test(text)) return { masked: text, hadUnesco: false };
    UNESCO_REGEX.lastIndex = 0;
    return {
      masked: text.replace(UNESCO_REGEX, '__KEEP_UNESCO__'),
      hadUnesco: true
    };
  }

  function isIgnoredElement(el) {
    if (!el) return true;
    if (IGNORED_TAGS.has(el.tagName)) return true;
    if (el.isContentEditable) return true;
    return false;
  }

  function isProtectedNoTranslateElement(el) {
    if (!el) return false;
    if (el.closest('[data-no-translate="true"]')) return true;
    if (el.closest('.logo')) return true;
    if (el.closest('a.nav-link[href*="unesco"]')) return true;
    return false;
  }

  function shouldSkipTextNode(node) {
    const parent = node.parentElement;
    if (!parent || isIgnoredElement(parent)) return true;
    if (isProtectedNoTranslateElement(parent)) return true;
    if (parent.closest('[data-lang-ro][data-lang-en]')) return true;
    return !isTranslatableText(node.nodeValue);
  }

  function collectTextNodes(root = document.body) {
    if (!root) return [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (shouldSkipTextNode(node)) continue;
      if (!textNodeOriginals.has(node)) {
        textNodeOriginals.set(node, node.nodeValue);
      }
      nodes.push(node);
    }
    return nodes;
  }

  function shouldTranslateAttribute(el, attr) {
    if (!el || isIgnoredElement(el)) return false;
    if (isProtectedNoTranslateElement(el)) return false;
    if (!el.hasAttribute(attr)) return false;
    const value = el.getAttribute(attr);
    if (!isTranslatableText(value)) return false;

    if (attr === 'placeholder' && el.hasAttribute('data-lang-ro') && el.hasAttribute('data-lang-en')) return false;
    if (attr === 'title' && el.hasAttribute('data-title-ro') && el.hasAttribute('data-title-en')) return false;
    if (attr === 'aria-label' && el.hasAttribute('data-aria-ro') && el.hasAttribute('data-aria-en')) return false;
    if (attr === 'alt' && el.hasAttribute('data-alt-ro') && el.hasAttribute('data-alt-en')) return false;

    if (attr === 'value') {
      const tag = el.tagName;
      const type = (el.getAttribute('type') || '').toLowerCase();
      if (tag !== 'INPUT' && tag !== 'BUTTON') return false;
      if (tag === 'INPUT' && !['button', 'submit', 'reset'].includes(type)) return false;
    }

    if (el.closest('[data-lang-ro][data-lang-en]') && attr !== 'alt') return false;
    return true;
  }

  function collectAttributeTargets(root = document.body) {
    if (!root) return [];
    const targets = [];
    const selector = '[placeholder], [title], [aria-label], [alt], input[value], button[value]';
    root.querySelectorAll(selector).forEach(el => {
      ['placeholder', 'title', 'aria-label', 'alt', 'value'].forEach(attr => {
        if (!shouldTranslateAttribute(el, attr)) return;
        let attrMap = attrOriginals.get(el);
        if (!attrMap) {
          attrMap = new Map();
          attrOriginals.set(el, attrMap);
        }
        if (!attrMap.has(attr)) {
          attrMap.set(attr, el.getAttribute(attr));
        }
        targets.push({ el, attr, original: attrMap.get(attr) });
      });
    });
    return targets;
  }

  async function fetchTranslationRoToEn(text) {
    const cacheKey = `en::${text}`;
    if (translationCache.has(cacheKey)) return translationCache.get(cacheKey);

    let translated = text;
    const protectedText = protectUnesco(text);
    try {
      const response = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(protectedText.masked)}&langpair=ro|en`);
      if (response.ok) {
        const data = await response.json();
        const candidate = data?.responseData?.translatedText;
        if (typeof candidate === 'string' && candidate.trim()) {
          translated = candidate;
        }
      }
    } catch {
      translated = text;
    }

    if (protectedText.hadUnesco) {
      translated = translated.replace(/__KEEP_UNESCO__/g, 'UNESCO');
    }
    translated = normalizeUnesco(translated);

    translationCache.set(cacheKey, translated);
    persistTranslationCache();
    return translated;
  }

  async function translateUniqueStrings(strings) {
    const uniqueStrings = Array.from(new Set(strings.filter(isTranslatableText)));
    const resultMap = new Map();
    if (!uniqueStrings.length) return resultMap;

    const concurrency = 6;
    let index = 0;

    async function worker() {
      while (index < uniqueStrings.length) {
        const currentIndex = index;
        index += 1;
        const source = uniqueStrings[currentIndex];
        const translated = await fetchTranslationRoToEn(source);
        resultMap.set(source, translated);
      }
    }

    const workers = [];
    const workerCount = Math.min(concurrency, uniqueStrings.length);
    for (let i = 0; i < workerCount; i += 1) {
      workers.push(worker());
    }
    await Promise.all(workers);
    return resultMap;
  }

  // [CHEIE 1] Traducere statică: elementele cu data-lang-ro/en se schimbă instant, fără apel API.
  function applyLanguageByDataAttributes(lang) {
    document.querySelectorAll('[data-lang-ro][data-lang-en]').forEach(el => {
      const text = normalizeUnesco(el.getAttribute(`data-lang-${lang}`));
      if (!text) return;
      if (el.tagName === 'INPUT' && el.type === 'search') {
        el.placeholder = text;
      } else {
        el.textContent = text;
      }
    });

    document.querySelectorAll('[data-title-ro][data-title-en]').forEach(el => {
      const text = normalizeUnesco(el.getAttribute(`data-title-${lang}`));
      if (text) el.setAttribute('title', text);
    });

    document.querySelectorAll('[data-aria-ro][data-aria-en]').forEach(el => {
      const text = normalizeUnesco(el.getAttribute(`data-aria-${lang}`));
      if (text) el.setAttribute('aria-label', text);
    });
  }

  function restoreOriginalContent() {
    const textNodes = collectTextNodes(document.body);
    textNodes.forEach(node => {
      const original = textNodeOriginals.get(node);
      if (typeof original === 'string') {
        node.nodeValue = normalizeUnesco(original);
      }
    });

    if (document.body) {
      document.body.querySelectorAll('*').forEach(el => {
        const attrMap = attrOriginals.get(el);
        if (!attrMap) return;
        attrMap.forEach((value, attr) => {
          if (value === null || value === undefined) return;
          el.setAttribute(attr, normalizeUnesco(value));
        });
      });
    }
  }

  // [CHEIE 2] Traducere dinamică: traduce textul "liber" din pagină și atributele relevante în EN.
  async function translateWholePageToEnglish() {
    const textNodes = collectTextNodes(document.body);
    const attributeTargets = collectAttributeTargets(document.body);
    const allStrings = [
      ...textNodes.map(node => textNodeOriginals.get(node)),
      ...attributeTargets.map(target => target.original)
    ];

    const translations = await translateUniqueStrings(allStrings);

    textNodes.forEach(node => {
      if (!node.isConnected) return;
      const original = textNodeOriginals.get(node);
      const translated = translations.get(original);
      if (translated) node.nodeValue = normalizeUnesco(translated);
    });

    attributeTargets.forEach(({ el, attr, original }) => {
      if (!el.isConnected) return;
      const translated = translations.get(original);
      if (translated) el.setAttribute(attr, normalizeUnesco(translated));
    });
  }

  // Update language button text
  function updateLangButton() {
    const btn = document.getElementById('langToggle');
    if (btn) {
      btn.textContent = currentLang === 'ro' ? 'EN' : 'RO';
      btn.setAttribute('title', currentLang === 'ro' ? 'Switch to English' : 'Schimbă în Română');
    }
  }

  // [CHEIE 3] Orchestrator limbă: setează limba, aplică traduceri și emite eveniment global.
  async function applyLanguage(lang) {
    currentLang = lang;
    document.documentElement.setAttribute('lang', lang);
    localStorage.setItem(STORAGE_KEY, lang);

    applyLanguageByDataAttributes(lang);

    if (lang === 'en') {
      await translateWholePageToEnglish();
    } else {
      restoreOriginalContent();
    }

    updateLangButton();
    document.dispatchEvent(new CustomEvent('languageChanged', { detail: { lang: currentLang } }));
  }

  // Toggle language
  function toggleLanguage() {
    const newLang = currentLang === 'ro' ? 'en' : 'ro';
    applyLanguage(newLang);
  }

  function scheduleDynamicTranslation() {
    if (currentLang !== 'en') return;
    if (mutationDebounceTimer) clearTimeout(mutationDebounceTimer);
    mutationDebounceTimer = setTimeout(() => {
      translateWholePageToEnglish();
    }, 120);
  }

  // [CHEIE 4] Conținut nou în pagină: observer-ul retraduce automat când apar elemente dinamice.
  function setupMutationObserver() {
    if (!document.body) return;
    if (mutationObserver) mutationObserver.disconnect();

    mutationObserver = new MutationObserver(() => {
      scheduleDynamicTranslation();
    });

    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder', 'title', 'aria-label', 'alt', 'value']
    });
  }

  // Setup language button
  function setupLangButton() {
    const btn = document.getElementById('langToggle');
    if (btn) {
      btn.addEventListener('click', toggleLanguage);
    }
  }

  // Initialize language on page load
  function initLanguage() {
    loadTranslationCache();
    applyLanguage(currentLang);
    setupMutationObserver();
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      initLanguage();
      setupLangButton();
    });
  } else {
    initLanguage();
    setupLangButton();
  }

  // Export for external use
  window.languageSwitcher = {
    getCurrentLang: () => currentLang,
    setLanguage: applyLanguage,
    toggleLanguage: toggleLanguage
  };
})();
