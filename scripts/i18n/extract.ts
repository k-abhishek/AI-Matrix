import { pathToFileURL } from 'node:url';
import { execSync } from 'node:child_process';
import { extractFromSource, ROOT_DIR } from './lib';

export interface ExtractRunResult {
  extractedCount: number;
  conflictsCount: number;
}

export function runExtract(options: { runLinguiCli?: boolean } = {}): ExtractRunResult {
  const result = extractFromSource();

  if (result.conflicts.length > 0) {
    console.error('Duplicate translation IDs with conflicting source messages detected:');
    for (const conflict of result.conflicts) {
      console.error(`  ID "${conflict.id}":`);
      for (const item of conflict.messages) {
        console.error(`    - "${item.message}" (${item.origin})`);
      }
    }
    throw new Error(`Found ${result.conflicts.length} conflicting duplicate translation ID(s).`);
  }

  if (options.runLinguiCli) {
    execSync('npx lingui extract --clean', {
      cwd: ROOT_DIR,
      stdio: 'inherit',
    });
  }

  console.log(`Extracted ${result.messages.size} unique semantic translation message(s) from src/.`);
  return {
    extractedCount: result.messages.size,
    conflictsCount: result.conflicts.length,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    runExtract({ runLinguiCli: process.argv.includes('--lingui-cli') });
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
