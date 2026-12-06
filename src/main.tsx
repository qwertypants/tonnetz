import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { registerOfflineApp } from "./offline";
import { restoreTheme } from "./ThemeSelector";
import "./style.css";
import "@fontsource-variable/rethink-sans/wght.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "./animaxxing.css";
restoreTheme();
const darkScheme = window.matchMedia("(prefers-color-scheme: dark)");
const forcedScheme = window.matchMedia("(forced-colors: active)");
const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
const syncChrome = () => {
  if (themeMeta) themeMeta.content = forcedScheme.matches
    ? getComputedStyle(document.documentElement).backgroundColor
    : darkScheme.matches ? "#090706" : "#fff7ef";
};
syncChrome();
darkScheme.addEventListener("change", syncChrome);
forcedScheme.addEventListener("change", syncChrome);
const root = document.getElementById("root");
if (root)
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );

void registerOfflineApp();
