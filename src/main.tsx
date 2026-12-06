import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { registerOfflineApp } from "./offline";
import "./style.css";
import "@fontsource-variable/rethink-sans/wght.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "./animaxxing.css";
const darkScheme = window.matchMedia("(prefers-color-scheme: dark)");
const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
const syncChrome = () => {
  if (themeMeta) themeMeta.content = darkScheme.matches ? "#0a0a0a" : "#ffffff";
};
syncChrome();
darkScheme.addEventListener("change", syncChrome);
const root = document.getElementById("root");
if (root)
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );

void registerOfflineApp();
