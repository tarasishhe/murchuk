export const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
export const smoothstep = value => value * value * (3 - 2 * value);
export const byView = (name, parent = document) => parent.querySelector(`[data-view="${name}"]`);

export function overdampedSpring(initial, render, { stiffness, damping, mass, precision = .001 }) {
  const discriminant = Math.sqrt(damping ** 2 - 4 * stiffness * mass);
  const slow = (-damping + discriminant) / (2 * mass);
  const fast = (-damping - discriminant) / (2 * mass);

  let position = initial;
  let target = initial;
  let velocity = 0;
  let startedAt = 0;
  let slowWeight = 0;
  let fastWeight = 0;
  let frame = 0;

  function sample(time) {
    const elapsed = (time - startedAt) / 1000;
    const slowDecay = slowWeight * Math.exp(slow * elapsed);
    const fastDecay = fastWeight * Math.exp(fast * elapsed);
    position = target + slowDecay + fastDecay;
    velocity = slow * slowDecay + fast * fastDecay;
  }

  function tick(time) {
    sample(time);
    if (Math.abs(position - target) < precision && Math.abs(velocity) < precision * 4) {
      frame = 0;
      velocity = 0;
      position = target;
    } else {
      frame = requestAnimationFrame(tick);
    }
    render(position);
  }

  return value => {
    if (reducedMotion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      velocity = 0;
      target = value;
      position = target;
      render(position);
      return;
    }

    if (value === target) return;
    const now = performance.now();
    if (frame) sample(now);
    target = value;
    const distance = position - target;
    // Retarget with the current velocity so moving the pointer stays smooth.
    slowWeight = (velocity - fast * distance) / (slow - fast);
    fastWeight = distance - slowWeight;
    startedAt = now;
    if (!frame) frame = requestAnimationFrame(tick);
  };
}
