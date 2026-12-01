import { Component, DestroyRef, afterNextRender, inject, input, signal } from '@angular/core';

// Comandos secretos da tela de login (digitados fora dos campos do formulário)
export const XMAS_ON = 'hohoho';
export const XMAS_OFF = 'chega';
// Música de fundo (public/natal/)
export const XMAS_SONG = '/natal/jingle_bells.mp3';

// Guarda as últimas teclas e diz qual comando acabou de ser digitado
export function commandTyped(buffer: string, key: string): { buffer: string; command: 'on' | 'off' | null } {
  const next = (buffer + key.toLowerCase()).slice(-12);
  return { buffer: next, command: next.endsWith(XMAS_ON) ? 'on' : next.endsWith(XMAS_OFF) ? 'off' : null };
}

// Natal na tela de login: enfeites e árvore no painel da marca (em dezembro) e, com o comando secreto,
// neve caindo, o trenó do Papai Noel cruzando a tela e Last Christmas tocando.
@Component({
  selector: 'app-xmas',
  template: `
    @if (decor()) {
      <div class="xmas-decor" aria-hidden="true">
        <svg class="xmas-decor__baubles" viewBox="0 0 400 120" preserveAspectRatio="xMidYMin meet">
          @for (b of baubles; track b.x) {
            <line [attr.x1]="b.x" y1="0" [attr.x2]="b.x" [attr.y2]="b.y - b.r" stroke="#e9d8a6" stroke-width="1.5" />
            <rect [attr.x]="b.x - 4" [attr.y]="b.y - b.r - 5" width="8" height="6" rx="1.5" fill="#d4af37" />
            <circle [attr.cx]="b.x" [attr.cy]="b.y" [attr.r]="b.r" [attr.fill]="b.color" />
            <circle [attr.cx]="b.x - b.r / 3" [attr.cy]="b.y - b.r / 3" [attr.r]="b.r / 4" fill="#fff" opacity=".45" />
          }
        </svg>
        <svg class="xmas-decor__tree" viewBox="0 0 200 260">
          <polygon points="100,8 106,26 125,26 110,37 116,55 100,44 84,55 90,37 75,26 94,26" fill="#f5c451" />
          <polygon points="100,40 150,110 50,110" fill="#1f7a3a" />
          <polygon points="100,80 168,170 32,170" fill="#21894a" />
          <polygon points="100,125 186,235 14,235" fill="#2a9d4b" />
          <rect x="88" y="235" width="24" height="22" fill="#7a4a24" />
          @for (o of ornaments; track $index) {
            <circle class="xmas-decor__light" [attr.cx]="o[0]" [attr.cy]="o[1]" r="5" [attr.fill]="o[2]" [style.animation-delay]="$index * 0.3 + 's'" />
          }
        </svg>
        <svg class="xmas-decor__gifts" viewBox="0 0 160 80">
          <rect x="6" y="30" width="56" height="48" rx="4" fill="#c1121f" />
          <rect x="29" y="30" width="10" height="48" fill="#f5c451" />
          <rect x="6" y="48" width="56" height="9" fill="#f5c451" />
          <rect x="74" y="44" width="40" height="34" rx="4" fill="#2a78d6" />
          <rect x="90" y="44" width="8" height="34" fill="#fff" />
          <rect x="122" y="22" width="34" height="56" rx="4" fill="#2a9d4b" />
          <rect x="134" y="22" width="9" height="56" fill="#c1121f" />
          <path d="M34 30c-12-14-22-4-10 0m10 0c12-14 22-4 10 0" fill="none" stroke="#f5c451" stroke-width="4" />
        </svg>
      </div>
    }

    @if (on()) {
      <div class="xmas-snow" aria-hidden="true">
        @for (f of flakes; track $index) {
          <span [style.left.%]="f.left" [style.width.px]="f.size" [style.height.px]="f.size" [style.animation-duration.s]="f.duration" [style.animation-delay.s]="f.delay"></span>
        }
      </div>
      <svg class="xmas-sleigh" viewBox="0 0 420 120" aria-hidden="true">
        <!-- Renas -->
        @for (x of [250, 330]; track x) {
          <g [attr.transform]="'translate(' + x + ',30)'" fill="#8b5a2b">
            <ellipse cx="30" cy="40" rx="30" ry="13" />
            <rect x="8" y="48" width="5" height="26" /><rect x="22" y="50" width="5" height="24" /><rect x="40" y="50" width="5" height="24" /><rect x="52" y="48" width="5" height="26" />
            <path d="M54 34l12-18 10 4-6 16z" />
            <circle cx="72" cy="20" r="9" />
            <path d="M68 12l-6-12M64 6l-6 2M74 12l4-12M77 5l6 0" stroke="#5c3a1a" stroke-width="3" fill="none" />
            @if (x === 330) {
              <circle cx="81" cy="22" r="4" fill="#ff3b3b" />
            }
          </g>
        }
        <path d="M150 70 L250 62" stroke="#d4af37" stroke-width="2" />
        <!-- Trenó com o Papai Noel -->
        <g transform="translate(20,20)">
          <circle cx="78" cy="30" r="16" fill="#c1121f" />
          <circle cx="84" cy="14" r="10" fill="#f2c9a0" />
          <path d="M74 10q10-18 22-2z" fill="#c1121f" /><circle cx="97" cy="7" r="4" fill="#fff" />
          <path d="M76 18q8 14 16 0" fill="#fff" />
          <rect x="30" y="20" width="40" height="24" rx="6" fill="#8b5a2b" />
          <path d="M20 40 H140 Q150 40 146 58 H30 Q14 58 20 40z" fill="#c1121f" />
          <path d="M14 72 H140 Q156 72 160 60" stroke="#d4af37" stroke-width="5" fill="none" stroke-linecap="round" />
          <path d="M40 58v14M120 58v14" stroke="#d4af37" stroke-width="4" />
        </g>
      </svg>
      <aside class="xmas-music">
        <p>🎄 Digite <kbd>{{ off }}</kbd> para desligar</p>
      </aside>
    }
  `,
})
export class Xmas {
  // Enfeites do painel da marca (só no período de Natal)
  readonly decor = input(false);
  // Escuta os comandos secretos (neve, trenó e música). A instância do app (todas as telas) escuta; a do login só desenha os enfeites
  readonly secret = input(true);
  protected readonly on = signal(false);
  protected readonly off = XMAS_OFF;

