/** Places as people typed them ("Fullerton,CA", "Austin, Tx") read the same way everywhere: "Fullerton, CA". */
export function tidyPlace(place: string) {
  return place
    .trim()
    .replace(/\s*,\s*/g, ", ")
    .replace(/, ([a-z]{2})$/i, (_, st: string) => `, ${st.toUpperCase()}`);
}
