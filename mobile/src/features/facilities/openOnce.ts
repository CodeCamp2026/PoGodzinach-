import { router, type Href } from 'expo-router';

let lastPushAt = 0;

/** router.push odporny na podwójne kliknięcie (np. na wolnym telefonie) — drugi ekran się nie otworzy. */
export function openOnce(href: Href): void {
  const now = Date.now();
  if (now - lastPushAt < 800) return;
  lastPushAt = now;
  router.push(href);
}
