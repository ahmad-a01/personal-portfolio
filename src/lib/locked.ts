/**
 * Password-protected case study sections.
 *
 * The text and images live in a separate private repository, checked out into
 * /private when the site is deployed. They are encrypted here, at build time,
 * and only the encrypted version is published. The visitor's browser derives
 * the same key from the password to decrypt it (see LockedSection.astro).
 *
 * This repository and its build logs are public, so error messages must not
 * repeat anything from the private files.
 */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import sharp from 'sharp';

const ITERATIONS = 600_000;
const MIN_PASSPHRASE = 20;

export interface LockedPayload {
  iterations: number;
  salt: string;
  iv: string;
  data: string;
}

const folder = (slug: string) => join(process.cwd(), 'private', slug);
const passphrase = () => (process.env.CASE_STUDY_PASSPHRASE ?? '').trim();

/** True when both the private content and the passphrase are available. */
export function isLockedReady(slug: string): boolean {
  const hasContent = existsSync(join(folder(slug), 'locked.md'));
  const hasPassphrase = passphrase() !== '';
  if (hasContent !== hasPassphrase) {
    throw new Error(
      hasContent
        ? 'Locked case study: the CASE_STUDY_PASSPHRASE secret is missing.'
        : `Locked case study: "${slug}/locked.md" was not found in the private repository. Check the PRIVATE_CONTENT_TOKEN secret and the file name.`,
    );
  }
  return hasContent;
}

async function renderLocked(slug: string): Promise<string> {
  const markdown = await readFile(join(folder(slug), 'locked.md'), 'utf8');
  // Images are placed inside the page itself, because a normal image file
  // would be published without protection.
  const embed = () => async (tree: any) => {
    const nodes: any[] = [];
    const walk = (node: any) => {
      if (node.type === 'element' && node.tagName === 'img') nodes.push(node);
      node.children?.forEach(walk);
    };
    walk(tree);
    for (const [i, node] of nodes.entries()) {
      const src = decodeURI(String(node.properties.src ?? ''));
      if (/^(https?:|data:)/.test(src)) continue;
      try {
        const { data, info } = await sharp(join(folder(slug), src))
          .rotate()
          .resize({ width: 1800, withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer({ resolveWithObject: true });
        node.properties.src = `data:image/webp;base64,${data.toString('base64')}`;
        node.properties.width = info.width;
        node.properties.height = info.height;
      } catch {
        throw new Error(`Locked case study: image ${i + 1} in locked.md could not be read. Check its file name.`);
      }
    }
  };
  const processor = await createMarkdownProcessor({ syntaxHighlight: false, rehypePlugins: [embed] });
  return (await processor.render(markdown)).code;
}

export async function encryptLocked(slug: string): Promise<LockedPayload> {
  const secret = passphrase();
  if (secret.length < MIN_PASSPHRASE) {
    throw new Error(
      `Locked case study: CASE_STUDY_PASSPHRASE must be at least ${MIN_PASSPHRASE} characters. Use five or more random words.`,
    );
  }
  const html = await renderLocked(slug);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(html));
  const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');
  return { iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) };
}
