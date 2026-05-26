import { Check, ChevronDown, Moon, Sun, Globe, RotateCcw } from 'lucide-react';
import type { ChangeEvent } from 'react';
import { Button } from '../ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { useThemeStore } from '../store/useThemeStore';
import { useI18n } from '../../../hooks/use-i18n';

type Props = {
  characterName: string;
  clipLabel: string;
  currentFrame: number;
  totalFrames: number;
  onExportQuick: () => void;
  onNewProject: () => void;
  onOpenProject: (event: ChangeEvent<HTMLInputElement>) => void;
  onPreferences: () => void;
  onAbout: () => void;
  onPrivacy: () => void;
  onAgreement: () => void;
  onDonate: () => void;
  onReplayGuide: () => void;
};

export function ChromeTopbar({
  characterName,
  clipLabel,
  currentFrame,
  totalFrames,
  onExportQuick,
  onNewProject,
  onOpenProject,
  onPreferences,
  onAbout,
  onPrivacy,
  onAgreement,
  onDonate,
  onReplayGuide,
}: Props) {
  const now = new Date();
  const mm = (now.getMonth() + 1).toString().padStart(2, '0');
  const dd = now.getDate().toString().padStart(2, '0');
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggle);
  const { locale, setLocale, t } = useI18n();

  const getFormattedDate = () => {
    if (locale === 'en') return `${mm}/${dd}`;
    if (locale === 'ja') return `${mm}月${dd}日`;
    if (locale === 'ko') return `${mm}월 ${dd}일`;
    return `${mm}月${dd}日`;
  };

  const getTranslatedClipLabel = () => {
    if (clipLabel === 'No active motion clip') {
      return t('no_animation');
    }
    return clipLabel;
  };

  return (
    <div className="flex h-full w-full items-center gap-4 px-3 text-xs font-futura">
      <div className="flex items-center gap-2">
        <span className="flex items-center text-[var(--lab-cyan)]" aria-hidden>
          <span className="text-[length:var(--ui-title)] font-bold mr-1.5">✦</span>
          <span className="tracking-wide" style={{ fontFamily: 'PFPixelscriptPro, sans-serif', fontSize: 'var(--ui-title)' }}>
            Oshi Stage
          </span>
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-[length:var(--ui-control)]">
              {t('menu')}
              <ChevronDown size={12} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="font-futura">
            <DropdownMenuLabel>{t('menu_project')}</DropdownMenuLabel>
            <DropdownMenuItem onClick={onNewProject}>{t('menu_new')}</DropdownMenuItem>
            <DropdownMenuItem onClick={() => window.setTimeout(() => document.getElementById('echuu-open-project-input')?.click(), 0)}>
              {t('menu_open')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onPreferences}>{t('menu_preferences')}</DropdownMenuItem>
            <DropdownMenuItem onClick={onDonate}>{t('donate_menu')}</DropdownMenuItem>
            <DropdownMenuItem onClick={onReplayGuide}>{t('quick_start')}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onPrivacy}>{t('privacy_policy')}</DropdownMenuItem>
            <DropdownMenuItem onClick={onAgreement}>{t('user_agreement')}</DropdownMenuItem>
            <DropdownMenuItem onClick={onAbout}>{t('menu_about')}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <input
          id="echuu-open-project-input"
          type="file"
          accept=".echuu,.json,application/json"
          hidden
          onChange={onOpenProject}
        />
        <span className="flex items-center gap-1 rounded bg-[var(--lab-panel-2)] px-2 py-0.5 text-[length:var(--ui-micro)] text-[var(--lab-text-mute)]">
          <Check size={10} className="text-[var(--lab-cyan)]" />
          {t('auto_save')}
        </span>
      </div>

      <div className="min-w-0 flex-1 truncate text-center text-[var(--lab-text-mute)] font-futura">
        <span className="truncate">{characterName}</span>
        <span className="mx-2 text-[var(--lab-text-dim)]">·</span>
        <span className="truncate">{getTranslatedClipLabel()}</span>
        <span className="mx-2 text-[var(--lab-text-dim)]">·</span>
        <span className="font-mono tabular-nums text-[var(--lab-text)]">
          F{currentFrame.toFixed(0)} / {totalFrames}
        </span>
      </div>

      <div className="flex items-center gap-2 text-[length:var(--ui-body)] text-[var(--lab-text-dim)]">
        <span>{getFormattedDate()}</span>
        
        {/* Language Selector Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7" title={t('language_switch_title')}>
              <Globe size={14} className="text-[var(--lab-text-mute)]" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="font-futura text-xs">
            <DropdownMenuItem onClick={() => setLocale('zh')}>{t('zh_label')}</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLocale('en')}>{t('en_label')}</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLocale('ja')}>{t('ja_label')}</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLocale('ko')}>{t('ko_label')}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={toggleTheme}
          title={theme === 'night' ? 'Light Theme' : 'Dark Theme'}
          aria-label="Toggle theme"
        >
          {theme === 'night' ? <Sun size={14} /> : <Moon size={14} />}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="h-7 gap-1.5 px-3 whitespace-nowrap text-[length:var(--ui-control)]"
          onClick={onReplayGuide}
          title={t('replay_guide_title')}
        >
          <RotateCcw size={14} />
          <span>{t('replay_guide')}</span>
        </Button>
        <Button variant="default" size="sm" className="h-7 px-3 whitespace-nowrap text-[length:var(--ui-control)]" onClick={onExportQuick}>
          {t('export_btn')}
        </Button>
      </div>
    </div>
  );
}