  protected readonly baubles = [
    { x: 40, y: 50, r: 12, color: '#c1121f' },
    { x: 110, y: 80, r: 15, color: '#f5c451' },
    { x: 190, y: 40, r: 10, color: '#2a9d4b' },
    { x: 270, y: 90, r: 14, color: '#c1121f' },
    { x: 350, y: 55, r: 12, color: '#2a78d6' },
  ];
  protected readonly ornaments: [number, number, string][] = [
    [90, 80, '#f5c451'], [118, 98, '#ff3b3b'], [70, 140, '#2a78d6'], [126, 150, '#f5c451'], [100, 120, '#fff'],
    [60, 210, '#ff3b3b'], [100, 190, '#f5c451'], [145, 215, '#2a78d6'], [38, 228, '#fff'], [165, 230, '#ff3b3b'],
  ];
  protected readonly flakes = Array.from({ length: 70 }, () => ({
    left: Math.random() * 100,
    size: 3 + Math.random() * 6,
    duration: 6 + Math.random() * 8,
    delay: -Math.random() * 14,
  }));

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (!this.secret()) return;
      let buffer = '';
      const onKey = (e: KeyboardEvent) => {
        // Nada do que é digitado nos campos (e-mail e senha) conta como comando
        if (e.key.length !== 1 || (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
        const typed = commandTyped(buffer, e.key);
        buffer = typed.buffer;
        if (typed.command) this.toggle(typed.command === 'on');
      };
      document.addEventListener('keydown', onKey);
      destroyRef.onDestroy(() => {
        document.removeEventListener('keydown', onKey);
        this.song?.pause();
      });
    });
  }

  private song?: HTMLAudioElement;

  // Liga/desliga neve, trenó e a música de fundo (o play vem da tecla digitada, então o navegador deixa tocar)
  private toggle(on: boolean) {
    this.on.set(on);
    if (on) {
      this.song ??= Object.assign(new Audio(XMAS_SONG), { loop: true, volume: 0.6 });
      this.song.play().catch(() => undefined); // sem o arquivo, segue só com a neve e o trenó
    } else this.song?.pause();
  }
}
