const byId = id => document.getElementById(id);
const svgNS = "http://www.w3.org/2000/svg";
const scene = byId("svg");
const road = byId("road");
const roadLength = road.getTotalLength();
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const root = document.documentElement;
let themeChoice = null;
try {
  const saved = localStorage.getItem("profile-theme");
  if (saved === "light" || saved === "dark") themeChoice = saved;
} catch {}

function applyTheme() {
  root.dataset.theme = themeChoice || (systemTheme.matches ? "dark" : "light");
  byId("theme").textContent = root.dataset.theme === "dark" ? "Light mode" : "Dark mode";
}
byId("theme").addEventListener("click", () => {
  themeChoice = root.dataset.theme === "dark" ? "light" : "dark";
  applyTheme();
  try { localStorage.setItem("profile-theme", themeChoice); } catch {}
});
systemTheme.addEventListener("change", () => {
  if (!themeChoice) applyTheme();
});
window.addEventListener("storage", event => {
  if (event.key !== "profile-theme" && event.key !== null) return;
  themeChoice = event.newValue === "light" || event.newValue === "dark" ? event.newValue : null;
  applyTheme();
});
applyTheme();

function svgElement(tag, attributes) {
  const element = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

function distanceAtX(x) {
  let low = 0;
  let high = roadLength;
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (road.getPointAtLength(middle).x < x) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

// Landscape details follow the shapes and positions in the reference scene.
byId("ground").setAttribute("d", road.getAttribute("d") + " V420 H-400Z");
for (const [x, y, scale] of [
  [20,372,1], [52,380,1.3], [215,374,1.1], [245,384,1.4], [395,372,1.2],
  [560,350,1.1], [590,366,1.5], [625,352,1], [775,372,1.2], [925,350,1.3], [955,366,1.6]
]) {
  byId("trees").append(svgElement("polygon", {
    fill: "var(--tree)", transform: `translate(${x} ${y}) scale(${scale})`,
    points: "0,-46 11,-26 6,-26 15,-10 8,-10 18,6 -18,6 -8,-10 -15,-10 -6,-26 -11,-26"
  }));
}
for (const [x, y] of [[140,346], [480,338], [700,318], [845,334]]) {
  const house = svgElement("g", { transform: `translate(${x} ${y})` });
  house.append(
    svgElement("rect", { width: 44, height: 24, fill: "var(--wall)" }),
    svgElement("polygon", { points: "-6,0 22,-17 50,0", fill: "var(--roof)" }),
    svgElement("rect", { x: 7, y: 7, width: 9, height: 9, fill: "var(--pane)" }),
    svgElement("rect", { x: 28, y: 7, width: 9, height: 9, fill: "var(--pane)" })
  );
  byId("houses").append(house);
}
for (const [x, y, radius] of [
  [60,40,2.6], [230,60,1.6], [300,28,1.6], [470,44,2.6], [560,80,1.6],
  [640,34,1.6], [740,66,2.6], [900,30,1.6], [200,110,1.6], [500,120,2.6]
]) {
  byId("stars").append(svgElement("circle", { cx: x, cy: y, r: radius }));
}

const stops = projects.map((project, index) => {
  const distance = distanceAtX(project.x);
  const y = road.getPointAtLength(distance).y;
  const name = project.signName || project.name;
  const width = name.length * 9 + 26;
  const sign = svgElement("g", { class: "sign", transform: `translate(${project.x} ${y - 6})` });
  const label = svgElement("text", { y: -76 });
  label.textContent = name;
  sign.append(
    svgElement("path", { d: "M0 0V-70", stroke: "var(--scene-ink)", "stroke-width": 4 }),
    svgElement("rect", { x: -width / 2, y: -98, width, height: 32, rx: 6 }),
    label
  );
  byId("signs").append(sign);
  const option = document.createElement("label");
  const radio = document.createElement("input");
  radio.type = "radio";
  radio.name = "need";
  radio.value = String(index);
  option.append(radio, document.createTextNode(project.need));
  byId("needs").append(option);
  return { project, distance, sign, radio };
});

let position = stops[0].distance;
let destination = position;
let direction = 1;
let frame = 0;

function draw() {
  const point = road.getPointAtLength(position);
  const next = road.getPointAtLength(Math.min(roadLength, position + 2));
  const angle = Math.atan2(next.y - point.y, next.x - point.x) * 180 / Math.PI;
  byId("bus").setAttribute("transform", `translate(${point.x} ${point.y - 5}) rotate(${angle})`);
  byId("face").setAttribute("transform", `scale(${direction} 1)`);
  if (!scene.clientHeight || !scene.clientWidth) return;
  const width = 380 * scene.clientWidth / scene.clientHeight;
  const left = width >= 960 ? (960 - width) / 2 : Math.max(0, Math.min(960 - width, point.x - width / 2));
  scene.setAttribute("viewBox", `${left} 0 ${width} 380`);
  scene.style.setProperty("--camera-x", `${left}px`);
}

function choose(index, jump = false) {
  const stop = stops[index];
  if (!stop) return;
  stops.forEach((item, i) => {
    item.sign.classList.toggle("on", i === index);
    item.radio.checked = i === index;
  });
  const { project } = stop;
  const title = document.createElement("h2");
  title.textContent = project.name;
  const description = document.createElement("p");
  description.textContent = project.description;
  const stack = document.createElement("p");
  stack.className = "stack";
  stack.textContent = project.stack.join(", ");
  const links = project.links.map(link => {
    const anchor = document.createElement("a");
    anchor.href = link.url;
    anchor.textContent = link.label;
    return anchor;
  });
  byId("out").replaceChildren(title, description, stack, ...links);

  cancelAnimationFrame(frame);
  destination = stop.distance;
  const from = position;
  const delta = destination - from;
  if (delta) direction = delta < 0 ? -1 : 1;
  if (jump || reducedMotion.matches || !delta) {
    position = destination;
    draw();
    return;
  }
  const duration = 500 + Math.abs(delta) * 1.6;
  let start = null;
  frame = requestAnimationFrame(function step(time) {
    if (start === null) start = time;
    const progress = Math.min(1, (time - start) / duration);
    const eased = progress < .5 ? 2 * progress ** 2 : 1 - (2 - 2 * progress) ** 2 / 2;
    position = from + delta * eased;
    draw();
    if (progress < 1) frame = requestAnimationFrame(step);
  });
}

byId("needs").addEventListener("change", event => {
  if (event.target.matches('input[name="need"]')) choose(Number(event.target.value));
});
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) {
    cancelAnimationFrame(frame);
    position = destination;
    draw();
  }
});
choose(0, true);
window.addEventListener("resize", draw);
if ("ResizeObserver" in window) new ResizeObserver(draw).observe(scene);
