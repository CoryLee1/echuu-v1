import { Check, ChevronDown, Moon, Sun } from 'lucide-react';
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

type Props = {
  characterName: string;
  clipLabel: string;
  currentFrame: number;
  totalFrames: number;
  onExportQuick: () => void;
};

export function ChromeTopbar({ characterName, clipLabel, currentFrame, totalFrames, onExportQuick }: Props) {
  const now = new Date();
  const mm = (now.getMonth() + 1).toString().padStart(2, '0');
  const dd = now.getDate().toString().padStart(2, '0');
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggle);

  return (
    <div className="flex h-full w-full items-center gap-4 px-3 text-xs">
      <div className="flex items-center gap-2">
        <span className="text-base font-bold text-[var(--lab-cyan)]" aria-hidden>
          ✦
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs">
              菜单
              <ChevronDown size={12} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>项目</DropdownMenuLabel>
            <DropdownMenuItem>新建</DropdownMenuItem>
            <DropdownMenuItem>打开…</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem>偏好设置</DropdownMenuItem>
            <DropdownMenuItem>关于 ECHUU Lab</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <span className="flex items-center gap-1 rounded bg-[var(--lab-panel-2)] px-2 py-0.5 text-[10px] text-[var(--lab-text-mute)]">
          <Check size={10} className="text-[var(--lab-cyan)]" />
          自动保存本地
        </span>
      </div>

      <div className="min-w-0 flex-1 truncate text-center text-[var(--lab-text-mute)]">
        <span className="truncate">{characterName}</span>
        <span className="mx-2 text-[var(--lab-text-dim)]">·</span>
        <span className="truncate">{clipLabel}</span>
        <span className="mx-2 text-[var(--lab-text-dim)]">·</span>
        <span className="font-mono tabular-nums text-[var(--lab-text)]">
          F{currentFrame.toFixed(0)} / {totalFrames}
        </span>
      </div>

      <div className="flex items-center gap-2 text-[10px] text-[var(--lab-text-dim)]">
        <span>{mm}月{dd}日</span>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={toggleTheme}
          title={theme === 'night' ? '切换到日间 Liquid Glass' : '切换到夜间'}
          aria-label="Toggle theme"
        >
          {theme === 'night' ? <Sun size={14} /> : <Moon size={14} />}
        </Button>
        <Button variant="default" size="sm" className="h-7 px-3 text-xs" onClick={onExportQuick}>
          导出
        </Button>
      </div>
    </div>
  );
}
