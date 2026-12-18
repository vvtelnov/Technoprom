// Общие выборки из коллекций
import { getCollection, type CollectionEntry } from 'astro:content';

export type Product = CollectionEntry<'products'>;
export type Doc = CollectionEntry<'documents'>;

const byOrder = <T extends { data: { order: number } }>(a: T, b: T) => a.data.order - b.data.order;

export const getProducts = async () =>
  (await getCollection('products', (p) => p.data.published)).sort(byOrder);
export const getDocuments = async () =>
  (await getCollection('documents', (d) => d.data.published)).sort(byOrder);
/** Все проекты и новости: неопубликованные показываются с пометкой «пример», без своих страниц */
export const getProjects = async () => (await getCollection('projects')).sort(byOrder);
export const getNews = async () => (await getCollection('news')).sort(byOrder);

export const productUrl = (p: Product) =>
  `/${p.data.direction === 'zra' ? 'zra' : 'oborudovanie'}/${p.id}/`;
export const documentUrl = (d: Doc) => `/dokumenty/${d.id}/`;

/** «Декларация о соответствии N …» — вид и номер для H1 и title */
export const documentHeading = (d: Doc) =>
  d.data.number ? `${d.data.kind} № ${d.data.number}` : d.data.title;
