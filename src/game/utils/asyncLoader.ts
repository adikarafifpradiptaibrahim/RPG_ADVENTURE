/**
 * Principal WebGL Performance Engineer & Browser Architecture Specialist
 * Anti-Freeze Smooth Loading Scheduler & Time-Slicing Helper
 *
 * Uses double-hop scheduling (requestAnimationFrame + setTimeout(0)) via yieldToMain()
 * every 12-14ms so Chrome compositor, animations, and UI events stay at 60 FPS with
 * 0 "Page Unresponsive" warnings.
 */

import { getDeviceProfile } from './deviceProfiler';

export const DEFAULT_TIME_SLICE_MS = 12;

/**
 * Yields control back to the browser event loop and paint pipeline cleanly.
 */
export async function yieldToMain(): Promise<void> {
  await new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => setTimeout(resolve, 0));
    } else {
      setTimeout(resolve, 0);
    }
  });
}

/**
 * Releases control back to the main thread for the current frame.
 */
export async function hardYield(): Promise<void> {
  await yieldToMain();
}

export class SmoothLoadScheduler {
  private lastYield = performance.now();
  private budgetMs: number;

  constructor(budgetMs?: number) {
    this.budgetMs = Math.max(12, Math.min(14, budgetMs ?? Math.max(DEFAULT_TIME_SLICE_MS, getDeviceProfile().loadFrameBudgetMs)));
  }

  setBudget(budgetMs: number): void {
    this.budgetMs = Math.max(6, budgetMs);
  }

  getBudget(): number {
    return this.budgetMs;
  }

  reset(): void {
    this.lastYield = performance.now();
  }

  getElapsed(): number {
    return performance.now() - this.lastYield;
  }

  async yieldIfNeeded(force = false): Promise<void> {
    if (force || performance.now() - this.lastYield >= this.budgetMs) {
      await yieldToMain();
      this.lastYield = performance.now();
    }
  }
}

let globalScheduler: SmoothLoadScheduler | null = null;

export function getLoadingScheduler(): SmoothLoadScheduler {
  if (!globalScheduler) {
    const profile = getDeviceProfile();
    globalScheduler = new SmoothLoadScheduler(
      Math.max(DEFAULT_TIME_SLICE_MS, Math.min(14, profile.loadFrameBudgetMs + 6))
    );
  }
  return globalScheduler;
}

export async function yieldToBrowser(force = false): Promise<void> {
  await getLoadingScheduler().yieldIfNeeded(force);
}
