import { rad, finite, positive } from "../math/complex";
export type Wave = {
  volts: number;
  hz: number;
  phase: number;
  sequence: 1 | -1;
};
export const normal: Wave = { volts: 230, hz: 50, phase: 0, sequence: 1 };
export function waveform({ volts, hz, phase, sequence }: Wave) {
  positive(volts, hz);
  finite(phase);
  if (![1, -1].includes(sequence)) throw Error("ลำดับเฟสต้องเป็น ABC หรือ ACB");
  const peak = Math.SQRT2 * volts,
    line = Math.sqrt(3) * volts,
    period = 1000 / hz;
  finite(peak, line, period);
  const at = (ms: number) => {
    finite(ms);
    return [0, -120, 120].map((offset) => {
      const angle = phase + (360 * ms) / period + offset * sequence;
      const v = peak * Math.sin(angle * rad);
      finite(v);
      return { angle, v };
    });
  };
  return { peak, line, period, at };
}
