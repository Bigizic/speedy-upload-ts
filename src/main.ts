import "./index.css";
import { mountSpeedyDemo } from "./demo-panel";
import { renderLanding } from "./site/landing";

const app = document.getElementById("app");
if (!app) throw new Error("#app missing");

renderLanding(app);

const demoRoot = document.getElementById("speedy-demo-root");
if (demoRoot) mountSpeedyDemo(demoRoot);
