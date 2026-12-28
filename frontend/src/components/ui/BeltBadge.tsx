import type { Belt } from '@/types';
import { BELT_CONFIG } from '@/utils/belt';
import { cn } from '@/utils/cn';

interface BeltBadgeProps {
  belt: Belt;
  stripes?: number;
  className?: string;
}

export function BeltBadge({ belt, stripes = 0, className }: BeltBadgeProps) {
  const cfg = BELT_CONFIG[belt];
  const clampedStripes = Math.max(0, Math.min(4, stripes));

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-semibold',
        cfg.bg,
        cfg.border,
        cfg.text,
        className
      )}
    >
      <span
        className="relative flex h-3 w-8 overflow-hidden rounded-[2px] border border-black/15"
        style={{ backgroundColor: cfg.bar }}
        aria-hidden="true"
      >
        <span
          className="ml-auto flex h-full w-3.5 items-center justify-end gap-[1.5px] pr-[1.5px]"
          style={{ backgroundColor: cfg.tip }}
        >
          {Array.from({ length: clampedStripes }).map((_, idx) => (
            <span key={idx} className="h-full w-[2px] bg-white" />
          ))}
        </span>
      </span>
      <span>
        {cfg.label}
        {clampedStripes > 0 ? ` · ${clampedStripes}º` : ''}
      </span>
    </span>
  );
}
