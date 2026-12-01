import type { ReactNode } from 'react';

type AdRailsProps = {
  /** Rail content. Left empty, the column is reserved but nothing is drawn. */
  left?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
};

/**
 * The ad-rail shell: a rail either side of the content column on every desktop screen.
 *
 * - from 1280px (xl): 120px rails, the content column takes what is left (up to 1200px);
 * - from 1584px: 160px rails, the content column is the full 1200px.
 *
 * The owner asked for the rails on every desktop screen, including the common 1536px
 * viewport (1920px monitor at 125% Windows scaling), so below 1584px the content gives
 * way rather than the rails disappearing. Below 1280px there is no room for side
 * columns at all and the page lays out exactly as it would without this wrapper.
 *
 * Paid placement is always labelled, so a rail's content is expected to carry its own
 * "Ad" pill; `AdSlot` below is the placeholder the design draws.
 */
export function AdRails({ left, right, children }: AdRailsProps) {
  const rail = 'hidden w-[120px] shrink-0 xl:block min-[1584px]:w-40';
  return (
    <div className="w-full xl:mx-auto xl:flex xl:max-w-[1584px] xl:justify-center xl:gap-4 xl:px-4">
      <aside className={rail} aria-label="Advertisement" aria-hidden={left ? undefined : true}>
        {left ? <div className="sticky top-24">{left}</div> : null}
      </aside>

      <div className="min-w-0 xl:max-w-[1200px] xl:flex-1">{children}</div>

      <aside className={rail} aria-label="Advertisement" aria-hidden={right ? undefined : true}>
        {right ? <div className="sticky top-24">{right}</div> : null}
      </aside>
    </div>
  );
}

/** The dashed placeholder the design shows in a rail, with its "Ad" label. */
export function AdSlot({ width = 160, height = 600 }: { width?: number; height?: number }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-border-strong bg-card-muted/40 text-center dark:border-border"
      style={{ width, height }}
    >
      <span className="inline-flex items-center rounded-full border border-muted-foreground px-2.5 py-[3px] text-[11px] font-semibold uppercase tracking-[0.04em] text-foreground">
        Ad
      </span>
      <span className="text-[11px] text-muted-foreground">
        {width} × {height}
      </span>
    </div>
  );
}

export default AdRails;
