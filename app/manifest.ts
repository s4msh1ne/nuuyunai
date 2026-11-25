import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HERENUU · แผนที่สารหนู",
    short_name: "HERENUU",
    description: "ข่าวและผลตรวจสารหนูตามจังหวัด",
    start_url: "/",
    display: "standalone",
    lang: "th",
    icons: [
      { src: "/nuujang-smile.png", sizes: "1195x1316", type: "image/png" },
    ],
  };
}
