import { byView, clamp, reducedMotion, smoothstep as smooth, overdampedSpring } from "./motion.js";
import { setupDaylight } from "./daylight.js";

const allViews = (name, parent = document) => Array.from(parent.querySelectorAll(`[data-view="${name}"]`));
const range = (value, from, to) => clamp((value - from) / (to - from));
const scrollBehavior = () => reducedMotion.matches ? "instant" : "smooth";

const scrollToId = id => {
  const section = id === "contact"
    ? Array.from(document.querySelectorAll("[data-footer]")).find(footer => footer.getClientRects().length)
    : document.getElementById(id);
  section?.scrollIntoView({ behavior: scrollBehavior() });
};

for (const link of document.querySelectorAll('a[href^="#"]')) {
  link.addEventListener("click", event => {
    event.preventDefault();
    scrollToId(link.hash.slice(1));
  });
}

const mobileMenuButton = byView("Menu Button");
const header = byView("Site Header");
const drawer = document.createElement("nav");
drawer.id = "mobile-drawer";
drawer.className = "mobile-drawer";
drawer.hidden = true;
drawer.setAttribute("aria-label", "Site menu");

for (const link of byView("Desktop Navigation").querySelectorAll("a")) {
  const entry = document.createElement(link.hash ? "a" : "span");
  entry.textContent = link.querySelector("p")?.textContent.trim() || link.textContent.trim();
  if (link.hash) {
    entry.href = link.hash;
    entry.addEventListener("click", event => {
      event.preventDefault();
      setMenu(false);
      scrollToId(entry.hash.slice(1));
    });
  }
  drawer.append(entry);
}
header.append(drawer);

function setMenu(open, restoreFocus = false) {
  drawer.hidden = !open;
  mobileMenuButton.setAttribute("aria-expanded", String(open));
  mobileMenuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  if (open) drawer.querySelector("a").focus();
  if (restoreFocus) mobileMenuButton.focus();
}
mobileMenuButton.setAttribute("aria-controls", drawer.id);
setMenu(false);
mobileMenuButton.addEventListener("click", () => setMenu(drawer.hidden));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !drawer.hidden) setMenu(false, true);
});
document.addEventListener("pointerdown", event => {
  if (!drawer.hidden && !header.contains(event.target)) setMenu(false);
});
matchMedia("(min-width: 1200px)").addEventListener("change", () => setMenu(false));

function activate(element, action, label) {
  element.setAttribute("role", "button");
  element.tabIndex = 0;
  if (label) element.setAttribute("aria-label", label);
  element.addEventListener("click", action);
  element.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    action();
  });
}

const hero = document.getElementById("top");
const heroViewport = byView("Hero Viewport (sticky)", hero);
activate(byView("Scroll Cue", hero), () => {
  window.scrollTo({ top: hero.offsetTop + innerHeight * .92, behavior: scrollBehavior() });
}, "Unfold the introduction");
for (const button of allViews("Back to Top")) {
  activate(button, () => window.scrollTo({ top: 0, behavior: scrollBehavior() }));
}

const story = document.getElementById("story");
const stages = [1, 2, 3].map(index => ({
  stage: byView(`Stage ${index}`, story),
  text: byView(`Chapter ${index} Text`, story),
  tabs: allViews(`Chapter ${index} Tab`, story).map(tab => tab.firstElementChild),
}));
let chapterIndex = -1;
function setChapter(progress) {
  const index = Math.min(stages.length - 1, Math.floor(progress * stages.length));
  story.style.setProperty("--chapter-progress", clamp(progress * stages.length - index));
  if (chapterIndex === index) return;
  chapterIndex = index;
  story.dataset.chapter = String(index + 1);
  stages.forEach(({ stage, text, tabs }, i) => {
    const selected = i === index;
    stage.classList.toggle("chapter-covered", i > index);
    stage.setAttribute("aria-hidden", String(!selected));
    text.classList.toggle("chapter-visible", selected);
    text.setAttribute("aria-hidden", String(!selected));
    for (const tab of tabs) {
      tab.classList.toggle("chapter-selected", selected);
      tab.classList.toggle("chapter-completed", i < index);
      tab.setAttribute("aria-pressed", String(selected));
    }
  });
}
stages.forEach(({ tabs }, index) => {
  for (const tab of tabs) {
    activate(tab, () => {
      const bounds = story.getBoundingClientRect();
      const scrollSpan = Math.max(1, story.offsetHeight - innerHeight);
      const stop = (index + .08) / stages.length;
      window.scrollTo({ top: scrollY + bounds.top + scrollSpan * stop, behavior: scrollBehavior() });
    });
  }
});

const drawing = byView("Section – Drawing");
const drawingBackdrop = byView("Backdrop", drawing);
const drawingPaths = Array.from(drawing.querySelectorAll("path[stroke-dashoffset]"));
const drawingLabels = Array.from(drawing.querySelectorAll("svg g"));
const drawingCounters = Array.from(drawing.querySelectorAll("svg + div")).map(node => node.lastElementChild);
const manifesto = document.querySelector("[data-manifesto]");
const manifestoTokens = Array.from(manifesto.querySelectorAll(".manifesto-word, .manifesto-photo"));
const progressBar = byView("Scroll Progress");
const reveal = document.querySelector(".scroll-reveal");
const revealWords = Array.from(reveal.querySelectorAll(".reveal-word-fill"));

