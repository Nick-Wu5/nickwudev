# WuXDesign

![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-hand--written-1572B6?logo=css3&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-r184-000000?logo=threedotjs&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![marked](https://img.shields.io/badge/marked-Markdown-lightgrey)
![Vercel](https://img.shields.io/badge/deployed%20on-Vercel-000000?logo=vercel&logoColor=white)

My personal site: a 3D model of my real laptop, covered in stickers that each open a piece of my work, projects or life.

I was deliberate about how I used AI on this project. For each new feature, I had Claude generate quizzes and printable concept sheets so my learning kept pace with what I was building. I skipped React and UI kits and wrote everything in plain HTML, CSS and JavaScript to strengthen my fundamentals: the DOM, flexbox layout, CSS transitions, media queries and ES modules. Vite is the only build tool. It was also my first time working in 3D, so I used Three.js to learn how a scene, a camera and a render loop fit together.

## Demo

https://github.com/user-attachments/assets/fffda5c1-28c5-4350-b7c3-8f55d1290525

_Clicking stickers on the laptop to open work and project cards._

- **The laptop**: a GLTF MacBook lit by a room environment map, slowly turning on limited OrbitControls.
- **Stickers**: textured planes attached to the lid. Raycasting tells which one the cursor is over; hovered
  stickers ease up in size and show a torn-paper note beside the laptop with an arrow, and clicking one opens its card in a side panel.
- **Cards and subpages**: the Work / Projects / Me tabs are built from plain JS content files, and each entry has
  its own subpage. The "Me" page is written in Markdown and rendered with `marked`.
- **Mobile**: on small screens the 3D model is dropped and the render loop stops, so only the cards are shown.

## Adding an entry

```sh
npm run new -- project parkr --name "Parkr" --sticker ~/Desktop/parkr.png
npm run stickers
```

`new` converts the images to WebP and creates the content file and sticker (run it alone to see every option).
`stickers` opens the site with an editor for dragging, resizing and rotating stickers on the lid. Saving writes to
`src/three/stickers.json`. The editor only exists in the dev server.

## What I learned

**Frontend fundamentals**

- Building and updating the page with DOM APIs and template strings, including escaping content before it goes into HTML
- Responsive layout with separate mobile and desktop stylesheets, and `matchMedia` to change behavior on resize
- Sliding panels and tabs with CSS transitions, coordinated in JS through `transitionend`
- Font loading order and preloading so the first screen doesn't flash
- A multi-page Vite build without a framework router

**Three.js**

- Scene, camera and renderer setup, tone mapping, and color spaces
- Loading a `.glb` model and attaching meshes to one of its parts (the lid)
- Converting mouse coordinates to normalized device coordinates for raycasting
- Smoothing hover animations with `lerp` inside the render loop
- Keeping the canvas sized correctly with `ResizeObserver` and the projection matrix
