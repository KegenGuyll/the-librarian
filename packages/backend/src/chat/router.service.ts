import { Injectable, Logger } from '@nestjs/common';
import type { ManifestEntry } from '@the-librarian/shared';
import { AiService } from '../ai/ai.service';
import { MemoryService } from '../memory/memory.service';

@Injectable()
export class RouterService {
  private readonly logger = new Logger(RouterService.name);

  constructor(
    private readonly aiService: AiService,
    private readonly memoryService: MemoryService,
  ) {}

  async selectFiles(
    query: string,
    loadedFiles: string[],
    manifest: ManifestEntry[],
  ): Promise<string[]> {
    if (manifest.length === 0) {
      return [];
    }

    const available = manifest
      .map((entry) => `- ${entry.filename}: ${entry.description}`)
      .join('\n');

    const model = this.aiService.getModelFromEnv(
      'ROUTER_MODEL',
      'openai/gpt-4o-mini',
    );

    let response: { text: string };
    try {
      response = await this.aiService.runGenerateText({
        model,
        messages: [
          {
            role: 'system',
            content:
              'You are a Context Manager. From the available files, return a JSON array of filenames to load for the user request. Only return filenames from the list, and never include files already loaded.',
          },
          {
            role: 'user',
            content: `Available Files:\n${available}\n\nCurrently Loaded: ${JSON.stringify(
              loadedFiles,
            )}\n\nUser Input: ${query}\n\nReturn JSON array of filenames only.`,
          },
        ],
      });
    } catch (error) {
      this.logger.error('Router model error', error);
      return [];
    }

    const manifestSet = new Set(manifest.map((entry) => entry.filename));
    const loadedSet = new Set(loadedFiles);

    const selectedFromModel = this.parseJsonArray(response.text)
      .filter((filename) => manifestSet.has(filename))
      .filter((filename) => !loadedSet.has(filename));

    const selected = new Set(selectedFromModel);
    const fallback = await this.grepFallback(
      query,
      manifest,
      selected,
      loadedSet,
    );

    for (const filename of fallback) {
      selected.add(filename);
    }

    return Array.from(selected);
  }

  private async grepFallback(
    query: string,
    manifest: ManifestEntry[],
    selected: Set<string>,
    loadedSet: Set<string>,
  ) {
    const terms = this.extractTerms(query);
    if (terms.length === 0) {
      return [];
    }

    const matches: string[] = [];
    for (const entry of manifest) {
      if (selected.has(entry.filename) || loadedSet.has(entry.filename)) {
        continue;
      }

      try {
        const content = await this.memoryService.getFileContent(entry.filename);
        const haystack = content.toLowerCase();
        if (terms.some((term) => haystack.includes(term.toLowerCase()))) {
          matches.push(entry.filename);
        }
      } catch (error) {
        this.logger.warn(`Failed to scan ${entry.filename}`, error);
      }
    }

    return matches;
  }

  private extractTerms(query: string) {
    const terms = new Set<string>();

    for (const match of query.matchAll(/"([^"]{2,})"/g)) {
      terms.add(match[1]);
    }

    for (const match of query.matchAll(/\b[A-Z][a-zA-Z0-9_-]{2,}\b/g)) {
      terms.add(match[0]);
    }

    return Array.from(terms);
  }

  private parseJsonArray(text: string): string[] {
    const start = text.indexOf('[');
    const end = text.lastIndexOf(']');
    if (start === -1 || end === -1 || end <= start) {
      return [];
    }

    try {
      const parsed = JSON.parse(text.slice(start, end + 1));
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed.filter((item) => typeof item === 'string');
    } catch {
      return [];
    }
  }
}