function paintReveal(progress) {
  const softness = 12;
  const overlap = .8;
  revealWords.forEach((word, index) => {
    const phase = clamp((progress * (revealWords.length + overlap) - index) / (1 + overlap));
    const edge = -softness + phase * (100 + 2 * softness);
    word.style.setProperty("--reveal-mask", `linear-gradient(to right, #000 ${edge - softness}%, transparent ${edge + softness}%)`);
  });
}
const glideReveal = overdampedSpring(0, paintReveal, { stiffness: 164, damping: 43.2, mass: .875, precision: .0001 });

let onFrame = 0;
function stickyProgress(section) {
  const bounds = section.getBoundingClientRect();
  return clamp(-bounds.top / Math.max(1, bounds.height - innerHeight));
}
function updateScroll() {
  onFrame = 0;
  const heroProgress = stickyProgress(hero);
  const zoom = reducedMotion.matches ? Number(heroProgress > .35) : smooth(range(heroProgress, .015, .61));
  const titleOut = range(heroProgress, .025, .29);
  const end = smooth(range(heroProgress, .52, .75));
  heroViewport.style.setProperty("--hero-scale", .36 + .64 * zoom);
  heroViewport.style.setProperty("--hero-radius", `${22 * (1 - zoom)}px`);
  heroViewport.style.setProperty("--hero-grid", 1 - range(heroProgress, 0, .22));
  heroViewport.style.setProperty("--hero-text", 1 - titleOut);
  heroViewport.style.setProperty("--drift-left", `${-120 * titleOut}px`);
  heroViewport.style.setProperty("--drift-right", `${120 * titleOut}px`);
  heroViewport.style.setProperty("--hero-end", end);
  heroViewport.style.setProperty("--hero-lift", `${40 * (1 - end)}px`);
  heroViewport.style.setProperty("--hero-final-visibility", end ? "visible" : "hidden");
  progressBar.style.setProperty("--progress", clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)));

  const manifestoBounds = manifesto.getBoundingClientRect();
  const manifestoProgress = clamp((innerHeight * .8 - manifestoBounds.top) / Math.max(1, manifestoBounds.height));
  const activeTokens = Math.round(manifestoProgress * manifestoTokens.length);
  manifestoTokens.forEach((token, index) => token.classList.toggle("is-visible", index < activeTokens));

  const revealBounds = reveal.getBoundingClientRect();
  const revealProgress = clamp((innerHeight * .98 - revealBounds.top) / Math.max(1, revealBounds.height + innerHeight * .38));
  glideReveal(reducedMotion.matches ? 1 : revealProgress);

  setChapter(stickyProgress(story));
  const drawingProgress = stickyProgress(drawing);
  drawingBackdrop.style.opacity = smooth(range(drawingProgress, .42, .9));
  drawingPaths.forEach((path, i) => {
    const start = (i % 10) * .018;
    path.setAttribute("stroke-dashoffset", 1 - range(drawingProgress, start, start + .65));
  });
  drawingLabels.forEach(label => { label.style.opacity = range(drawingProgress, .3, .72); });
  drawingCounters.forEach(counter => {
    if (counter) counter.textContent = `${Math.round(drawingProgress * 100)} %`;
  });
}
function scheduleScroll() {
  if (!onFrame) onFrame = requestAnimationFrame(updateScroll);
}
window.addEventListener("scroll", scheduleScroll, { passive: true });
window.addEventListener("resize", scheduleScroll);
window.addEventListener("load", scheduleScroll, { once: true });
document.fonts.ready.then(scheduleScroll);
reducedMotion.addEventListener("change", scheduleScroll);
scheduleScroll();

if (!reducedMotion.matches && "IntersectionObserver" in window) {
  const arrivals = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-visible");
      arrivals.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -7% 0px" });
  document.documentElement.classList.add("motion-ready");
  document.querySelectorAll("[data-enter]").forEach(node => arrivals.observe(node));
}

setupDaylight();

const faq = allViews("Question Row");
for (const [index, question] of faq.entries()) {
  const answer = question.nextElementSibling;
  answer.id = `answer-${index + 1}`;
  answer.inert = true;
  question.setAttribute("aria-controls", answer.id);
  question.addEventListener("click", () => {
    const open = question.getAttribute("aria-expanded") === "true";
    faq.forEach(other => {
      const active = other === question && !open;
      other.setAttribute("aria-expanded", String(active));
      other.nextElementSibling.inert = !active;
    });
  });
}

for (const form of document.querySelectorAll("[data-newsletter]")) {
  const status = form.querySelector("[role=status]");
  form.addEventListener("submit", event => {
    event.preventDefault();
    status.textContent = "Demo form. No email was sent.";
  });
  form.addEventListener("input", () => { status.textContent = ""; });
}
