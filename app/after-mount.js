/**
 * Runs heavy set-up just after mounting, for use as an effect: `build` returns its own clean-up.
 * In development React mounts everything twice in a row; waiting a moment means only the mount
 * that stays does the work.
 */
export function afterMount(build) {
  let cleanUp;
  const timeout = window.setTimeout(() => { cleanUp = build(); });
  return () => {
    window.clearTimeout(timeout);
    cleanUp?.();
  };
}
