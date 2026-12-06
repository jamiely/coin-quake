// Window placement for the cabinet: fill the display the game opens on, whatever its orientation.
// A fixed landscape size left most of a portrait (rotated) monitor unused.
export const FULLSCREEN_FLAG = "--fullscreen";
// Opens the perf HUD (fps, physics/render ms) for measuring on the cabinet. Not `--debug`: Electron reserves that
// switch for its own debugger and exits before the window opens.
export const PERF_OVERLAY_FLAG = "--perf-overlay";

/** The query string the game page loads with: `?debug` turns on the perf HUD. */
export function pageQuery(argv) {
  return argv.includes(PERF_OVERLAY_FLAG) ? "?debug" : "";
}

/**
 * @param {{ bounds: Electron.Rectangle, workArea: Electron.Rectangle }} display
 * @param {readonly string[]} argv
 */
export function windowLayout(display, argv) {
  const fullscreen = argv.includes(FULLSCREEN_FLAG);
  const area = fullscreen ? display.bounds : display.workArea;
  return {
    fullscreen,
    bounds: { x: area.x, y: area.y, width: area.width, height: area.height },
  };
}
