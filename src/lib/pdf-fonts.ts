import path from "node:path";
import { Font } from "@react-pdf/renderer";

// Read from disk at request time; next.config.ts ships the folder with the route
const FONT_DIR = path.join(process.cwd(), "src/assets/pdf-fonts");

const INDIC_FONTS = [
  "NotoDevanagari",
  "NotoBengali",
  "NotoGurmukhi",
  "NotoGujarati",
  "NotoTamil",
  "NotoTelugu",
  "NotoKannada",
  "NotoMalayalam",
];

/** Each letter uses the first font in the list that has it. */
export const PDF_FONT_STACK = ["Overpass", ...INDIC_FONTS];

Font.register({
  family: "Overpass",
  fonts: ([400, 700, 900] as const).map((fontWeight) => ({
    src: path.join(FONT_DIR, `Overpass-${fontWeight}.ttf`),
    fontWeight,
  })),
});
for (const family of INDIC_FONTS) {
  Font.register({
    family,
    fonts: ([400, 700] as const).map((fontWeight) => ({
      src: path.join(FONT_DIR, `${family}-${fontWeight}.woff`),
      fontWeight,
    })),
  });
}

// Keep words whole, and only break ones too long for a column
const MAX_WORD = 18;
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });
Font.registerHyphenationCallback((word) => {
  const letters = Array.from(graphemes.segment(word), (s) => s.segment);
  if (letters.length <= MAX_WORD) return [word];
  const parts: string[] = [];
  for (let i = 0; i < letters.length; i += 8) {
    parts.push(letters.slice(i, i + 8).join(""));
  }
  return parts;
});

export type CleanText = (text: string, fallback?: string) => string;

/**
 * PDF fonts have no emoji, and a missing letter prints as garbage. The returned
 * function drops what cannot be drawn, and uses the fallback if no words are left.
 */
export async function loadPdfText(): Promise<CleanText> {
  await Promise.all(
    PDF_FONT_STACK.map((fontFamily) =>
      Font.load({ fontFamily, fontWeight: 400 }),
    ),
  );
  const fonts = PDF_FONT_STACK.map(
    (fontFamily) => Font.getFont({ fontFamily, fontWeight: 400 })?.data,
  );
  const canDraw = (char: string) =>
    /\s/.test(char) ||
    fonts.some(
      (font) =>
        font &&
        "hasGlyphForCodePoint" in font &&
        font.hasGlyphForCodePoint(char.codePointAt(0)!),
    );

  return (text, fallback = "") => {
    const clean = Array.from(text.normalize("NFC"))
      .filter(canDraw)
      .join("")
      .replace(/[^\S\n]+/g, " ")
      .trim();
    return /[\p{L}\p{N}]/u.test(clean) ? clean : fallback;
  };
}
