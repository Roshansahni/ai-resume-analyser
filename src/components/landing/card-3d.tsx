"use client";

import { useEffect, useRef, type HTMLAttributes, type PointerEvent } from "react";
import { useMotionPreference } from "./motion-preference";

export function Card3D({ className = "", onPointerMove, onPointerLeave, ...props }: HTMLAttributes<HTMLDivElement>) {
  const card = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const { reduced } = useMotionPreference();
  useEffect(() => () => { if (frame.current) window.cancelAnimationFrame(frame.current); }, []);
  useEffect(() => {
    if (reduced && card.current) {
      if (frame.current) window.cancelAnimationFrame(frame.current);
      frame.current = 0;
      card.current.style.removeProperty("transform");
      card.current.style.removeProperty("--spot-opacity");
    }
  }, [reduced]);
  function move(event: PointerEvent<HTMLDivElement>) {
    onPointerMove?.(event);
    if (reduced || event.pointerType !== "mouse" || !window.matchMedia("(pointer: fine)").matches) return;
    const target = event.currentTarget;
    const bounds = target.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
    if (frame.current) window.cancelAnimationFrame(frame.current);
    frame.current = window.requestAnimationFrame(() => {
      target.style.transform = `perspective(1000px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 6}deg) translateY(-3px)`;
      target.style.setProperty("--spot-x", `${x * 100}%`);
      target.style.setProperty("--spot-y", `${y * 100}%`);
      target.style.setProperty("--spot-opacity", "1");
      frame.current = 0;
    });
  }
  function leave(event: PointerEvent<HTMLDivElement>) {
    onPointerLeave?.(event);
    if (frame.current) window.cancelAnimationFrame(frame.current);
    frame.current = 0;
    event.currentTarget.style.removeProperty("transform");
    event.currentTarget.style.removeProperty("--spot-opacity");
  }
  return <div ref={card} className={`landing-card-3d ${className}`} onPointerMove={move} onPointerLeave={leave} {...props} />;
}
