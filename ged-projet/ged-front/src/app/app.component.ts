import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  AfterViewInit,
  PLATFORM_ID,
  Renderer2,
  inject,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './core/theme.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <div class="star-layer" aria-hidden="true"></div>
    <div class="app-content"><router-outlet /></div>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; position: relative; isolation: isolate; }
    .star-layer {
      position: fixed;
      z-index: 2;
      pointer-events: none;
      inset: 0;
    }
    .cursor-star {
      position: fixed;
      z-index: 2;
      color: #e6fbff;
      font: 9px/1 sans-serif;
      text-shadow: 0 0 4px #67e8f9, 0 0 9px rgba(34, 211, 238, .8);
      pointer-events: none;
      animation: star-twinkle .65s ease-out forwards;
    }
    .app-content { position: relative; z-index: 1; }

    @keyframes star-twinkle {
      0% { opacity: 0; transform: translate(-50%, -50%) scale(.25) rotate(0); }
      22% { opacity: .95; transform: translate(-50%, -50%) scale(1) rotate(24deg); }
      100% { opacity: 0; transform: translate(-50%, -68%) scale(.25) rotate(80deg); }
    }

    @media (prefers-reduced-motion: reduce) {
      .star-layer { display: none; }
    }
  `],
})
export class AppComponent implements AfterViewInit {
  private readonly theme = inject(ThemeService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly renderer = inject(Renderer2);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);
  private readonly activeStars = new Map<HTMLElement, () => void>();

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const motionPreference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)');
    if (motionPreference?.matches || !finePointer?.matches) return;

    const starLayer = this.host.nativeElement.querySelector('.star-layer');
    if (!starLayer) return;

    let lastX: number | null = null;
    let lastY: number | null = null;
    let lastSpawnTime = 0;
    const stopPointerMove = this.renderer.listen('document', 'pointermove', (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;

      const { clientX: x, clientY: y } = event;
      const now = performance.now();
      const movedEnough = lastX === null || lastY === null || Math.hypot(x - lastX, y - lastY) >= 18;
      if (!movedEnough || (lastX !== null && now - lastSpawnTime < 45)) return;

      lastX = x;
      lastY = y;
      lastSpawnTime = now;
      this.spawnStar(starLayer, x, y);
    });
    const stopPointerLeave = this.renderer.listen('window', 'pointerleave', () => {
      lastX = null;
      lastY = null;
    });

    this.destroyRef.onDestroy(() => {
      stopPointerMove();
      stopPointerLeave();
      for (const [star, stopAnimation] of this.activeStars) {
        stopAnimation();
        this.renderer.removeChild(starLayer, star);
      }
      this.activeStars.clear();
    });
  }

  private spawnStar(layer: Element, x: number, y: number): void {
    const star = this.renderer.createElement('span') as HTMLElement;
    this.renderer.addClass(star, 'cursor-star');
    this.renderer.setProperty(star, 'textContent', '✦');
    this.renderer.setStyle(star, 'left', `${x}px`);
    this.renderer.setStyle(star, 'top', `${y}px`);

    const stopAnimation = this.renderer.listen(star, 'animationend', () => {
      stopAnimation();
      this.renderer.removeChild(layer, star);
      this.activeStars.delete(star);
    });

    this.activeStars.set(star, stopAnimation);
    this.renderer.appendChild(layer, star);
  }
}
