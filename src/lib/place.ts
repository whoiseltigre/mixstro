/** Places as people typed them ("Fullerton,CA", "Austin, Tx") read the same way everywhere: "Fullerton, CA". */
export function tidyPlace(place: string) {
  const typed = place.trim();
  // Typed without the shift key ("east austin") or with caps lock on: give each word its capital.
  const cased = typed === typed.toLowerCase() || (typed.length > 3 && typed === typed.toUpperCase()) ? typed.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, gap: string, ch: string) => gap + ch.toUpperCase()) : typed;
  return cased
    .replace(/\s*,\s*/g, ", ")
    .replace(/, ([a-z]{2})$/i, (_, st: string) => `, ${st.toUpperCase()}`);
}
