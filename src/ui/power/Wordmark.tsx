import { useEffect, useRef } from 'react';
import { WORDMARK, WORDMARK_WIDTH } from '../../mascot/logo.ts';
import { paint } from '../../mascot/paint.ts';
import { useTheme } from '../machine.ts';

/** The name of the system, drawn pixel by pixel. */
export function Wordmark({ scale }: { scale: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { colors } = useTheme();
  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, WORDMARK_WIDTH, WORDMARK.length);
    paint(context, WORDMARK, { o: colors.green, G: colors.bright });
  }, [colors]);
  return (
    <canvas
      ref={canvas}
      width={WORDMARK_WIDTH}
      height={WORDMARK.length}
      style={{ width: WORDMARK_WIDTH * scale, height: WORDMARK.length * scale }}
      role="img"
      aria-label="Macanux"
    />
  );
}
