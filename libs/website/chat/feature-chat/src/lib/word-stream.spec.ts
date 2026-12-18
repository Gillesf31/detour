import { vi } from 'vitest';
import { WordStream } from './word-stream';

describe('WordStream', () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  it('paces complete words across chunks and finishes before showing cards', async () => {
    vi.useFakeTimers();
    const seen: string[] = [];
    const stream = new WordStream((text) => seen.push(text));
    stream.write('Un lac tran');
    expect(seen).toEqual(['Un']);
    stream.write('Un lac tranquille au');
    const done = stream.finish('Un lac tranquille au soleil.');
    expect(seen).toEqual(['Un']);
    await vi.runAllTimersAsync();
    await done;
    expect(seen).toEqual([
      'Un',
      'Un lac',
      'Un lac tranquille',
      'Un lac tranquille au',
      'Un lac tranquille au soleil.',
    ]);
  });
  it('overlaps word reveals and lets the last word fade in before replacing the paragraph', async () => {
    vi.useFakeTimers();
    const seen: string[] = [];
    const stream = new WordStream((text) => seen.push(text));
    const finished = vi.fn();
    const done = stream.finish('Un beau lac').then(finished);
    await vi.advanceTimersByTimeAsync(100);
    expect(seen).toEqual(['Un', 'Un beau', 'Un beau lac']);
    expect(finished).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(160);
    await done;
    expect(finished).toHaveBeenCalledOnce();
  });

  it.each([true, false])(
    'lets the last word fade with trailing spaces (draft received: %s)',
    async (draft) => {
      vi.useFakeTimers();
      const stream = new WordStream(vi.fn());
      const finished = vi.fn();
      if (draft) stream.write('Hello ');
      const done = stream.finish('Hello ').then(finished);
      await vi.advanceTimersByTimeAsync(149);
      expect(finished).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      await done;
      expect(finished).toHaveBeenCalledOnce();
    },
  );

  it('discards buffered words on failure', () => {
    vi.useFakeTimers();
    const seen: string[] = [];
    const stream = new WordStream((text) => seen.push(text));
    stream.write('Un lac tranquille');
    stream.stop();
    vi.runAllTimers();
    expect(seen).toEqual(['Un']);
  });
});
