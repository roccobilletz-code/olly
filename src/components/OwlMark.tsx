const OWL_PATH =
  "M12.2 22.5C10.4 18.8 9.2 13.6 10 9C13.6 11.2 16.8 13.6 19.2 15.4C22.6 14.2 27 13.8 32 13.8C37 13.8 41.4 14.2 44.8 15.4C47.2 13.6 50.4 11.2 54 9C54.8 13.6 53.6 18.8 51.8 22.5C54.2 25.4 55.2 29.2 55 33.4C54.8 39.2 53.2 44.2 50.4 48.2C48.6 50.8 48.2 52.8 48 54.6C42.8 55.4 37.4 55.6 32 55.6C26.6 55.6 21.2 55.4 16 54.6C15.8 52.8 15.4 50.8 13.6 48.2C10.8 44.2 9.2 39.2 9 33.4C8.8 29.2 9.8 25.4 12.2 22.5Z";

const BEAK_PATH = "M32 34.2C29.6 36.4 29.4 39.6 32 41.8C34.6 39.6 34.4 36.4 32 34.2Z";

export function OwlMark({ size = 36, tone = "forest" }: { size?: number; tone?: "forest" | "white" }) {
  const fill = tone === "white" ? "#FAF8F4" : "#1B3B2B";
  const eye = tone === "white" ? "#132A1F" : "#FFFFFF";
  const pupil = tone === "white" ? "#FAF8F4" : "#1B3B2B";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d={OWL_PATH} fill={fill} />
      <ellipse cx="23" cy="28.5" rx="7.8" ry="8.2" fill={eye} />
      <ellipse cx="41" cy="28.5" rx="7.8" ry="8.2" fill={eye} />
      <circle cx="23" cy="28.5" r="3.4" fill={pupil} />
      <circle cx="41" cy="28.5" r="3.4" fill={pupil} />
      <path d={BEAK_PATH} fill={eye} />
    </svg>
  );
}
