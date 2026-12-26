// Scenes blend into the note: its background, and drawing colours that stay readable on it.

const NEUTRAL = /^(?:WHITE|BLACK|(?:LIGHT(?:ER)?_|DARK(?:ER)?_)?GR[AE]Y(?:_[A-E])?)$/;
const SETS_BACKGROUND = /\bbackground_color\b["']?\s*\]?\s*[:=](?!=)/;
const ADDON_SETS_BACKGROUND = /\b(?:config|camera)\b\W{1,3}background_color\b["']?\s*\]?\s*=(?!=)/;

const code = (text) => text.replace(/#.*$/gm, "");

/** True when a scene, or an addon it uses, picks a background itself. */
export function picksBackground(source, addons = new Map()) {
  return SETS_BACKGROUND.test(code(source)) || [...addons.values()].some((text) => ADDON_SETS_BACKGROUND.test(code(text)));
}

/** The colour behind an element as [r, g, b] from 0 to 255, with see-through layers mixed in. */
export function backgroundOf(el) {
  const layers = [getComputedStyle(document.body).getPropertyValue("--background-primary").trim() || "#1e1e1e"];
  for (let node = el, at = layers.length; node instanceof Element; node = node.parentElement) {
    layers.splice(at, 0, getComputedStyle(node).backgroundColor);
  }
  // A canvas understands every colour notation a theme can use, and does the mixing.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  for (const layer of layers) {
    ctx.fillStyle = "transparent";
    ctx.fillStyle = layer;
    ctx.fillRect(0, 0, 1, 1);
  }
  return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
}

export const isDark = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b < 128;

let originals = null;

/**
 * Set the background of the next scene. Manim draws white on black, so on any other background its
 * black, white and greys are spread between that background and the colour that stands out on it.
 * null brings back Manim's own colours.
 */
export function useBackground(wanim, background) {
  originals ??= Object.keys(wanim).filter((name) => NEUTRAL.test(name)).map((name) => [name, wanim[name].to_rgb().toArray()[0]]);
  const back = background ? background.map((v) => v / 255) : [0, 0, 0];
  const front = background && !isDark(background) ? 0 : 1;
  // Colours given by name, such as color="white", are looked up here.
  const named = (wanim.ManimColor.neutrals = {});
  for (const [name, grey] of originals) {
    named[name] = back.map((v) => v + (front - v) * grey);
    // In place, because the defaults of every Manim class hold on to these objects.
    wanim[name].internal = wanim.ManimColor._internal_from_rgba([...named[name], 1]);
  }
  wanim.SVG_HASH_TO_MOB_MAP.clear(); // finished drawings hold colours too
  wanim.config.background_color = wanim.BLACK;
}
