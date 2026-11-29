import { useEffect, useState } from "react";

// Must match the key used by the small script in index.html.
const KEY = "intellisupport_theme";

function savedTheme() {
  try {
    const value = localStorage.getItem(KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null; // storage blocked (private mode, etc.)
  }
}

// index.html already set data-theme before React loaded, so start from that.
function currentTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function useTheme() {
  const [theme, setTheme] = useState(currentTheme);

  // Every color in the app is a CSS variable, so this one attribute switches them all.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Until the driver picks a theme, follow the phone or computer setting live.
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event) => {
      if (!savedTheme()) setTheme(event.matches ? "dark" : "light");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem(KEY, next); // remember the driver's choice
    } catch {
      // storage blocked: the theme still changes for this visit
    }
  }

  return { theme, toggleTheme };
}
