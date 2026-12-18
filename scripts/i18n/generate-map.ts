import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { analyzeProject, type ProjectAnalysis } from './analyze';
import { DOCS_DIR, atomicWriteFileSync } from './lib';

function formatList(items: string[], emptyText = '_None_'): string {
  if (items.length === 0) return emptyText;
  return items.map((item) => `\`${item}\``).join(', ');
}

export function buildI18nMapMarkdown(analysis: ProjectAnalysis): string {
  const lines: string[] = [
    '# Internationalization (i18n) Language Support Map',
    '',
    `- **Latest Analyzed Commit**: \`${analysis.git.commitSha}\` (${analysis.git.shortSha})`,
    `- **Last Analysis Timestamp**: \`${analysis.analyzedAt}\``,
    `- **Active Source Messages**: ${analysis.totalActiveMessages}`,
    '',
    '## Language Support Overview',
    '',
    '| Locale Code | Language | Catalog | Direction | Status | Coverage | Translated / Active | Missing | Outdated | Unused / Obsolete |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ];

  for (const loc of analysis.locales) {
    lines.push(
      `| \`${loc.config.code}\` | ${loc.config.label} | \`${loc.config.catalogLocale}\` | ${loc.config.dir.toUpperCase()} | **${loc.status}** | ${loc.coveragePct}% | ${loc.translatedCount} / ${loc.activeCount} | ${loc.missingKeys.length} | ${loc.outdatedKeys.length} | ${loc.unusedKeys.length} |`,
    );
  }

  lines.push('', '## Translation Coverage by Feature', '');

  if (analysis.features.length === 0) {
    lines.push('_No semantic feature namespaces found yet._', '');
  } else {
    const header = ['| Feature | Total Keys |', ...analysis.locales.map((l) => ` \`${l.config.code}\` |`)].join('');
    const sep = ['| --- | --- |', ...analysis.locales.map(() => ' --- |')].join('');
    lines.push(header, sep);

    for (const feature of analysis.features) {
      const firstLocFeature = analysis.locales[0]?.byFeature.find((f) => f.feature === feature);
      const total = firstLocFeature?.total ?? 0;
      const cells = analysis.locales.map((l) => {
        const f = l.byFeature.find((item) => item.feature === feature);
        return ` ${f ? `${f.coveragePct}% (${f.translated}/${f.total})` : '0%'} |`;
      });
      lines.push(`| \`${feature}\` | ${total} |${cells.join('')}`);
    }
    lines.push('');
  }

  lines.push('## Locale Diagnostics', '');
  for (const loc of analysis.locales) {
    lines.push(`### \`${loc.config.code}\` — ${loc.config.label} (${loc.status})`);
    lines.push(`- **Missing keys (${loc.missingKeys.length})**: ${formatList(loc.missingKeys)}`);
    lines.push(`- **Outdated translations (${loc.outdatedKeys.length})**: ${formatList(loc.outdatedKeys)}`);
    lines.push(`- **Unused / obsolete keys (${loc.unusedKeys.length})**: ${formatList(loc.unusedKeys)}`);
    lines.push('');
  }

  return `${lines.join('\n')}\n`;
}

export function buildI18nChangeMapMarkdown(analysis: ProjectAnalysis): string {
  const newCatalogLocales = analysis.locales
    .filter((l) =>
      analysis.git.changedFiles.some((f) =>
        f.startsWith(`src/locales/${l.config.catalogLocale}/`),
      ),
    )
    .map((l) => l.config.code);

  const lines: string[] = [
    '# Internationalization (i18n) Change Map',
    '',
    `- **Latest Commit**: \`${analysis.git.commitSha}\` (${analysis.git.shortSha}) — ${analysis.git.commitSubject}`,
    `- **Generated At**: \`${analysis.analyzedAt}\``,
    '',
    '## Affected Source Files & Features',
    '',
    `- **Changed UI/Source Files (${analysis.affectedFiles.length})**: ${formatList(analysis.affectedFiles)}`,
    `- **Affected Feature Namespaces (${analysis.affectedFeatures.length})**: ${formatList(analysis.affectedFeatures)}`,
    '',
    '## Message Changes',
    '',
    `- **Messages in Affected Files (${analysis.addedOrModifiedIds.length})**: ${formatList(analysis.addedOrModifiedIds)}`,
    `- **Removed / Obsolete Messages (${analysis.removedOrObsoleteIds.length})**: ${formatList(analysis.removedOrObsoleteIds)}`,
    '',
    '## Impacted Languages',
    '',
    `- **Languages Requiring Translation Updates (${analysis.affectedLocales.length})**: ${formatList(analysis.affectedLocales)}`,
    `- **Catalogs Touched in Latest Changes (${newCatalogLocales.length})**: ${formatList(newCatalogLocales)}`,
    '',
    '## Missing & Outdated Translations Summary',
    '',
    '| Locale Code | Status | Missing Count | Outdated Count |',
    '| --- | --- | --- | --- |',
  ];

  for (const loc of analysis.locales) {
    lines.push(
      `| \`${loc.config.code}\` | ${loc.status} | ${loc.missingKeys.length} | ${loc.outdatedKeys.length} |`,
    );
  }

  return `${lines.join('\n')}\n`;
}

export function generateMaps(): { mapPath: string; changeMapPath: string } {
  const analysis = analyzeProject();
  const mapPath = path.join(DOCS_DIR, 'I18N-MAP.md');
  const changeMapPath = path.join(DOCS_DIR, 'I18N-CHANGE-MAP.md');

  atomicWriteFileSync(mapPath, buildI18nMapMarkdown(analysis));
  atomicWriteFileSync(changeMapPath, buildI18nChangeMapMarkdown(analysis));

  return { mapPath, changeMapPath };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { mapPath, changeMapPath } = generateMaps();
  console.log(`Generated ${path.relative(process.cwd(), mapPath)}`);
  console.log(`Generated ${path.relative(process.cwd(), changeMapPath)}`);
}
