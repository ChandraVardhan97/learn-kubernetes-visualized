# Content authoring contract

Each module has three focused MDX lessons in `src/content/lessons/<level>/<slug>.mdx`. Their drawings are in `src/content/scenes/<level>/<lesson-id>.json`, an array of Scene objects. Modules are defined in `src/data/modules.ts`, in the order people take them. An id such as `m05-l02` never changes, because links and saved progress use it. A new module gets the next free number wherever it stands in the course, so m23 comes first.

Frontmatter fields: lessonId, title, description, level, module, order (1 to 3), minutes (integer), prerequisites (lesson ids), objectives (3 strings), concepts (array of {id, title, scene}), sources (array of {title, url}, official https sources first), lab, reviewed (the date somebody checked the content), kubernetesVersion.

## Two courses

The site has a Kubernetes course and an Inference course. A module of the second one has `course: 'inference'` in `src/data/modules.ts`, and its lessons and scenes are in `inference/<level>/`. Lessons of both courses follow the format below, with two differences for Inference: `testedWith` (such as "vLLM 0.30.0") may stand in place of kubernetesVersion, and `<MayBeAsked ask="...">` with a question from a job interview takes the place of `<ExamTip>`. Its labs that run without the cluster have `dockerOnly: true`. Only finished work is linked, and every count on a page comes from the lessons that exist.

## How a lesson reads

Write for somebody who is new to the topic and reads English as a second language. Use short sentences and everyday words. Explain a term the first time you use it, and only one new term at a time.

A lesson has these parts, in this order:

1. A problem from daily life that the reader knows. The course returns to one place, a restaurant called the Mango Tree. Its cooks, kitchens and orders stand for the parts of a cluster. Use the same picture for the same part in every lesson.
2. The idea in plain words, with real YAML, real commands, and what you see when you run them.
3. At least one `<RealLife title="...">` note with a comparison. Say where the comparison stops being true if that could mislead somebody.
4. The drawings, each with `<Scene id="..." />` next to the text that it explains.
5. The mistakes people make, and how to notice them.
6. `<KeyPoints>` with three to five sentences to remember.
7. `<ExamTip for="CKA, CKAD">` with what the exams ask. Keep `src/data/exams.ts` up to date as well.
8. "Check your understanding" with at least one question in `<details><summary>Question</summary>Answer and reason</details>`.
9. A link to the lab, such as `/labs/m06/`, and one sentence about the next lesson.

The three notes need no import. All lessons of the course follow this format, and `npm run check` tests it. The lessons in Going further are shorter.

Run every command before you publish it. Do not make up results. Use stable APIs, and say so when something needs an add-on or does not work on a local cluster. The page lists the sources from the frontmatter, so do not repeat them in the text.

Scene JSON shape:
```ts
type Scene = {
 id: string; title: string;
 kind: 'cluster'|'flow'|'ownership'|'lifecycle'|'scheduling'|'storage'|'policy'|'chart'|'queue';
 description: string;
 assumption: string; // material simplification only, concrete
 frames: Frame[]; // 3-6 sequential, concept-specific states
 variants?: {id:string;label:string;description:string;frames:Frame[]}[]; // at least one meaningful alternate/failure scenario
};
type Frame = {
 title:string; narration:string;
 nodes: {id:string;label:string;detail?:string;type?:'control'|'node'|'pod'|'service'|'storage'|'actor'|'object'|'token'|'gpu'|'cache';state?:'idle'|'active'|'ready'|'warning'|'failed';x?:number;y?:number;group?:string}[];
 edges?: {from:string;to:string;label?:string;state?:'idle'|'active'|'blocked'}[];
 metrics?: {label:string;value:number;max:number;unit?:string}[];
 code?:string; // accurate YAML or kubectl with current frame's values
};
```
Positions are optional. Default renderer lays out up to 6 nodes in a 3-column 2-row layout; use at most 8. When specifying positions, coordinates are node top-left in a 760x340 viewBox, node size 170x72, x between 20 and 570 and y between 25 and 235. Arrows reference node IDs. Each diagram must make the narrated mechanism legible. Use actual component/resource names and a meaningful alternate branch. A scene's frames and code are the single source for visible diagram and narration. Can use subset of nodes each step.

The labels and texts in a drawing follow the same rules for plain wording as the lesson.

## The page of all resources

`/resources/` is built from `src/data/resources.ts` and one YAML file for each kind in `src/data/manifests/`. Before you change an example, let a cluster check it: `kubectl apply --dry-run=server --validate=strict -f src/data/manifests/deployment.yaml`. Kinds that Kubernetes makes itself have shortened real output.

## Share pictures

Every page has a picture for LinkedIn, X and Slack in `public/share`, made from its title and first drawing. After adding a lesson or lab, or changing its title, run `npm run build`, start `npm run preview -- --port 4322`, run `npm run build:share -- <lesson or lab-id>`, and build again. The build fails if a page has no picture.
