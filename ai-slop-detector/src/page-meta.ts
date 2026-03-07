/**
 * Content metadata extracted from HTML (author, date, description, word count, schema).
 * contentType and domain come from URL elsewhere; this returns a partial result for merging.
 * Uses linkedom for parsing.
 */

import { parseHTML } from 'linkedom';
import type { PageMetaResult, SchemaType } from './types';

const GENERIC_AUTHORS = new Set(['admin', 'staff']);
const SCHEMA_TYPES: SchemaType[] = ['Article', 'NewsArticle', 'BlogPosting'];

function isGenericAuthor(value: string): boolean {
  return GENERIC_AUTHORS.has(value.trim().toLowerCase());
}

function countWords(text: string): number {
  if (!text || typeof text !== 'string') return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function getAuthorPresent(document: Document): boolean {
  const ogAuthor = document.querySelector('meta[property="og:author"]')?.getAttribute('content');
  if (ogAuthor && !isGenericAuthor(ogAuthor)) return true;
  const metaAuthor = document.querySelector('meta[name="author"]')?.getAttribute('content');
  if (metaAuthor && !isGenericAuthor(metaAuthor)) return true;
  return false;
}

function getDatePresent(document: Document): boolean {
  const articlePublished = document.querySelector('meta[property="article:published_time"]')?.getAttribute('content');
  if (articlePublished?.trim()) return true;
  const timeEl = document.querySelector('time[datetime]');
  if (timeEl?.getAttribute('datetime')?.trim()) return true;
  const metaDate = document.querySelector('meta[name="date"]')?.getAttribute('content');
  if (metaDate?.trim()) return true;
  return false;
}

function getMetaDescription(document: Document): string | undefined {
  const desc = document.querySelector('meta[name="description"]')?.getAttribute('content');
  if (desc?.trim()) return desc.trim();
  const ogDesc = document.querySelector('meta[property="og:description"]')?.getAttribute('content');
  if (ogDesc?.trim()) return ogDesc.trim();
  return undefined;
}

function findSchemaTypeInValue(obj: unknown): SchemaType | undefined {
  if (!obj || typeof obj !== 'object') return undefined;
  const o = obj as Record<string, unknown>;
  const atType = o['@type'];
  if (typeof atType === 'string' && (SCHEMA_TYPES as readonly string[]).includes(atType)) {
    return atType as SchemaType;
  }
  const graph = o['@graph'];
  if (Array.isArray(graph)) {
    for (const item of graph) {
      const t = findSchemaTypeInValue(item);
      if (t) return t;
    }
  }
  return undefined;
}

function getSchemaType(document: Document): SchemaType | undefined {
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  for (const script of Array.from(scripts)) {
    const text = script.textContent?.trim();
    if (!text) continue;
    try {
      const data = JSON.parse(text) as unknown;
      const t = findSchemaTypeInValue(data);
      if (t) return t;
    } catch {
      // ignore invalid JSON
    }
  }
  return undefined;
}

export function extractPageMeta(html: string, extractedText: string = ''): PageMetaResult {
  if (typeof html !== 'string' || html.length === 0) {
    return {
      authorPresent: false,
      datePresent: false,
      wordCount: countWords(extractedText),
    };
  }
  try {
    const { document } = parseHTML(html);
    const metaDescription = getMetaDescription(document);
    const schemaType = getSchemaType(document);
    return {
      authorPresent: getAuthorPresent(document),
      datePresent: getDatePresent(document),
      wordCount: countWords(extractedText),
      ...(metaDescription !== undefined && { metaDescription }),
      ...(schemaType !== undefined && { schemaType }),
    };
  } catch {
    return {
      authorPresent: false,
      datePresent: false,
      wordCount: countWords(extractedText),
    };
  }
}
