"use client";

import { useEffect, useEffectEvent, useState, type FocusEvent } from "react";
import ZoneLink from "./zone-link.js";

export type ToastProps = {
  /** "Studio Over-Ear Monitor added to cart", "Saved to wishlist", … */
  text: string;
  /** "View cart", "View wishlist", … */
  ctaLabel: string;
  /** Where the CTA goes. A ZoneLink, so another zone's page is a full page load. */
  ctaHref: string;
  /** Called once the toast hides itself (after `duration`, or when the CTA is followed). */
  onDismiss?: () => void;
  /** Milliseconds on screen. Default 2800, as the design specifies. */
  duration?: number;
  /** Mobile only: sit above the product page's buy bar (94px) instead of the tab bar (86px). */
  aboveBuyBar?: boolean;
};

/**
 * The design's confirmation toast: bottom centre, ink on on-ink, with an underlined call to action. It hides itself after
 * `duration`, pausing while hovered or focused so the CTA can still be reached. Changing `text` shows it again with a
 * fresh timer; to repeat the same message, re-key it (`<Toast key={id} … />`).
 */
export default function Toast({
  text,
  ctaLabel,
  ctaHref,
  onDismiss,
  duration = 2800,
  aboveBuyBar = false,
}: ToastProps) {
  // The status region mounts empty and fills a frame later: screen readers announce a live region's changes, not the
  // content it arrives with.
  const [shown, setShown] = useState(false);
  const [paused, setPaused] = useState(false);
  const dismissed = useEffectEvent(() => onDismiss?.());

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setShown(true);
      // A pointer that rested on the last message mustn't hold this one open.
      setPaused(false);
    });
    return () => cancelAnimationFrame(frame);
  }, [text]);

  useEffect(() => {
    if (!shown || paused) return;
    const timer = setTimeout(() => {
      setShown(false);
      dismissed();
    }, duration);
    return () => clearTimeout(timer);
  }, [shown, paused, duration, text]);

  // An event handler, so it calls the prop itself: effect events may only be called from effects.
  const followCta = () => {
    setShown(false);
    setPaused(false);
    onDismiss?.();
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
  };

  return (
    <div
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={onBlur}
      className={
        shown
          ? `bg-ink text-on-ink fixed left-1/2 z-70 flex w-max max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-4 rounded-md px-5 py-3.5 text-sm font-medium shadow-[0_8px_28px_rgba(0,0,0,0.28)] md:bottom-7 ${
              aboveBuyBar ? "bottom-[94px]" : "bottom-[86px]"
            }`
          : "sr-only"
      }
    >
      {shown && (
        <>
          <span>{text}</span>
          <ZoneLink
            href={ctaHref}
            onClick={followCta}
            className="text-on-ink py-1 font-semibold whitespace-nowrap underline"
          >
            {ctaLabel}
          </ZoneLink>
        </>
      )}
    </div>
  );
}
