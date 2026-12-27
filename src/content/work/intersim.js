import intersimThumbnail from "../../assets/thumbnails/intersimThumbnail.webp";

/** @type {import("../../types/types.js").Entry} */
const intersim = {
  id: "intersim",
  kind: "work",
  thumbnail: {
    thumbnailSource: intersimThumbnail,
    thumbnailAlt: "Fountain at Founders Park, Purdue University",
  },
  org: {
    name: "Purdue Digital Twin Lab",
    logoSrc: "/macbook/stickers/intersimSticker.webp",
    logoAlt: "Driving simulator steering wheel",
  },
  title: "Undergraduate Researcher",
  startDate: new Date("2026-12-27"),
  tags: ["Digital Twins", "Driving Simulation", "Unity"],
  body: [
    {
      type: "paragraph",
      text: "I'm joining the [Purdue Digital Twin Lab](https://purduedigitaltwin.github.io/) as an undergraduate researcher, where I'll be working on an extension to [InterSim](https://purduedigitaltwin.github.io/InterSim/).",
    },
    {
      type: "paragraph",
      text: "InterSim is the lab's driving simulator, built in Unity. It recreates real intersections as digital twins, so people or automated driving algorithms can drive through them under the same conditions and researchers can compare the results.",
    },
    {
      type: "paragraph",
      text: "I'm just getting started, so check back soon for updates!",
    },
  ],
};

export default intersim;
