import type { Layer } from '@plotka/core';
import { useProfile } from '../lib/useProcessed';
import { useStore } from '../store';
import { NumberField, Row, Section } from './controls';
import styles from './FillTab.module.css';

/** MOTION-3: drawing and moving speed for the selected layer, in % of the machine's maximum. */
export function SpeedSection({ layer }: { layer: Layer }) {
  const setLayer = useStore((s) => s.setLayer);
  const profile = useProfile();
  const { speedPenDown, speedPenUp } = layer.settings;
  const mm = (pct: number, max: number) => `${Math.round((max * pct) / 100)} mm/s`;
  return (
    <Section title="Speed" help="plotting#speed">
      <Row label="Drawing">
        <NumberField
          value={speedPenDown}
          min={1}
          max={100}
          step={5}
          suffix="%"
          onChange={(v) => setLayer(layer.id, { settings: { speedPenDown: Math.round(v) } })}
          title="Speed with the pen down. Slower gives darker, cleaner lines with thin or dry pens."
        />
        <span className={styles.muted}>{mm(speedPenDown, profile.motion.maxSpeedPenDown)}</span>
      </Row>
      <Row label="Moving">
        <NumberField
          value={speedPenUp}
          min={1}
          max={100}
          step={5}
          suffix="%"
          onChange={(v) => setLayer(layer.id, { settings: { speedPenUp: Math.round(v) } })}
          title="Speed with the pen up, between lines."
        />
        <span className={styles.muted}>{mm(speedPenUp, profile.motion.maxSpeedPenUp)}</span>
      </Row>
      {speedPenDown > 50 && (
        <p className={styles.muted}>
          Fast drawing can make thin pens skip. Try a small test first.
        </p>
      )}
      <Row label="">
        <label
          className={styles.check}
          title="Draw each line from the end it starts at in the file or fill, even when starting from the other end would save travel. For a parallel or brush pen, so every stroke starts the same way."
        >
          <input
            type="checkbox"
            checked={!!layer.settings.keepDirection}
            onChange={(e) => setLayer(layer.id, { settings: { keepDirection: e.target.checked } })}
          />
          Keep each line's direction
        </label>
      </Row>
    </Section>
  );
}
