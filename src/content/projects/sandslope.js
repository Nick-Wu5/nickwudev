import sandslopeLogo from "../../assets/logos/sandslopeLogo.webp";
import darkRidge from "../../assets/content/darkRidgePic.webp";
import twoPeaks from "../../assets/content/twoPeaksPic.webp";
import topDown from "../../assets/content/topDown.webp";

/** @type {import("../../types/types.js").Entry} */
const entry = {
  id: "sandslope",
  kind: "project",
  thumbnail: {
    thumbnailSource: topDown,
    thumbnailAlt: "SandSlope thumbnail",
  },
  org: {
    name: "SandSlope",
    logoSrc: sandslopeLogo,
    logoAlt: "SandSlope logo",
  },
  title: "AR Ski Resort Sandbox",
  startDate: new Date("2026-12-26"),
  endDate: new Date("2026-12-26"),
  repoUrl: "https://github.com/Nick-Wu5/SandSlope",
  tags: ["C++", "OpenGL", "GLSL", "Kinect"],
  body: [
    {
      type: "paragraph",
      text: "SandSlope is an augmented reality sandbox that turns whatever you sculpt into a ski resort in real time. Build a mountain and runs appear on its faces. Dig a valley and they reroute.",
    },
    {
      type: "media",
      src: darkRidge,
      alt: "darkRidge demo of ridge",
      caption: "Side angle of a ridge configuration",
      kind: "gif",
    },
    {
      type: "paragraph",
      text: "I built it as the final project for my computer graphics class, where we could take what we'd learned all semester in any creative direction we wanted. The class introduced me to OpenGL, the graphics pipeline, image transformations, and writing my own vertex and fragment shaders. That gave me the base intuition, and honestly the confidence, to take on something like this.",
    },
    {
      type: "paragraph",
      text: "I'd seen videos of the UC Davis AR Sandbox, and Purdue's computer science building already had a similar setup: a sandbox with a Kinect and a projector mounted above it. I wanted to understand how it worked from the ground up, then put my own spin on it.",
    },
    {
      type: "paragraph",
      text: "The Kinect reads the height of the sand, and the projector paints a live topographic map back onto it. To keep that map steady, I filtered out sensor noise and people's hands, so only the sand shapes the terrain. The Kinect and projector also didn't line up, so I applied an image transformation I'd first learned in class, a homography, to map one onto the other.",
    },
    {
      type: "media",
      src: twoPeaks,
      alt: "Close-up of the sandbox with projected terrain, ski runs and base camps",
      caption: "Top down view of the runs and base camps",
      kind: "gif",
    },
    {
      type: "paragraph",
      text: "The most challenging part was designing a believable ski resort on terrain that could be anything. It was as much an art problem as a technical one: the resort had to look like somewhere you'd want to ski, but it also had to follow logic that held up no matter what someone sculpted.",
    },
    {
      type: "paragraph",
      text: "Summits are peaks that stand out from the sand around them, and bases, which took several iterations to get right, sit on low, flat ground. A Dijkstra search spreads out from the bases to find the ski runs, favoring gentler slopes and avoiding cliffs. Runs are then graded by relative difficulty: I compare the steepest stretch of every run on the mountain, so the gentlest are green, the middle are blue, and the steepest are black. Finally, animated skiers carve their way down.",
    },
    {
      type: "paragraph",
      text: "I love building things people can interact with, and this project culminated in a public demo for students across multiple sections of my class. After I spoke about the technical components, 50+ people came by to see it, and many shaped their own resorts. Seeing it work for so many people in a live setting (with minimal errors) was incredibly rewarding.",
    },
    {
      type: "paragraph",
      text: "For a full demo and a more detailed look at the architecture, check out the [GitHub](https://github.com/Nick-Wu5/SandSlope).",
    },
  ],
};

export default entry;
