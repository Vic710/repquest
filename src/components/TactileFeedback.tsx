"use client";

import { useEffect } from "react";
import { triggerHaptic } from "@/lib/haptics";

let lastRippleAt = 0;
let lastHapticAt = 0;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isPressableTarget(target: EventTarget | null): target is HTMLElement {
  if (!(target instanceof HTMLElement)) return false;
  const el = target.closest("button, [role='button'], .rq-pressable, a[href]") as HTMLElement | null;
  if (!el || el.closest("[data-rq-no-tactile]")) return false;
  if (el instanceof HTMLButtonElement && el.disabled) return false;
  if (el.getAttribute("aria-disabled") === "true") return false;
  return true;
}

function spawnRipple(host: HTMLElement, clientX: number, clientY: number) {
  const rect = host.getBoundingClientRect();
  const ripple = document.createElement("span");
  ripple.className = "rq-ripple";
  const size = Math.max(rect.width, rect.height) * 1.2;
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${clientX - rect.left - size / 2}px`;
  ripple.style.top = `${clientY - rect.top - size / 2}px`;
  const clipHost = host.classList.contains("overflow-hidden") ? host : host;
  clipHost.appendChild(ripple);
  host.classList.add("rq-just-pressed");
  window.setTimeout(() => host.classList.remove("rq-just-pressed"), 180);
  ripple.addEventListener(
    "animationend",
    () => {
      ripple.remove();
    },
    { once: true },
  );
}

export function TactileFeedback() {
  useEffect(() => {
    if (prefersReducedMotion()) return;

    function onPointerDown(event: PointerEvent) {
      if (event.button !== 0) return;
      const target = event.target;
      if (!isPressableTarget(target)) return;
      const host = target.closest("button, [role='button'], .rq-pressable, a[href]") as HTMLElement;
      const now = Date.now();
      if (now - lastRippleAt > 40) {
        lastRippleAt = now;
        spawnRipple(host, event.clientX, event.clientY);
      }
      if (now - lastHapticAt > 120) {
        lastHapticAt = now;
        triggerHaptic("tick");
      }
    }

    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  return null;
}