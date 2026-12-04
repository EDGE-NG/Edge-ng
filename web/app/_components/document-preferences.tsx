// Keep the bootstrap self-contained so it can run before the app hydrates.
export function restoreDocumentPreferences() {
  const root = document.documentElement;
  try {
    const stored = localStorage.getItem("edge-theme");
    const prefersLight = stored === "system" && window.matchMedia("(prefers-color-scheme: light)").matches;
    root.dataset.theme = stored === "light" || prefersLight ? "light" : "dark";
    root.dataset.motion = localStorage.getItem("edge-motion") === "reduce" ? "reduce" : "full";
  } catch {
    root.dataset.theme = "dark";
    root.dataset.motion = "full";
  }
}

export const documentPreferencesScript = `(${restoreDocumentPreferences.toString()})();`;

export function DocumentFonts() {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@300;400;500;600&family=Archivo:wdth,wght@100..125,400..900&display=swap"
        rel="stylesheet"
      />
    </>
  );
}
