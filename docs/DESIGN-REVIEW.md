# Design notes

These notes describe the blue and yellow design. They explain the rules to keep when you add or change a page.

## The idea

A lesson visual should look like the thing it explains. Each kind of Kubernetes object has one shape and one color, used on every page.

| Object | Shape | Color |
| --- | --- | --- |
| Pod | Rounded capsule | Yellow |
| Node | Panel with a thick base | White, or dark blue in dark mode |
| Service | Long bar with round ends | Light blue |
| Component, such as a controller | Panel with a dashed inner line | Dark blue |
| Object, such as a Deployment | Document with a folded corner | White |
| Storage | Cylinder | Light blue |
| Terminal or client | Window with three dots | Ink |
| Token | Ticket with a bite out of each side | White |
| GPU | Chip with pins and a row of lights | Ink and yellow |
| KV cache | Tray with a row of cells, some of them filled | Light blue |

The cluster itself is the blue field behind the shapes.

## Rules

- **Color never works alone.** A broken connection is pink and has a cross. A broken object has a dashed outline and a mark. Text says the same thing.
- **Yellow is a fill, or text on a dark surface.** It is too light for text on white.
- **Pods look the same in light and dark mode.** Page surfaces change. Pods, objects and storage do not.
- **One step at a time.** A visual shows one step and one short explanation. The reader moves it with Back, Next step or the step numbers. When a step number is selected, the arrow, Home and End keys also work.
- **Every visual has a text version.** "Read all the steps as text" lists each step, each connection and what the model leaves out.
- **Motion explains a change.** It never starts a loop, and it stops for people who ask for reduced motion.
- **Text is easy to read.** Lesson text is 18 to 19 pixels, and interface text is about 16 pixels or more. Labels inside drawings can be smaller.

Fonts are Archivo for headings, Atkinson Hyperlegible Next for text, and Atkinson Hyperlegible Mono for code. The site serves all three itself.

## Where things live

| File | What it holds |
| --- | --- |
| `src/styles/tokens.css` | Colors and fonts for both themes |
| `src/styles/global.css` | Base elements and buttons |
| `src/styles/shell.css` | Header, footer, page width, search and shortcuts windows |
| `src/styles/cluster-picture.css` | Shapes, connections and the step player |
| `src/components/ClusterPicture.tsx` | Draws every shape |
| `src/lib/picture-layout.ts` | Places objects, connections and labels |
| `src/components/SceneSteps.tsx` | Steps through a lesson visual |
| `src/components/LiveCluster.tsx` | The working cluster on the homepage |
| `src/data/lab-guides/` | Steps, captions and pictures for the lab pages |

## The homepage cluster

Three Pods run on two nodes. Deleting one shows the ReplicaSet creating a Pod with a new name, and the Service leaving it out until it is ready. The steps run one after another so they can be followed. In a real cluster they overlap, and the page says so.

## What the checks cover

- Pages at 1440, 768 and 390 pixels wide, in both themes.
- Automated accessibility checks, keyboard use and reduced motion.
- Unit tests that keep labels and objects from overlapping in lesson and lab pictures.

Automated checks do not replace a review with screen reader users. That review has not been done.

## History

The first design, from October 2026, used neutral panels and IBM Plex. Readers found it plain and small, and its lab page listed every exercise in one long page. The blue and yellow design replaced it in December 2026 and gave every lab its own page. Git history has the earlier review.

![Homepage, labs list, one lab and one lesson visual, before and after the redesign](assets/redesign-before-after.webp)
