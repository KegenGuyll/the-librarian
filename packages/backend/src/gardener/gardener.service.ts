import { Injectable, Logger } from '@nestjs/common';
import { AiService } from 'src/ai/ai.service';
import { MemoryService } from 'src/memory/memory.service';
import type { ManifestEntry } from '@the-librarian/shared';

interface TriageResult {
  [filename: string]: string[];
}

export interface GardenerResult {
  filesUpdated: string[];
  filesCreated: string[];
  entriesProcessed: number;
}

@Injectable()
export class GardenerService {
  private readonly logger = new Logger(GardenerService.name);

  constructor(
    private readonly aiService: AiService,
    private readonly memoryService: MemoryService,
  ) {}

  /**
   * Main orchestration method - processes inbox and updates memory files
   */
  async run(): Promise<GardenerResult> {
    this.logger.log('Starting gardener run...');

    // Step 1: Read inbox
    const inboxContent = await this.memoryService.readInbox();
    if (!inboxContent.trim()) {
      this.logger.log('Inbox is empty, nothing to process');
      return {
        filesUpdated: [],
        filesCreated: [],
        entriesProcessed: 0,
      };
    }

    // Step 2: Get current manifest
    const manifest = await this.memoryService.getManifest();
    this.logger.log(`Loaded manifest with ${manifest.length} files`);

    // Step 3: Triage inbox into file-to-facts mapping
    this.logger.log('Triaging inbox entries...');
    const triageResult = await this.triageInbox(inboxContent, manifest);
    const affectedFiles = Object.keys(triageResult);
    this.logger.log(`Triage complete: ${affectedFiles.length} files to update`);

    // Step 4 & 5: Read current content and merge in parallel
    this.logger.log('Merging updates into memory files...');
    const mergeOperations = await Promise.all(
      affectedFiles.map(async (filename) => {
        let currentContent: string | null = null;
        try {
          currentContent = await this.memoryService.getFileContent(filename);
        } catch (error) {
          // File doesn't exist yet - that's OK, we'll create it
          this.logger.log(`Creating new file: ${filename}`);
        }
        const newContent = await this.mergeFile(
          filename,
          currentContent,
          triageResult[filename],
        );
        return { filename, content: newContent, isNew: currentContent === null };
      }),
    );

    // Step 6: Write all updated files
    this.logger.log('Writing updated files...');
    await Promise.all(
      mergeOperations.map(({ filename, content }) =>
        this.memoryService.writeFileContent(filename, content),
      ),
    );

    // Step 7: Generate new descriptions in parallel
    this.logger.log('Generating descriptions...');
    const descriptions = await Promise.all(
      mergeOperations.map(({ filename, content }) =>
        this.describeFile(filename, content),
      ),
    );

    // Step 8: Update manifest
    this.logger.log('Updating manifest...');
    const now = new Date().toISOString();
    const updatedManifest = [...manifest];

    mergeOperations.forEach(({ filename, content, isNew }, index) => {
      const tokenCount = this.estimateTokenCount(content);
      const description = descriptions[index];

      if (isNew) {
        // Add new entry
        updatedManifest.push({
          path: `./${filename}`,
          filename,
          description,
          lastModified: now,
          token_count: tokenCount,
        });
      } else {
        // Update existing entry
        const existingIndex = updatedManifest.findIndex(
          (e) => e.filename === filename,
        );
        if (existingIndex !== -1) {
          updatedManifest[existingIndex] = {
            ...updatedManifest[existingIndex],
            description,
            lastModified: now,
            token_count: tokenCount,
          };
        }
      }
    });

    await this.memoryService.writeManifest(updatedManifest);

    // Step 9: Clear inbox
    this.logger.log('Clearing inbox...');
    await this.memoryService.clearInbox();

    // Step 10: Return summary
    const filesUpdated = mergeOperations
      .filter((op) => !op.isNew)
      .map((op) => op.filename);
    const filesCreated = mergeOperations
      .filter((op) => op.isNew)
      .map((op) => op.filename);

    const result: GardenerResult = {
      filesUpdated,
      filesCreated,
      entriesProcessed: affectedFiles.length,
    };

    this.logger.log(
      `Gardener run complete: ${filesUpdated.length} updated, ${filesCreated.length} created`,
    );
    return result;
  }

