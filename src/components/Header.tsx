import { MobileInstallButton } from './MobileInstallButton';
import { isMobileBrowser } from '../services/appInstall';
import { useI18n } from '../i18n';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Moon,
  Sun,
  FileSpreadsheet,
  Download,
  Trash2,
  ExternalLink,
  Upload,
  ListMusic,
  Music2,
  Columns2,
  Minimize2,
  Plus,
  Share2,
  Bookmark,
  Check,
  Copy
} from 'lucide-react';
import { useRadio } from '../context/RadioContext';
import { downloadM3U } from '../services/m3uParser';
import { trackGoal } from '../services/analytics';
import { ActiveView } from '../types';

interface HeaderProps {
  onOpenCustomStationModal?: () => void;
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
  onHome?: () => void;
  onOpenM3U?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenCustomStationModal,
  activeView,
  onViewChange,
  onHome,
  onOpenM3U
}) => {

  const { t, isEn, lang, setLang } = useI18n();
  const {
    theme,
    setTheme,
    m3uStations,
    importM3UText,
    clearM3U,
    favorites,
    openPictureInPicture,
    showToast,
    status,
    isCollapsedToBubble,
    setIsCollapsedToBubble
  } = useRadio();
  const [mobileBrowser] = useState(isMobileBrowser);
  const [m3uMenuOpen, setM3uMenuOpen] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [bookmarkMenuOpen, setBookmarkMenuOpen] = useState(false);
  const [copiedSiteUrl, setCopiedSiteUrl] = useState(false);
  const [isBookmarkedHint, setIsBookmarkedHint] = useState(() => {
    try {
      return localStorage.getItem('float_radio_bookmarked') === '1';
    } catch {
      return false;
    }
  });

  const m3uRef = useRef<HTMLDivElement>(null);
  const shareRef = useRef<HTMLDivElement>(null);
  const bookmarkRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isDark = theme === 'dark' || (theme === 'auto' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const isMac =
    typeof navigator !== 'undefined' && /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent);
  const bookmarkShortcut = isMac ? '⌘ + D' : 'Ctrl + D';

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (m3uRef.current && !m3uRef.current.contains(target)) {
        setM3uMenuOpen(false);
      }
      if (shareRef.current && !shareRef.current.contains(target)) {
        setShareMenuOpen(false);
      }
      if (bookmarkRef.current && !bookmarkRef.current.contains(target)) {
        setBookmarkMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = ev => {
      const text = ev.target?.result as string;
      if (text) {
        importM3UText(text, file.name);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
    setM3uMenuOpen(false);
  };

  const handleExportFavorites = () => {
    if (favorites.length === 0) {
      showToast(t('В избранном пока нет станций для экспорта'));
      return;
    }
    downloadM3U(favorites, 'float-radio-favorites.m3u8');
    showToast(t('Плейлист скачан'));
    setM3uMenuOpen(false);
  };

  const PUBLIC_SITE_URL = 'https://float-radio.ai.studio/';

  const getSiteUrl = () => {
    if (typeof window === 'undefined') return PUBLIC_SITE_URL;
    const canonicalHref = document
      .querySelector('link[rel="canonical"]')
      ?.getAttribute('href')
      ?.trim();
    const { hostname, origin } = window.location;
    if (
      !origin ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.startsWith('ais-dev-') ||
      hostname.startsWith('ais-pre-')
    ) {
      return canonicalHref || PUBLIC_SITE_URL;
    }
    return `${origin}/`;
  };

  const copySiteLink = async (toastText = t('Прямая ссылка на сайт скопирована')) => {
    const url = getSiteUrl();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedSiteUrl(true);
    showToast(toastText);
    window.setTimeout(() => setCopiedSiteUrl(false), 2000);
  };

  const handleNativeShare = async () => {
    const url = getSiteUrl();
    if (!url || typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      await copySiteLink();
      return;
    }
    try {
      await navigator.share({
        title: 'Float Radio',
        url
      });
      trackGoal('share', { platform: 'native' });
      setShareMenuOpen(false);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      await copySiteLink();
    }
  };

  const handleBookmarkClick = () => {
    const nextOpen = !bookmarkMenuOpen;
    setBookmarkMenuOpen(nextOpen);
    setShareMenuOpen(false);
    setM3uMenuOpen(false);
    if (nextOpen) {
      showToast(t(`Нажмите ${bookmarkShortcut}, чтобы добавить сайт в закладки браузера`));
    }
  };

  const toggleBookmarkedState = () => {
    const next = !isBookmarkedHint;
    setIsBookmarkedHint(next);
    try {
      localStorage.setItem('float_radio_bookmarked', next ? '1' : '0');
    } catch {
      // guard
    }
    showToast(
      next
        ? t(`Отмечено! Используйте ${bookmarkShortcut} или ★ в адресной строке браузера`)
        : t('Отметка закладки снята')
    );
  };

  const shareUrl = getSiteUrl();
  const encodedUrl = encodeURIComponent(shareUrl);

  return (
    <header data-mobile-header={mobileBrowser ? "true" : undefined} className={`flex flex-wrap items-center justify-between gap-1 gap-y-2 sm:gap-4 px-2 sm:px-6 py-2 sm:py-3 border-b border-[var(--line)] bg-[var(--bg)]/85 backdrop-blur-xl shrink-0 z-40 min-w-0 max-w-full ${mobileBrowser ? "" : "md:flex-nowrap"}`}>
      {/* Brand Zone: Flowing Cyan Soundwave + Float Radio wordmark */}
      <button
        type="button"
        onClick={onHome ?? (() => onViewChange('stations'))}
        className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink cursor-pointer text-left group"
        title={t("Float Radio — На главную")}
      >
        <div className="flex items-center justify-center shrink-0">
          <img
            src="/logo-44.png"
            srcSet="/logo-44@2x.png 2x, /logo-44@3x.png 3x"
            alt=""
            width={44}
            height={44}
            className="w-9 h-9 sm:w-11 sm:h-11 object-contain"
            aria-hidden="true"
          />
        </div>

        <span className="text-xs sm:text-lg font-extrabold tracking-tight leading-none truncate whitespace-nowrap">
          <span className="text-[var(--text)]">Float </span>
          <span className="text-[var(--primary)]">Radio</span>
        </span>
      </button>

      {/* Center Navigation Pills */}
      <nav
        aria-label={t("Основные разделы")}
        className="flex items-center gap-0.5 sm:gap-1 p-0.5 sm:p-1 rounded-full bg-[var(--surface)]/80 border border-[var(--line)] shrink-0"
      >
        <button
          type="button"
          onClick={onHome ?? (() => onViewChange('stations'))}
          className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-4 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold rounded-full transition-all whitespace-nowrap cursor-pointer ${
            activeView === 'stations'
              ? 'bg-[var(--primary)] text-[var(--primary-ink)] shadow-[0_0_18px_var(--primary-glow)]'
              : 'text-[var(--dim)] hover:text-[var(--text)]'
          }`}
          title={t("Главная страница и каталог станций")}
        >
          <ListMusic className="hidden sm:block w-3.5 h-3.5 shrink-0" />
          <span>{t("Главная")}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setIsCollapsedToBubble(false);
            onViewChange('player');
          }}
          className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-4 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold rounded-full transition-all whitespace-nowrap cursor-pointer ${
            activeView === 'player'
              ? 'bg-[var(--primary)] text-[var(--primary-ink)] shadow-[0_0_18px_var(--primary-glow)]'
              : 'text-[var(--dim)] hover:text-[var(--text)]'
          }`}
          title={t("Полноэкранный плеер")}
        >
          <Music2 className="hidden sm:block w-3.5 h-3.5 shrink-0" />
          <span>{t("Плеер")}</span>
          {status === 'playing' && (
            <span
              className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${
                activeView === 'player' ? 'bg-[var(--primary-ink)]' : 'bg-[var(--primary)]'
              }`}
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setIsCollapsedToBubble(false);
            onViewChange('both');
          }}
          className={`hidden md:flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-full transition-all whitespace-nowrap cursor-pointer ${
            activeView === 'both'
              ? 'bg-[var(--primary)] text-[var(--primary-ink)] shadow-[0_0_18px_var(--primary-glow)]'
              : 'text-[var(--dim)] hover:text-[var(--text)]'
          }`}
          title={t("Каталог и боковая панель плеера вместе")}
        >
          <Columns2 className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden lg:inline">{t("Вместе")}</span>
        </button>
      </nav>

      {/* Right Utility Actions */}
      <div className={`flex items-center shrink-0 ${mobileBrowser ? "w-full justify-between gap-1 [&>button]:min-h-9 [&>button]:min-w-9 [&>a]:min-h-9 [&>a]:min-w-9 [&>div>button]:min-h-9 [&>div>button]:min-w-9" : "w-full justify-between gap-1 sm:gap-2 md:w-auto md:justify-start"}`}>
        {/* M3U button: opens file picker dialog for .m3u / .m3u8 */}
        <div className="relative flex items-center" ref={m3uRef}>
          <button
            type="button"
            onClick={onOpenM3U ?? (() => fileInputRef.current?.click())}
            onContextMenu={e => {
              e.preventDefault();
              setM3uMenuOpen(prev => !prev);
            }}
            className={`h-7 sm:h-9 px-2 sm:px-3.5 text-xs font-semibold rounded-full border transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
              m3uStations.length > 0
                ? 'bg-[var(--primary-soft)] border-[var(--primary-line)] text-[var(--primary)]'
                : 'bg-[var(--surface2)]/80 hover:bg-[var(--surface3)] border-[var(--line)] text-[var(--text)]'
            }`}
            title={t("Свой список M3U: нажать для выбора файла .m3u / .m3u8 (ПКМ: меню)")}
            aria-label={t("Свой список M3U")}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">{t("Свой список M3U")}</span>
            <span className="hidden sm:inline xl:hidden">M3U</span>
            {m3uStations.length > 0 && (
              <span className="text-[11px] font-mono tabular-nums opacity-85">
                ({m3uStations.length})
              </span>
            )}
          </button>

          {m3uStations.length > 0 && (
            <button
              type="button"
              onClick={() => setM3uMenuOpen(prev => !prev)}
              className="h-7 sm:h-9 px-1.5 rounded-r-full border-y border-r border-[var(--line)] bg-[var(--surface2)]/80 hover:bg-[var(--surface3)] text-[var(--dim)] hover:text-[var(--text)] -ml-2 text-[10px] cursor-pointer"
              title={t("Меню M3U (очистить, экспорт)")}
            >
              ▾
            </button>
          )}

          {m3uMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-60 rounded-2xl bg-[var(--surface)] border border-[var(--line)] shadow-[var(--shadow)] p-1.5 z-50 text-xs animate-fade-in">
              <div className="px-3 py-2 text-[10px] uppercase font-bold tracking-wider text-[var(--dim)]">
                {t("Плейлисты и потоки")}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (onOpenM3U) onOpenM3U(); else fileInputRef.current?.click();
                  setM3uMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-[var(--text)] hover:bg-[var(--surface2)] transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[var(--primary)]" />
                <span>{t("Загрузить .m3u / .m3u8...")}</span>
              </button>
              {onOpenCustomStationModal && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenCustomStationModal();
                    setM3uMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-[var(--text)] hover:bg-[var(--surface2)] transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[var(--primary)]" />
                  <span>{t("Добавить свою станцию...")}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleExportFavorites}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-[var(--text)] hover:bg-[var(--surface2)] transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-[var(--dim)]" />
                <span>{t("Экспорт избранного (.m3u8)")}</span>
              </button>
              {m3uStations.length > 0 && (
                <>
                  <div className="my-1 border-t border-[var(--line)]" />
                  <button
                    type="button"
                    onClick={() => {
                      clearM3U();
                      setM3uMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-[var(--danger)] hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 text-[var(--danger)]" />
                    <span>Очистить M3U ({m3uStations.length})</span>
                  </button>
                </>
              )}
            </div>
          )}
          <input
            type="file"
            id="headerM3UFileInput"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".m3u,.m3u8,audio/x-mpegurl,application/x-mpegurl,text/plain"
            className="hidden"
          />
        </div>

        {/* Theme Switcher: pressed = dark theme, unpressed = light theme */}
        <button
          type="button"
          onClick={() => setTheme(isDark ? 'light' : 'dark')}
          className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-all shrink-0 cursor-pointer ${
            isDark
              ? 'bg-[var(--surface2)] border border-[var(--primary-line)] text-[var(--primary)] shadow-inner'
              : 'bg-[var(--surface2)] hover:bg-[var(--surface3)] text-[var(--dim)] border border-[var(--line)]'
          }`}
          title={isDark ? t('Тёмная тема') : t('Светлая тема')}
          aria-pressed={isDark}
          aria-label={isDark ? t('Тёмная тема') : t('Светлая тема')}
        >
          {isDark ? (
            <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--primary)]" />
          ) : (
            <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500" />
          )}
        </button>

        {/* In-page Bubble Toggle button */}
        {!mobileBrowser && <button
          type="button"
          onClick={async () => {
            if (isCollapsedToBubble) {
              setIsCollapsedToBubble(false);
              return;
            }
            // «Пузырь» сразу открывает маленькое системное окно (Document PiP):
            // оно живёт поверх других приложений. Если браузер такое окно не
            // умеет — openPictureInPicture сам свернёт плеер в пузырь на странице.
            const opened = await openPictureInPicture({ bubble: true });
            if (opened) {
              setIsCollapsedToBubble(false);
            }
          }}
          className={`h-7 sm:h-9 px-2 sm:px-3 text-xs font-semibold rounded-full border transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap ${
            isCollapsedToBubble
              ? 'bg-[var(--primary)] text-[var(--primary-ink)] border-[var(--primary)] shadow-[0_0_16px_var(--primary-glow)]'
              : 'bg-[var(--surface2)]/80 hover:bg-[var(--surface3)] text-[var(--dim)] hover:text-[var(--text)] border-[var(--line)]'
          }`}
          title={isCollapsedToBubble ? t('Развернуть плеер из пузыря') : t('Свернуть плеер в плавающий пузырь на странице')}
          aria-label={t("Пузырь")}
        >
          <Minimize2 className="w-3.5 h-3.5 stroke-[2] shrink-0" />
          <span className="hidden lg:inline">{isCollapsedToBubble ? t('Развернуть') : t('Пузырь')}</span>
        </button>}

        {/* Real links for new tabs; an ordinary click updates the mounted app. */}
        <a
          href={(() => { const url = new URL(window.location.href); url.searchParams.set('lang', isEn ? 'ru' : 'en'); return url.pathname + url.search + url.hash; })()}
          data-language-switch
          onClick={e => {
            if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
            e.preventDefault(); setLang(isEn ? 'ru' : 'en');
          }}
          hrefLang={isEn ? 'ru' : 'en'}
          lang={isEn ? 'ru' : 'en'}
          title={isEn ? 'Переключить на русский' : 'Switch to English'}
          className="h-7 sm:h-9 px-2 sm:px-3 text-xs font-bold rounded-full border border-[var(--line)] bg-[var(--surface2)]/80 hover:bg-[var(--surface3)] text-[var(--dim)] hover:text-[var(--primary)] hover:border-[var(--primary-line)] transition-all flex items-center justify-center shrink-0 no-underline"
        >
          {isEn ? 'RU' : 'EN'}
        </a>

        {/* Bookmark / Add Site to Browser Favorites */}
        <div className="relative flex items-center" ref={bookmarkRef}>
          <button
            type="button"
            onClick={handleBookmarkClick}
            aria-expanded={bookmarkMenuOpen}
            className={`w-7 h-7 sm:w-9 sm:h-9 2xl:w-auto 2xl:px-3 rounded-full border text-xs font-semibold transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap ${
              isBookmarkedHint || bookmarkMenuOpen
                ? 'bg-[var(--primary-soft)] border-[var(--primary-line)] text-[var(--primary)]'
                : 'bg-[var(--surface2)]/80 hover:bg-[var(--surface3)] text-[var(--dim)] hover:text-[var(--text)] border-[var(--line)] hover:border-[var(--primary-line)]'
            }`}
            title={t(`Добавить сайт в закладки (${bookmarkShortcut})`)}
            aria-label={t("Добавить в закладки")}
          >
            <Bookmark className={`w-3.5 h-3.5 shrink-0 ${isBookmarkedHint ? 'fill-current' : ''}`} />
            <span className="hidden 2xl:inline">{t("В закладки")}</span>
          </button>

          {bookmarkMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-[var(--surface)] border border-[var(--line)] shadow-[var(--shadow)] p-3 z-50 text-xs animate-fade-in">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--primary)]">
                  {t("Добавить в закладки")}
                </span>
                <kbd className="px-2 py-0.5 rounded-md bg-[var(--surface2)] border border-[var(--line)] font-mono text-[11px] font-bold text-[var(--text)]">
                  {bookmarkShortcut}
                </kbd>
              </div>
              <p className="text-[11.5px] text-[var(--dim)] leading-relaxed mb-2.5">
                {t("Нажмите")} <strong className="text-[var(--text)]">{bookmarkShortcut}</strong> или значок{' '}
                <strong className="text-[var(--text)]">★</strong> {t("в адресной строке браузера, чтобы сохранить Float Radio в закладки.")}
              </p>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={toggleBookmarkedState}
                  className={`w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-semibold border transition-colors cursor-pointer ${
                    isBookmarkedHint
                      ? 'bg-[var(--primary-soft)] border-[var(--primary-line)] text-[var(--primary)]'
                      : 'bg-[var(--primary)] text-[var(--primary-ink)] border-[var(--primary)] hover:brightness-110'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${isBookmarkedHint ? 'fill-current' : ''}`} />
                  <span>{isBookmarkedHint ? t('Добавлено в закладки') : t('Отметить как добавленное')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => copySiteLink(t('Адрес сайта скопирован для закладки'))}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold bg-[var(--surface2)] hover:bg-[var(--surface3)] text-[var(--text)] border border-[var(--line)] transition-colors cursor-pointer"
                >
                  {copiedSiteUrl ? (
                    <Check className="w-3.5 h-3.5 text-[var(--primary)]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[var(--dim)]" />
                  )}
                  <span>{copiedSiteUrl ? t('Адрес скопирован') : t('Скопировать адрес сайта')}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Share Site */}
        <div className="relative flex items-center" ref={shareRef}>
          <button
            type="button"
            onClick={() => {
              setShareMenuOpen(prev => !prev);
              setBookmarkMenuOpen(false);
              setM3uMenuOpen(false);
            }}
            aria-expanded={shareMenuOpen}
            className={`w-7 h-7 sm:w-9 sm:h-9 2xl:w-auto 2xl:px-3 rounded-full border text-xs font-semibold transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap ${
              shareMenuOpen || copiedSiteUrl
                ? 'bg-[var(--primary-soft)] border-[var(--primary-line)] text-[var(--primary)]'
                : 'bg-[var(--surface2)]/80 hover:bg-[var(--surface3)] text-[var(--dim)] hover:text-[var(--text)] border-[var(--line)] hover:border-[var(--primary-line)]'
            }`}
            title={t("Поделиться сайтом Float Radio")}
            aria-label={t("Поделиться сайтом")}
          >
            {copiedSiteUrl ? (
              <Check className="w-3.5 h-3.5 shrink-0 text-[var(--primary)]" />
            ) : (
              <Share2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden 2xl:inline">{t("Поделиться")}</span>
          </button>

          {shareMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-[var(--surface)] border border-[var(--line)] shadow-[var(--shadow)] p-2 z-50 text-xs animate-fade-in">
              <div className="px-2 py-1 text-[10px] uppercase font-bold tracking-wider text-[var(--dim)]">
                {t("Прямая ссылка на сайт")}
              </div>

              <div className="flex items-center gap-1.5 px-2.5 py-1.5 mb-1.5 rounded-xl bg-[var(--surface2)] border border-[var(--line)]">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={e => e.currentTarget.select()}
                  aria-label={t("Прямая ссылка на сайт")}
                  className="w-full min-w-0 bg-transparent text-[11px] font-mono text-[var(--text)] outline-none select-all"
                />
                <button
                  type="button"
                  onClick={() => copySiteLink()}
                  className="p-1 rounded-lg hover:bg-[var(--surface3)] text-[var(--primary)] shrink-0 cursor-pointer"
                  title={t("Скопировать прямую ссылку")}
                  aria-label={t("Скопировать прямую ссылку")}
                >
                  {copiedSiteUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  copySiteLink();
                  setShareMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-[var(--text)] hover:bg-[var(--surface2)] transition-colors cursor-pointer"
              >
                {copiedSiteUrl ? (
                  <Check className="w-4 h-4 text-[var(--primary)] shrink-0" />
                ) : (
                  <Copy className="w-4 h-4 text-[var(--primary)] shrink-0" />
                )}
                <span>{t("Скопировать ссылку")}</span>
              </button>

              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-[var(--text)] hover:bg-[var(--surface2)] transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-[var(--primary)] shrink-0" />
                  <span>{t("Системное меню…")}</span>
                </button>
              )}

              <div className="my-1 border-t border-[var(--line)]" />

              <a
                href={`https://t.me/share/url?url=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackGoal('share', { platform: 'telegram' });
                  setShareMenuOpen(false);
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[var(--text)] hover:bg-[var(--surface2)] transition-colors"
              >
                <span>Telegram</span>
                <ExternalLink className="w-3.5 h-3.5 text-[var(--dim)]" />
              </a>
              <a
                href={`https://vk.com/share.php?url=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackGoal('share', { platform: 'vk' });
                  setShareMenuOpen(false);
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[var(--text)] hover:bg-[var(--surface2)] transition-colors"
              >
                <span>{t("ВКонтакте")}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[var(--dim)]" />
              </a>
              <a
                href={`https://wa.me/?text=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackGoal('share', { platform: 'whatsapp' });
                  setShareMenuOpen(false);
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[var(--text)] hover:bg-[var(--surface2)] transition-colors"
              >
                <span>WhatsApp</span>
                <ExternalLink className="w-3.5 h-3.5 text-[var(--dim)]" />
              </a>
            </div>
          )}
        </div>

        {/* Detach / PiP button */}
        {mobileBrowser ? <MobileInstallButton /> : <button
          type="button"
          onClick={() => {
            openPictureInPicture();
          }}
          className="h-7 sm:h-9 px-2 sm:px-3.5 text-xs font-bold rounded-full bg-[var(--primary)] hover:brightness-110 active:scale-95 text-[var(--primary-ink)] transition-all flex items-center justify-center gap-1.5 shadow-[0_0_18px_var(--primary-glow)] shrink-0 cursor-pointer whitespace-nowrap"
          title={t("Вынести плеер в системное плавающее окно (Document PiP)")}
          aria-label={t("В окно")}
        >
          <ExternalLink className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
          <span className="hidden sm:inline">{t("В окно")}</span>
        </button>}
      </div>
    </header>
  );
};
