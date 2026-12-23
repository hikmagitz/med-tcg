/** On GitHub Pages the site lives under /<repository>, so the workflow sets BASE_PATH. */
const basePath = process.env.BASE_PATH ?? "";

export default {
  output: "export",
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
};
