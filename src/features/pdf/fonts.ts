import { Font } from "@react-pdf/renderer";
import oswald600 from "@fontsource/oswald/files/oswald-latin-600-normal.woff?url";
import oswald700 from "@fontsource/oswald/files/oswald-latin-700-normal.woff?url";
import dm400 from "@fontsource/dm-sans/files/dm-sans-latin-400-normal.woff?url";
import dm600 from "@fontsource/dm-sans/files/dm-sans-latin-600-normal.woff?url";

let done = false;

/** Registers the brand fonts for PDFs. Files ship with the app, so no internet lookup is needed. */
export function registerFonts() {
  if (done) return;
  Font.register({ family: "Oswald", fonts: [{ src: oswald600, fontWeight: 600 }, { src: oswald700, fontWeight: 700 }] });
  Font.register({ family: "DM Sans", fonts: [{ src: dm400, fontWeight: 400 }, { src: dm600, fontWeight: 600 }] });
  Font.registerHyphenationCallback((word) => [word]);
  done = true;
}
