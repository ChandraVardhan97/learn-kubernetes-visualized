import { getCollection, type CollectionEntry } from 'astro:content';
import { isCore, modules } from '../data/modules';
export type Lesson = CollectionEntry<'lessons'>;
const place = new Map(modules.map((module,index)=>[module.id,index]));
/** In the order of the modules list. Module ids are names, not positions: m23 comes first. */
export const getLessons = async () => (await getCollection('lessons')).sort((a,b)=>place.get(a.data.module)!-place.get(b.data.module)!||a.data.order-b.data.order);
/** The lessons of the course, without "Going further". */
export const isCoreLesson = (lesson:Lesson) => isCore(lesson.data.level);
export const lessonHref = (lesson:Lesson) => `/learn/${lesson.data.level}/${lesson.id.split('/').pop()}/`;
