/** Lets the page answer clicks and draw before going on. Not scheduler.yield(), which comes back ahead of them. */
export const pause = () => new Promise((go) => { setTimeout(go); });

/**
 * Does heavy work without holding the page up, for use in an effect. `work` is a generator that yields
 * wherever it could rest, and now and then it does. It can also yield a promise to wait for. It returns its own clean-up.
 * @template T
 * @param {() => Generator<unknown, T, unknown>} work
 * @param {() => void} [onFail] What to do if it breaks off.
 */
export function inSteps(work, onFail) {
  let over = false;
  let cleanUp;
  const run = async () => {
    const steps = work();
    let began = performance.now();
    let step = steps.next();
    while (!step.done) {
      if (step.value instanceof Promise) await step.value;
      else if (performance.now() - began > 30) await pause();
      else {
        step = steps.next();
        continue;
      }
      if (over) return;
      began = performance.now();
      step = steps.next();
    }
    cleanUp = step.value;
  };
  run().catch((error) => {
    if (over) return;
    reportError(error);
    onFail?.();
  });
  return () => {
    over = true;
    if (typeof cleanUp === "function") cleanUp();
  };
}
