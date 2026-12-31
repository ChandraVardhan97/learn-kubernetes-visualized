/** `lastLesson` is the last one opened anywhere. `lastIn` remembers it for each course, so both can continue. */
export interface Progress {version:1;completed:string[];bookmarks:string[];lastLesson?:string;lastIn?:Record<string,string>}
export const PROGRESS_KEY='kubernetes-visualized:progress:v1';
export const emptyProgress=():Progress=>({version:1,completed:[],bookmarks:[]});
const lastIn=(value:unknown,keep=(_:string)=>true):Pick<Progress,'lastIn'>=>{
 const entries=value&&typeof value==='object'?Object.entries(value).filter((entry):entry is [string,string]=>typeof entry[1]==='string'&&keep(entry[1])):[];
 return entries.length?{lastIn:Object.fromEntries(entries)}:{};
};
export const openLesson=(progress:Progress,id:string,course:string):Progress=>({...progress,lastLesson:id,lastIn:{...progress.lastIn,[course]:id}});
export function parseProgress(text:string):Progress {
 const value:unknown=JSON.parse(text);
 if(!value||typeof value!=='object') throw new Error('Choose a valid progress file.');
 const p=value as Record<string,unknown>;
 if(p.version!==1||!Array.isArray(p.completed)||!Array.isArray(p.bookmarks)||!p.completed.every(x=>typeof x==='string')||!p.bookmarks.every(x=>typeof x==='string')||(p.lastLesson!==undefined&&typeof p.lastLesson!=='string')) throw new Error('This progress file has an unsupported version or invalid format.');
 return {version:1,completed:[...new Set(p.completed)],bookmarks:[...new Set(p.bookmarks)],...(p.lastLesson?{lastLesson:p.lastLesson as string}:{}),...lastIn(p.lastIn)};
}
export function importProgress(text:string,current:Progress,knownIds:string[]):Progress {
 const incoming=parseProgress(text);const known=new Set(knownIds);
 return {version:1,completed:[...new Set([...current.completed,...incoming.completed])].filter(id=>known.has(id)),bookmarks:[...new Set([...current.bookmarks,...incoming.bookmarks])].filter(id=>known.has(id)),lastLesson:incoming.lastLesson&&known.has(incoming.lastLesson)?incoming.lastLesson:current.lastLesson,...lastIn({...current.lastIn,...lastIn(incoming.lastIn,id=>known.has(id)).lastIn})};
}
export function readProgress(fallback:Progress=emptyProgress()):Progress {try{return parseProgress(localStorage.getItem(PROGRESS_KEY)||JSON.stringify(emptyProgress()));}catch{return fallback;}}
export function saveProgress(value:Progress):boolean {try{localStorage.setItem(PROGRESS_KEY,JSON.stringify(value));window.dispatchEvent(new CustomEvent('learning-progress',{detail:value}));return true;}catch{return false;}}

/** Where "Continue" goes: the lesson you left unfinished, or the first unfinished one after it. */
export function nextLesson<T extends {id:string}>(progress:Progress,lessons:readonly T[],course?:string):T|undefined {
 const opened=(course&&progress.lastIn?.[course])||progress.lastLesson;
 const last=lessons.findIndex(lesson=>lesson.id===opened);
 if(last<0) return undefined;
 return [...lessons.slice(last),...lessons.slice(0,last)].find(lesson=>!progress.completed.includes(lesson.id));
}
