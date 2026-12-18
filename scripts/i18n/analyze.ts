import { pathToFileURL } from 'node:url';
import {
  SOURCE_LOCALE,
  SUPPORTED_LOCALES,
  extractFromSource,
  getFeatureFromId,
  getGitInfo,
  readCatalogFile,
  type LocaleConfig,
} from './lib';

export type SupportStatusLabel =
  | 'Complete'
  | 'Incomplete'
  | 'Pending review'
  | 'Outdated'
  | 'Disabled';

export interface FeatureCoverage {
  feature: string;
  total: number;
  translated: number;
  coveragePct: number;
}

export interface LocaleAnalysis {
  config: LocaleConfig;
  catalogExists: boolean;
  validJson: boolean;
  status: SupportStatusLabel;
  activeCount: number;
  translatedCount: number;
  missingKeys: string[];
  outdatedKeys: string[];
  pendingReviewKeys: string[];
  unusedKeys: string[];
  coveragePct: number;
  byFeature: FeatureCoverage[];
}

export interface ProjectAnalysis {
  analyzedAt: string;
  git: ReturnType<typeof getGitInfo>;
  totalActiveMessages: number;
  features: string[];
  locales: LocaleAnalysis[];
  affectedFiles: string[];
  affectedFeatures: string[];
  affectedLocales: string[];
  addedOrModifiedIds: string[];
  removedOrObsoleteIds: string[];
}

function classifyStatus(
  config: LocaleConfig,
  activeCount: number,
  translatedCount: number,
  outdatedCount: number,
  pendingReviewCount: number,
  catalogExists: boolean,
  validJson: boolean,
): SupportStatusLabel {
  if (!config.enabled) return 'Disabled';
  if (!catalogExists || !validJson) return 'Incomplete';
  if (outdatedCount > 0) return 'Outdated';
  if (pendingReviewCount > 0) return 'Pending review';
  if (activeCount > 0 && translatedCount === activeCount) return 'Complete';
  return 'Incomplete';
}

export function analyzeProject(): ProjectAnalysis {
  const extraction = extractFromSource();
  const git = getGitInfo();
  const activeIds = Array.from(extraction.messages.keys()).sort();
  const featuresSet = new Set<string>(activeIds.map(getFeatureFromId));
  const features = Array.from(featuresSet).sort();

  const locales: LocaleAnalysis[] = SUPPORTED_LOCALES.map((config) => {
    const readRes = readCatalogFile(config.catalogLocale);
    const catalog = readRes.catalog;

    const missingKeys: string[] = [];
    const outdatedKeys: string[] = [];
    const pendingReviewKeys: string[] = [];
    const unusedKeys: string[] = [];

    const featureStats = new Map<string, { total: number; translated: number }>();
    for (const f of features) {
      featureStats.set(f, { total: 0, translated: 0 });
    }

    let translatedCount = 0;

    for (const id of activeIds) {
      const feature = getFeatureFromId(id);
      const stat = featureStats.get(feature)!;
      stat.total += 1;

      const entry = catalog[id];
      const hasTranslation = Boolean(entry?.translation && entry.translation.trim().length > 0);
      const entryStatus = entry?.extra?.status;

      if (!entry || !hasTranslation) {
        missingKeys.push(id);
      } else if (entryStatus === 'outdated') {
        outdatedKeys.push(id);
      } else if (entryStatus === 'pending_review') {
        pendingReviewKeys.push(id);
      } else {
        translatedCount += 1;
        stat.translated += 1;
      }
    }

    for (const [id, entry] of Object.entries(catalog)) {
      if (!extraction.messages.has(id) || entry.obsolete) {
        unusedKeys.push(id);
      }
    }

    const activeCount = activeIds.length;
    const coveragePct =
      activeCount === 0 ? 100 : Math.round((translatedCount / activeCount) * 1000) / 10;

    const byFeature: FeatureCoverage[] = features.map((feature) => {
      const s = featureStats.get(feature)!;
      const pct = s.total === 0 ? 100 : Math.round((s.translated / s.total) * 1000) / 10;
      return {
        feature,
        total: s.total,
        translated: s.translated,
        coveragePct: pct,
      };
    });

    const status = classifyStatus(
      config,
      activeCount,
      translatedCount,
      outdatedKeys.length,
      pendingReviewKeys.length,
      readRes.exists,
      readRes.validJson,
    );

    return {
      config,
      catalogExists: readRes.exists,
      validJson: readRes.validJson,
      status,
      activeCount,
      translatedCount,
      missingKeys: missingKeys.sort(),
      outdatedKeys: outdatedKeys.sort(),
      pendingReviewKeys: pendingReviewKeys.sort(),
      unusedKeys: unusedKeys.sort(),
      coveragePct,
      byFeature,
    };
  });

  // Determine affected features/locales from Git changes
  const affectedFiles = git.changedFiles.filter((f) => f.startsWith('src/'));
  const affectedFeaturesSet = new Set<string>();
  const addedOrModifiedIds = new Set<string>();

  for (const [id, extracted] of extraction.messages.entries()) {
    if (extracted.origins.some((o) => affectedFiles.includes(o))) {
      affectedFeaturesSet.add(getFeatureFromId(id));
      addedOrModifiedIds.add(id);
    }
  }

  const sourceLocaleAnalysis = locales.find((l) => l.config.catalogLocale === SOURCE_LOCALE);
  const removedOrObsoleteIds = sourceLocaleAnalysis?.unusedKeys ?? [];

  const affectedLocales = locales
    .filter(
      (l) =>
        l.config.enabled &&
        l.config.catalogLocale !== SOURCE_LOCALE &&
        (l.missingKeys.length > 0 || l.outdatedKeys.length > 0),
    )
    .map((l) => l.config.code);

  return {
    analyzedAt: new Date().toISOString(),
    git,
    totalActiveMessages: activeIds.length,
    features,
    locales,
    affectedFiles,
    affectedFeatures: Array.from(affectedFeaturesSet).sort(),
    affectedLocales,
    addedOrModifiedIds: Array.from(addedOrModifiedIds).sort(),
    removedOrObsoleteIds,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const analysis = analyzeProject();
  console.log(`i18n Analysis (${analysis.git.shortSha}) — ${analysis.totalActiveMessages} active messages`);
  for (const loc of analysis.locales) {
    console.log(
      `  ${loc.config.code.padEnd(7)} [${loc.status.padEnd(14)}] ${loc.coveragePct}% (${loc.translatedCount}/${loc.activeCount}) missing=${loc.missingKeys.length} outdated=${loc.outdatedKeys.length} unused=${loc.unusedKeys.length}`,
    );
  }
}
