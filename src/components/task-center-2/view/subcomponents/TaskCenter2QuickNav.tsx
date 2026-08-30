import { useEffect, useState, type RefObject } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Compass } from 'lucide-react';

import { cn } from '../../../../lib/utils';
import { activeTaskCenter2NavigationId } from '../../model/taskCenter2NavigationState';

export type TaskCenter2QuickNavItem = {
  id: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
};

type TaskCenter2QuickNavProps = {
  items: TaskCenter2QuickNavItem[];
  scrollRoot: RefObject<HTMLDivElement>;
  variant: 'horizontal' | 'rail';
  onNavigate: (id: string) => void;
};

export default function TaskCenter2QuickNav({
  items,
  scrollRoot,
  variant,
  onNavigate,
}: TaskCenter2QuickNavProps) {
  const [activeId, setActiveId] = useState<string | null>(items[0]?.id ?? null);
  const itemKey = items.map((item) => item.id).join('|');

  useEffect(() => {
    const root = scrollRoot.current;
    if (!root || items.length === 0) return undefined;
    let frame = 0;
    const update = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const rootTop = root.getBoundingClientRect().top;
        const activationOffset = Math.min(150, root.clientHeight * 0.24);
        const sections = items.flatMap((item) => {
          const element = document.getElementById(item.id);
          return element ? [{ id: item.id, top: element.getBoundingClientRect().top - rootTop }] : [];
        });
        setActiveId(activeTaskCenter2NavigationId(sections, activationOffset));
      });
    };
    update();
    root.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.cancelAnimationFrame(frame);
      root.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [itemKey, items, scrollRoot]);

  if (variant === 'horizontal') {
    return (
      <nav aria-label="任务中心快速导航" className="task-center-2-quick-nav sticky top-2 z-30 mb-4 flex items-center gap-1 overflow-x-auto rounded-2xl border border-border/70 bg-card/90 p-1.5 shadow-lg backdrop-blur-xl xl:hidden">
        <span className="flex shrink-0 items-center gap-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          <Compass className="h-3.5 w-3.5" />导航
        </span>
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'location' : undefined}
              onClick={() => onNavigate(item.id)}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-medium transition',
                active
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
              )}
            >
              <Icon className="h-3.5 w-3.5" />{item.shortLabel}
            </button>
          );
        })}
      </nav>
    );
  }

  return (
    <aside className="hidden xl:block">
      <nav aria-label="任务中心快速导航" className="task-center-2-quick-nav sticky top-5 rounded-2xl border border-border/70 bg-card/85 p-2 shadow-lg backdrop-blur-xl">
        <div className="flex items-center gap-2 px-2 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          <Compass className="h-3.5 w-3.5 text-primary" />快速导航
        </div>
        <div className="relative space-y-1 before:absolute before:bottom-3 before:left-[17px] before:top-3 before:w-px before:bg-border/70">
          {items.map((item, index) => {
            const Icon = item.icon;
            const active = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'location' : undefined}
                title={`跳到${item.label}`}
                onClick={() => onNavigate(item.id)}
                className={cn(
                  'relative flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left transition',
                  active
                    ? 'bg-primary/12 text-primary shadow-sm ring-1 ring-primary/15'
                    : 'text-muted-foreground hover:bg-muted/65 hover:text-foreground',
                )}
              >
                <span className={cn(
                  'relative z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[9px] font-semibold',
                  active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground',
                )}>
                  {active ? <Icon className="h-3 w-3" /> : index + 1}
                </span>
                <span className="min-w-0 truncate text-[11px] font-medium">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </aside>
  );
}
