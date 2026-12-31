# Kubernetes, Visualized

Learn Kubernetes by seeing it work. 90 visual lessons take you from your first container to the control plane. Puzzles let you fix broken clusters in the browser, a debugger explains why your Pod is stuck, and 48 labs run on your own laptop. A second course, still small, shows you how to run and serve AI models.

[Open Kubernetes, Visualized](https://learn-k8s.chandubodduluri.com/)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/home-dark.webp" />
  <img src="docs/assets/home-light.webp" alt="The homepage: a Service sending traffic to three Pods on two nodes. Clicking a Pod deletes it." />
</picture>

| A lesson visual | A puzzle |
| --- | --- |
| <img src="docs/assets/lesson.webp" alt="A lesson visual with numbered steps, at the step where the scheduler looks up which node runs the cache Pod" /> | <img src="docs/assets/puzzle.webp" alt="A puzzle: a Service that finds no Pods, beside four changes you can try" /> |

| The Pod debugger | A lab |
| --- | --- |
| <img src="docs/assets/debugger.webp" alt="The debugger explains that a container starts and then stops, shows the line that says so, and gives the next command to run" /> | <img src="docs/assets/lab.webp" alt="A lab step with the command to run beside a picture of a Service that has lost its Pods" /> |

## Watch the demo

What happens after `kubectl apply`, and a tour of the lessons, puzzles, debugger and labs, in 49 seconds.

<a href="https://learn-k8s.chandubodduluri.com/#demo">
  <img src="docs/assets/launch-demo-thumbnail.webp" width="640" alt="Watch the narrated demo: what happens after kubectl apply?" />
</a>

## Run locally

Use Node **22.23.4 or newer supported LTS** (the exact baseline is in `.node-version`).

```bash
npm ci
npm run dev
```

Open the local URL printed by Astro. This checkout also contains an ignored project-local Node runtime under `.runtime/node_modules/.bin`; if your system Node is older:

```bash
export PATH="$PWD/.runtime/node_modules/.bin:$PATH"
export ASTRO_TELEMETRY_DISABLED=1
npm run dev
```

Search is indexed from the production build:

```bash
npm run check
npm test
npm run verify:labs
npm run build
npm run preview
```

## What is here

- 30 modules with three lessons each, in the order you should take them. They explain every idea with an example from daily life.
- An [exam map](https://learn-k8s.chandubodduluri.com/exams/) that shows which lessons prepare you for the KCNA, CKAD, CKA and CKS exams.
- [All resources](https://learn-k8s.chandubodduluri.com/resources/): 92 kinds in plain words, each with a comparison and an example file.
- Foundations, intermediate operations, and advanced internals.
- **Going further**: three more lessons on running models.
- **[Inference](https://learn-k8s.chandubodduluri.com/inference/)**: a second course about running and serving models. It has its own path and its own progress. It starts with one module, and you need no cluster and no GPU for it.
- Ten puzzles: broken clusters you repair in the browser, one kubectl command at a time.
- Three questions after every lesson, and a [Review](https://learn-k8s.chandubodduluri.com/review/) page that brings them back after some days.
- [Why is my Pod stuck?](https://learn-k8s.chandubodduluri.com/stuck-pod/): paste the output of `kubectl describe pod` and see the cause, out of 30 common ones. The text never leaves the browser.
- 205 visuals you step through, each with a text version. One shape per kind of object, used on every page.
- Light and dark modes, keyboard controls and reduced-motion support.
- Progress, quiz answers and solved puzzles stay in the browser, and can be exported to a file and imported again.
- 48 labs, each with its own page: 23 give you something broken to fix, and each can check your work with `bash check.sh`. Three capstones bring the parts together.
- Static HTML, MDX, React islands, SVG, Motion, Shiki, and Pagefind.

See [the content contract](docs/CONTENT-CONTRACT.md), [contribution guide](CONTRIBUTING.md), [design notes](docs/DESIGN-REVIEW.md), [local labs](docs/LABS.md), [deployment guide](docs/DEPLOYMENT.md), and [verification record](docs/VERIFICATION.md).

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run check` | Astro/TypeScript diagnostics plus curriculum/reference validation |
| `npm test` | Important domain invariants and progress import protections |
| `npm run build` | Static site plus Pagefind search index |
| `npm run test:e2e` | Representative production browser journeys; requires a running preview on port 4322 and Chrome |
| `npm run verify:labs` | Local exercise asset and manifest validation |
| `npm run audit:performance` | Mobile Lighthouse and initial JavaScript budget against the running preview |
| `npm run deploy` | Deploy the static build to your connected Cloudflare account |

## Publishing and rights

Cloudflare Workers Static Assets serves `learn-k8s.chandubodduluri.com` and builds from `main`. Build and learning functionality do not need an account. To host your own copy, sign in to Cloudflare and set `SITE_URL` to its public address for canonical links and sitemap generation.

Copyright 2026 Chandu B. The project’s original code, lessons, diagrams, and lab materials are licensed under the [Apache License 2.0](LICENSE). See [Third-party notices](THIRD-PARTY-NOTICES.md) for separately licensed material.

This independent resource is not affiliated with Kubernetes or CNCF. Educational models identify their material simplifications; local kind behavior does not establish production HA or cloud-provider guarantees.

The complete technical documentation audit is recorded in [docs/CONTENT-AUDIT.md](docs/CONTENT-AUDIT.md), with per-lesson findings and primary-source coverage for the first 60 lessons of the course. All 90 lessons of the course were written or written again for Kubernetes 1.38 in December 2026, after that audit, and the lessons in Going further were written against it. Review is separate from runtime and production certification.

Website interaction coverage and the two hydration corrections are recorded in [docs/FUNCTIONALITY-AUDIT.md](docs/FUNCTIONALITY-AUDIT.md).
