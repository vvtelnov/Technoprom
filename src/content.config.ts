import { defineCollection, reference } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';

const spec = z.object({ label: z.string(), value: z.string(), tbd: z.boolean().default(false) });

const products = defineCollection({
  loader: file('src/content/products.yaml'),
  schema: z.object({
    order: z.number(),
    code: z.string(),
    name: z.string(),
    fullName: z.string(),
    direction: z.enum(['ust', 'zra']),
    group: z.string().optional(),
    purpose: z.string(),
    keySpecs: z.array(spec),
    specs: z.array(spec),
    supply: z.array(z.string()),
    variants: z.array(z.string()),
    documents: z.array(reference('documents')).default([]),
    questionnaire: z.string().optional(),
    datasheet: z.string().optional(),
    drawing: z.string().optional(),
    /** ключ фото из src/data/photos.ts */
    photo: z.string().optional(),
    published: z.boolean(),
  }),
});

const directions = defineCollection({
  loader: file('src/content/directions.yaml'),
  schema: z.object({
    url: z.string(),
    title: z.string(),
    seoTitle: z.string(),
    description: z.string(),
    h1: z.string(),
    lead: z.string(),
    facts: z.array(z.string()),
    services: z.array(z.string()).optional(),
    steps: z.array(z.string()).optional(),
    photoCaption: z.string().optional(),
    /** ключ фото из src/data/photos.ts */
    photo: z.string().optional(),
  }),
});

const documents = defineCollection({
  loader: file('src/content/documents.yaml'),
  schema: z.object({
    order: z.number(),
    kind: z.string(),
    title: z.string(),
    number: z.string().optional(),
    issuer: z.string().optional(),
    regulation: z.string().optional(),
    validFrom: z.string().optional(),
    validTo: z.string().optional(),
    scope: z.string().optional(),
    file: z.string().optional(),
    published: z.boolean(),
  }),
});

const projects = defineCollection({
  loader: file('src/content/projects.yaml'),
  schema: z.object({
    order: z.number(),
    title: z.string(),
    place: z.string(),
    region: z.string(),
    coords: z.tuple([z.number(), z.number()]),
    task: z.string(),
    supply: z.string(),
    term: z.string(),
    year: z.string(),
    product: reference('products'),
    published: z.boolean(),
  }),
});

const news = defineCollection({
  loader: file('src/content/news.yaml'),
  schema: z.object({
    order: z.number(),
    date: z.string().optional(),
    title: z.string(),
    text: z.string(),
    photos: z.array(z.string()).default([]),
    tag: z.string().optional(),
    published: z.boolean(),
  }),
});

export const collections = { products, directions, documents, projects, news };
