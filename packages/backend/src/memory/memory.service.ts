import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { promises as fs, existsSync } from 'node:fs';
import { isAbsolute, resolve, sep } from 'node:path';
import type { ManifestEntry } from '@the-librarian/shared';

@Injectable()
export class MemoryService {
  private readonly baseDir: string;

  constructor(private readonly configService: ConfigService) {
    this.baseDir = this.resolveMemoriesDir();
  }

  async appendInbox(title: string, content: string): Promise<void> {
    const resolved = this.resolveSafePath('inbox.md');
    await fs.appendFile(resolved, `# ${title}\n\n${content}\n`, 'utf-8');
  }

  async getManifest(): Promise<ManifestEntry[]> {
    const manifestPath = resolve(this.baseDir, 'manifest.json');
    const raw = await fs.readFile(manifestPath, 'utf-8');
    const parsed = JSON.parse(raw) as ManifestEntry[];
    return Array.isArray(parsed) ? parsed : [];
  }

  async getFileContent(filename: string): Promise<string> {
    if (!filename.endsWith('.md')) {
      throw new Error('Only .md files are allowed.');
    }
    const resolved = this.resolveSafePath(filename);
    return fs.readFile(resolved, 'utf-8');
  }

  async readInbox(): Promise<string> {
    const resolved = this.resolveSafePath('inbox.md');
    try {
      return await fs.readFile(resolved, 'utf-8');
    } catch (error) {
      return '';
    }
  }

  async clearInbox(): Promise<void> {
    const resolved = this.resolveSafePath('inbox.md');
    await fs.writeFile(resolved, '', 'utf-8');
  }

  async writeFileContent(filename: string, content: string): Promise<void> {
    if (!filename.endsWith('.md')) {
      throw new Error('Only .md files are allowed.');
    }
    const resolved = this.resolveSafePath(filename);
    await fs.writeFile(resolved, content, 'utf-8');
  }

  async writeManifest(entries: ManifestEntry[]): Promise<void> {
    const manifestPath = resolve(this.baseDir, 'manifest.json');
    await fs.writeFile(manifestPath, JSON.stringify(entries, null, 2), 'utf-8');
  }

  private resolveMemoriesDir(): string {
    const configured = this.configService.get<string>('MEMORIES_PATH');
    if (configured) {
      return isAbsolute(configured)
        ? configured
        : resolve(process.cwd(), configured);
    }

    const candidates = [
      resolve(process.cwd(), 'memories'),
      resolve(process.cwd(), '..', 'memories'),
      resolve(process.cwd(), '../..', 'memories'),
    ];

    const found = candidates.find((candidate) => existsSync(candidate));
    return found ?? resolve(process.cwd(), 'memories');
  }

  private resolveSafePath(filename: string): string {
    const resolved = resolve(this.baseDir, filename);
    const prefix = this.baseDir.endsWith(sep)
      ? this.baseDir
      : `${this.baseDir}${sep}`;
    if (!resolved.startsWith(prefix)) {
      throw new Error('Invalid path.');
    }
    return resolved;
  }
}
