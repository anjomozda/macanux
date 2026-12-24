import { ANIMATIONS } from '../../mascot/sprites.ts';
import { useMachine } from '../machine.ts';
import { Sprite } from '../Sprite.tsx';
import { useAnyKey } from './useAnyKey.ts';
import css from './Rest.module.css';

/** The machine is off. Something in the dark is still looking at you. */
export function Off() {
  const { system } = useMachine();
  useAnyKey(() => system.wake(), 900);
  return (
    <div className={css.off} role="status">
      <div className={css.eyes}>
        <Sprite animation={ANIMATIONS.hiding} scale={4} />
      </div>
      <p className={css.hint}>Any key switches the machine on.</p>
    </div>
  );
}
