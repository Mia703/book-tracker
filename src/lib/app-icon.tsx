import { ImageResponse } from "next/og";

/** The Shelf app icon: a white serif "S." on deep pink, drawn at any size. */
export function renderAppIcon(size: number, { padded = false } = {}) {
  // Maskable icons need their content inside the middle 80% safe zone.
  const scale = padded ? 0.7 : 1;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#8a1a45",
          color: "#ffffff",
          fontSize: size * 0.62 * scale,
          fontFamily: "serif",
        }}
      >
        S<span style={{ color: "#f7b8cf" }}>.</span>
      </div>
    ),
    { width: size, height: size },
  );
}
