import { getCollection, type CollectionEntry } from 'astro:content';
import { courseOf, courses, getModule, isCore, modules, type Course } from '../data/modules';
export type Lesson = CollectionEntry<'lessons'>;
const place = new Map(modules.map((module,index)=>[module.id,index]));
/** In the order of the modules list. Module ids are names, not positions: m23 comes first. */
export const getLessons = async () => (await getCollection('lessons')).sort((a,b)=>place.get(a.data.module)!-place.get(b.data.module)!||a.data.order-b.data.order);
export const lessonCourse = (lesson:Lesson) => courseOf(getModule(lesson.data.module));
export const isCoreLesson = (lesson:Lesson) => isCore(getModule(lesson.data.module));
/** The lessons that count towards a course, without "Going further". */
export const getCoreLessons = async (course:Course) => (await getLessons()).filter(lesson => lessonCourse(lesson) === course && isCoreLesson(lesson));
export const lessonHref = (lesson:Lesson) => `${courses[lessonCourse(lesson)].lessons}/${lesson.data.level}/${lesson.id.split('/').pop()}/`;
