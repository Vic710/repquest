"use client";

import { useEffect, useId, useRef } from "react";
import { ensureRqBackNavListeners, registerOverlayClose, registerOverlayOpen } from "@/lib/rqBackNav";

/**
 * Binds a modal/sheet/overlay to the browser history stack so Android/iOS Back closes it first.
 */
export function useOverlayBackNav(
  isOpen: boolean,
  onClose: () => void,
  overlayId?: string,
): void {
  const reactId = useId();
  const id = overlayId ?? `overlay-${reactId}`;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const wasOpenRef = useRef(false);

  useEffect(() => {
    ensureRqBackNavListeners();
  }, []);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      registerOverlayOpen(id, () => onCloseRef.current());
    }
    if (!isOpen && wasOpenRef.current) {
      registerOverlayClose(id);
    }
    wasOpenRef.current = isOpen;
  }, [id, isOpen]);
}