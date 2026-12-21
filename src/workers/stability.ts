import { simulate, type Scenario } from "../simulations/transientStability";
self.onmessage = ({ data }: MessageEvent<Scenario>) => {
  try {
    self.postMessage({ result: simulate(data) });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
