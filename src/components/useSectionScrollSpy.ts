"use client";

import { useEffect } from "react";

/**
 * Deterministic scroll-spy for sticky-header documentation pages.
 * Tracks section bounding boxes on scroll/resize rather than relying on
 * IntersectionObserver, avoiding missed updates on tall sections or page bottom.
 */
export function useSectionScrollSpy(
  sectionIds: readonly string[],
  onActiveChange: (id: string) => void,
  topOffset = 148,
) {
  const joinedIds = sectionIds.join(",");

  useEffect(() => {
    const ids = joinedIds ? joinedIds.split(",") : [];
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;

    let rafId = 0;

    const updateActive = () => {
      rafId = 0;
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 24;
      if (atBottom) {
        onActiveChange(sections[sections.length - 1].id);
        return;
      }
      let current = sections[0].id;
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= topOffset) {
          current = section.id;
        } else {
          break;
        }
      }
      onActiveChange(current);
    };

    const schedule = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateActive);
    };

    updateActive();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("hashchange", schedule);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("hashchange", schedule);
    };
  }, [joinedIds, onActiveChange, topOffset]);
}
