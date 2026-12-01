import type { ReactNode } from 'react';

type AdRailsProps = {
  /** Rail content. Left empty, the column is reserved but nothing is drawn. */
  left?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
};

/**
 * The ad-rail shell, laid out the way turbo.az does it: the content column keeps a fixed
 * width in the middle and each rail takes all the space between it and the edge of the
 * screen, with no gutter in between. A rail's content is pinned to the inner edge (next to
 * the content) and sticks while the page scrolls; anything wider than the rail is cut off
 * at the outer edge, so one wide creative works on every screen.
 *
 * Rails show from 1280px (xl), never narrower than 120px: on a 1280px screen the content
 * column gives way (1040px), from 1440px it is the full 1200px and the rails grow with the
 * screen. Below 1280px there is no room for side columns and the page lays out exactly as
 * it would without this wrapper.
 *
 * No page passes ad content yet. In development an empty rail shows the `AdSlot`
 * placeholder so the space can be seen; in production it stays blank.
 *
 * Paid placement is always labelled, so a rail's content is expected to carry its own
 * "Ad" pill.
 */
export function AdRails({ left, right, children }: AdRailsProps) {
  const placeholder = import.meta.env.DEV ? (
    <div className="w-full px-4 pt-4">
      <AdSlot width="100%" height={600} />
    </div>
  ) : null;
  const leftContent = left ?? placeholder;
  const rightContent = right ?? placeholder;
  return (
    <div className="w-full xl:grid xl:grid-cols-[minmax(120px,1fr)_minmax(0,1200px)_minmax(120px,1fr)]">
      <aside
        className="hidden min-w-0 overflow-x-clip xl:block"
        aria-label="Advertisement"
        aria-hidden={left ? undefined : true}
      >
        {leftContent ? <div className="sticky top-20 flex justify-end">{leftContent}</div> : null}
      </aside>

      <div className="min-w-0">{children}</div>

      <aside
        className="hidden min-w-0 overflow-x-clip xl:block"
        aria-label="Advertisement"
        aria-hidden={right ? undefined : true}
      >
        {rightContent ? <div className="sticky top-20 flex justify-start">{rightContent}</div> : null}
      </aside>
    </div>
  );
}

/** The dashed placeholder the design shows in a rail, with its "Ad" label. */
export function AdSlot({
  width = 160,
  height = 600,
}: {
  width?: number | string;
  height?: number;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-border-strong bg-card-muted/40 text-center dark:border-border"
      style={{ width, height }}
    >
      <span className="inline-flex items-center rounded-full border border-muted-foreground px-2.5 py-[3px] text-[11px] font-semibold uppercase tracking-[0.04em] text-foreground">
        Ad
      </span>
      <span className="text-[11px] text-muted-foreground">
        {typeof width === 'number' ? `${width} × ${height}` : `${height}px`}
      </span>
    </div>
  );
}

export default AdRails;
