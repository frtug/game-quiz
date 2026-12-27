"use client";

import { useEffect, useState } from "react";
import { DEFAULT_DESIGN, mergeDesign, type OverlayDesign } from "./design";
import { fetchDesign, isCloud, subscribeDesign } from "./store";

// The streamer's overlay design: loaded once, then updated live when they save it in the designer.
export function useDesign(ownerId: string): OverlayDesign {
  const [design, setDesign] = useState<OverlayDesign>(DEFAULT_DESIGN);
  useEffect(() => {
    if (!isCloud) return;
    let active = true;
    fetchDesign(ownerId).then((d) => active && setDesign(mergeDesign(d))).catch(() => {});
    const unsubscribe = subscribeDesign(ownerId, (d) => setDesign(mergeDesign(d)));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [ownerId]);
  return design;
}
