import { TestBed } from '@angular/core/testing';
import { Xmas, commandTyped } from './xmas';

const type = (word: string, target: EventTarget = document.body) => {
  for (const key of word) target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
};

describe('Natal no login (comando secreto)', () => {
  it('reconhece os comandos no meio de outras teclas', () => {
    let b = '';
    let last: 'on' | 'off' | null = null;
    for (const k of 'xyzHoHoHo') ({ buffer: b, command: last } = commandTyped(b, k));
    expect(last).toBe('on');
    for (const k of 'chega') ({ buffer: b, command: last } = commandTyped(b, k));
    expect(last).toBe('off');
  });

  it('hohoho liga neve, trenó e música; chega desliga; nos campos não conta', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    const fixture = TestBed.createComponent(Xmas);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    const input = document.createElement('input');
    document.body.appendChild(input);

    type('hohoho', input);
    fixture.detectChanges();
    expect(el.querySelector('.xmas-snow')).toBeNull();

    type('hohoho');
    fixture.detectChanges();
    expect(el.querySelector('.xmas-snow')).not.toBeNull();
    expect(el.querySelector('.xmas-sleigh')).not.toBeNull();
    expect(play).toHaveBeenCalled();

    type('chega');
    fixture.detectChanges();
    expect(el.querySelector('.xmas-snow')).toBeNull();
    expect(pause).toHaveBeenCalled();
    input.remove();
    el.remove();
  });
});
