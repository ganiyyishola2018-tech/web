import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/hero.css";
import "./styles/sections.css";

// No StrictMode: a second start would rebuild the scene and replay the intro.
createRoot(document.getElementById("root")!).render(<App />);