  /**
   * Triage sub-agent: maps inbox entries to target files
   */
  private async triageInbox(
    inboxContent: string,
    manifest: ManifestEntry[],
  ): Promise<TriageResult> {
    const manifestSummary = manifest
      .map((entry) => `- ${entry.filename}: ${entry.description}`)
      .join('\n');

    const systemPrompt = `You are a librarian's assistant helping to organize new facts into the right memory files.

You will receive:
1. A raw inbox of new facts (in markdown format)
2. A manifest of existing memory files with descriptions

Your task:
- Map each inbox entry to the most appropriate existing filename
- If an entry doesn't fit any existing file, propose a new descriptive filename (must end in .md)
- Group related entries together
- Deduplicate identical or near-identical entries
- Preserve the full text of each unique fact/entry

Output format (JSON only, no markdown fences):
{
  "filename1.md": ["fact 1 text...", "fact 2 text..."],
  "filename2.md": ["fact 3 text..."],
  "new_file.md": ["fact 4 text..."]
}`;

    const userPrompt = `**Existing Memory Files:**
${manifestSummary}

**Inbox Content:**
${inboxContent}

Map each inbox entry to the appropriate file. Output the JSON mapping now:`;

    const result = await this.aiService.runGenerateText({
      model: this.aiService.getModelFromEnv('GARDENER_MODEL', 'openai/gpt-4o'),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
    });

    const text = result.text.trim();
    return this.parseJsonObject(text);
  }

  /**
   * Merge sub-agent: merges new facts into a file's content
   */
  private async mergeFile(
    filename: string,
    currentContent: string | null,
    newFacts: string[],
  ): Promise<string> {
    const systemPrompt = `You are a memory file editor. Your task is to merge new facts into an existing memory file (or create a new one).

Guidelines:
- Preserve the existing structure and formatting style
- Integrate new facts in the appropriate sections
- Resolve contradictions by keeping the most recent information
- Deduplicate identical or very similar entries
- Maintain chronological order when relevant
- Use clear markdown formatting with headings, lists, and labeled fields
- If this is a new file (currentContent is null), create a well-organized structure

Output: The complete updated file content in markdown. Do NOT wrap it in markdown code fences - just return the raw markdown.`;

    const currentContentText =
      currentContent === null
        ? 'This is a new file - create appropriate structure.'
        : currentContent;

    const factsText = newFacts.map((fact, i) => `${i + 1}. ${fact}`).join('\n\n');

    const userPrompt = `**Current Content:**
${currentContentText}

**New Facts to Merge:**
${factsText}

Produce the complete updated file content now:`;

    const result = await this.aiService.runGenerateText({
      model: this.aiService.getModelFromEnv('GARDENER_MODEL', 'openai/gpt-4o'),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
    });

    let text = result.text.trim();

    // Strip markdown code fences if the model added them despite instructions
    if (text.startsWith('```markdown\n')) {
      text = text.replace(/^```markdown\n/, '').replace(/\n```$/, '');
    } else if (text.startsWith('```\n')) {
      text = text.replace(/^```\n/, '').replace(/\n```$/, '');
    }

    return text;
  }

  /**
   * Describe sub-agent: generates a concise file description
   */
  private async describeFile(
    filename: string,
    content: string,
  ): Promise<string> {
    const systemPrompt = `You are a librarian creating manifest descriptions. Write a concise 1-2 sentence description of what this memory file contains. Focus on the key themes and categories of information. Do not use markdown formatting in the description.`;

    const userPrompt = `**File: ${filename}**

**Content:**
${content.substring(0, 2000)}${content.length > 2000 ? '...' : ''}

Description:`;

    const result = await this.aiService.runGenerateText({
      model: this.aiService.getModelFromEnv('GARDENER_MODEL', 'openai/gpt-4o'),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
    });

    return result.text.trim();
  }

  /**
   * Parse JSON from LLM output (handles both raw JSON and markdown-wrapped)
   */
  private parseJsonObject(text: string): TriageResult {
    let jsonText = text.trim();

    // Strip markdown code fences if present
    if (jsonText.startsWith('```json\n')) {
      jsonText = jsonText.replace(/^```json\n/, '').replace(/\n```$/, '');
    } else if (jsonText.startsWith('```\n')) {
      jsonText = jsonText.replace(/^```\n/, '').replace(/\n```$/, '');
    }

    try {
      const parsed = JSON.parse(jsonText);
      if (typeof parsed === 'object' && parsed !== null) {
        return parsed as TriageResult;
      }
      throw new Error('Parsed JSON is not an object');
    } catch (error) {
      this.logger.error('Failed to parse triage result', error);
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Invalid JSON from triage: ${message}`);
    }
  }

  /**
   * Simple token count estimation (rough approximation)
   */
  private estimateTokenCount(text: string): number {
    // Rough estimate: ~1.3 tokens per word
    const words = text.split(/\s+/).length;
    return Math.ceil(words * 1.3);
  }
}
