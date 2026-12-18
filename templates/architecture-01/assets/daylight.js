import { byView, clamp, smoothstep, overdampedSpring } from "./motion.js";

// Time, color grade, strength, exposure, contrast, saturation, and warmth.
const grades = [
  { hour: 6, tint: [110, 140, 205], alpha: .42, exposure: .70, contrast: .94, saturation: .82, warmth: .10 },
  { hour: 8, tint: [255, 226, 196], alpha: .20, exposure: .95, contrast: 1, saturation: .96, warmth: .45 },
  { hour: 12, tint: [255, 252, 244], alpha: .06, exposure: 1.07, contrast: 1.08, saturation: 1.04, warmth: .15 },
  { hour: 16, tint: [255, 214, 160], alpha: .22, exposure: 1.02, contrast: 1.05, saturation: 1.08, warmth: .60 },
  { hour: 18.5, tint: [255, 150, 82], alpha: .40, exposure: .90, contrast: 1.03, saturation: 1.14, warmth: 1 },
  { hour: 20, tint: [72, 90, 160], alpha: .46, exposure: .62, contrast: .93, saturation: .80, warmth: .30 },
  { hour: 21, tint: [28, 36, 86], alpha: .56, exposure: .46, contrast: .90, saturation: .70, warmth: .10 },
];
const times = [
  [8, "Dawn. Cool shadows stretch across the floor."],
  [11, "Daybreak. Pale sun traces the inner wall."],
  [15, "Midday. The brightest light defines the room."],
  [18, "Afternoon. The stone gathers warmth."],
  [Infinity, "Dusk. Warm lamps light the room."],
];
const mix = (a, b, t) => a + (b - a) * t;
const formatHour = hour => {
  const minutes = Math.floor(hour * 60 + 1e-5);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};

function interpolateGrade(hour) {
  const next = grades.findIndex(key => hour <= key.hour);
  if (next === 0 || next === -1) return next === 0 ? grades[0] : grades.at(-1);
  const { hour: start, tint, alpha, exposure, contrast, saturation, warmth } = grades[next - 1];
  const end = grades[next];
  const t = smoothstep((hour - start) / (end.hour - start));
  return {
    tint: tint.map((channel, i) => Math.round(mix(channel, end.tint[i], t))),
    alpha: mix(alpha, end.alpha, t),
    exposure: mix(exposure, end.exposure, t),
    contrast: mix(contrast, end.contrast, t),
    saturation: mix(saturation, end.saturation, t),
    warmth: mix(warmth, end.warmth, t),
  };
}

export function setupDaylight() {
  const slider = document.getElementById("daylight-time");
  const view = byView("Light View");
  const sliderMin = Number(slider.min);
  const sliderMax = Number(slider.max);
  const timeLabel = byView("Time", view).querySelector("p");
  const caption = byView("Caption", view).querySelector("p");
  const room = byView("Room Photo", view);
  const overlay = byView("Color Grade", view);
  const sun = byView("Sunlight", view);
  const shafts = byView("Sun Beams", view);
  const lamp = byView("Lamp Glow", view);
  const nightTint = byView("Night Tint", view);
  const vignette = byView("Vignette", view);

  function paint(value) {
    const hour = clamp(value, sliderMin, sliderMax);
    const { tint, alpha, exposure, contrast, saturation, warmth } = interpolateGrade(hour);
    const progress = (hour - 6) / 15;
    const elevation = Math.sin(progress * Math.PI);
    const lowSun = 1 - elevation;
    const darkness = clamp((hour - 18) / 3) * .5 + clamp((8 - hour) / 2) * .25;
    room.style.filter = `brightness(${exposure}) contrast(${contrast}) saturate(${saturation})`;
    overlay.style.backgroundColor = `rgba(${tint.join(", ")}, ${alpha})`;

    const glow = `255, ${Math.round(mix(236, 178, warmth))}, ${Math.round(mix(214, 110, warmth))}`;
    sun.style.background = `radial-gradient(ellipse 55% 80% at ${8 + 84 * progress}% ${90 - 70 * elevation}%, rgba(${glow}, ${(.12 + .5 * elevation) * .85}), transparent 70%)`;

    const beamColor = `255, ${Math.round(mix(240, 186, warmth))}, ${Math.round(mix(220, 120, warmth))}`;
    const beamAlpha = clamp(elevation * .55 * (.45 + .55 * lowSun)) * .42;
    const width = 6 + 8 * lowSun;
    const stops = [[18, 1], [40, .7], [62, .45]].map(([offset, strength]) =>
      `transparent ${offset}%, rgba(${beamColor}, ${beamAlpha * strength}) ${offset + width}%, transparent ${offset + width * 2}%`
    );
    shafts.style.background = `linear-gradient(${115 + 130 * progress}deg, ${stops.join(", ")})`;

    nightTint.style.opacity = darkness * .7;
    lamp.style.opacity = clamp((hour - 18) / 2.2) + clamp(7 - hour) * .35;
    vignette.style.opacity = .15 + clamp((hour - 17.5) / 3.5) * .65 + clamp((7.5 - hour) / 1.5) * .35;
  }

  const glide = overdampedSpring(Number(slider.value), paint, { stiffness: 90, damping: 22, mass: .6 });

  function changeHour(hour) {
    const formatted = formatHour(hour);
    timeLabel.textContent = formatted;
    caption.textContent = times.find(([until]) => hour < until)[1];
    slider.setAttribute("aria-valuetext", formatted);
    slider.style.setProperty("--slider-progress", `${(hour - sliderMin) / (sliderMax - sliderMin) * 100}%`);
    glide(hour);
  }

  view.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse") return;
    const bounds = view.getBoundingClientRect();
    const fraction = clamp((event.clientX - bounds.left) / bounds.width);
    const hour = mix(sliderMin, sliderMax, fraction);
    slider.value = hour;
    changeHour(hour);
  });
  slider.addEventListener("input", () => changeHour(Number(slider.value)));
  paint(Number(slider.value));
  changeHour(Number(slider.value));
}
