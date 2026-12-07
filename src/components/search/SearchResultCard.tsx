import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Building2, FileText, Globe, Plug } from "lucide-react";
import type { SearchResultItem } from "../../types";
import { cn } from "../../utils/cn";

interface SearchResultCardProps {
  result: SearchResultItem;
  index: number;
}

export const SearchResultCard: React.FC<SearchResultCardProps> = ({
  result,
  index,
}) => {
  const { content, metadata } = result;
  const [imgError, setImgError] = useState(false);

  const metadataImage =
    (typeof metadata.favicon === "string" && metadata.favicon.trim()) ||
    (typeof metadata.icon === "string" && metadata.icon.trim()) ||
    (typeof metadata.iconUrl === "string" && metadata.iconUrl.trim()) ||
    (typeof metadata.image === "string" && metadata.image.trim()) ||
    null;

  useEffect(() => {
    setImgError(false);
  }, [metadataImage]);

  const renderSourceIcon = () => {
    if (metadataImage && !imgError) {
      return (
        <img
          src={metadataImage}
          alt=""
          className="h-7 w-7 rounded-sm object-contain shrink-0 mt-1"
          onError={() => setImgError(true)}
        />
      );
    }

    const normalizedSource = metadata.source?.trim().toLowerCase();
    switch (normalizedSource) {
      case "web":
        return <Globe className="h-5 w-5 shrink-0 mt-0.5" />;
      case "company":
        return <Building2 className="h-5 w-5  mt-0.5 shrink-0" />;
      case "connectors":
      case "connector":
        return <Plug className="h-5 w-5 shrink-0 mt-0.5" />;
      default:
        return <FileText className="h-5 w-5 shrink-0 mt-0.5" />;
    }
  };

  const getHostname = (urlStr?: string) => {
    if (!urlStr) return null;
    try {
      return new URL(urlStr).hostname;
    } catch {
      return urlStr;
    }
  };

  const displayTitle =
    metadata.title?.trim() ||
    getHostname(metadata.url) ||
    `Result #${index + 1}`;

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{
        duration: 0.3,
        delay: Math.min(index * 0.05, 0.4),
        ease: "easeOut",
      }}
      whileHover={{ y: -2 }}
      className={cn(
        "group relative flex flex-row gap-3 rounded-2xl border border-border/60 bg-card p-5 text-card-foreground shadow-sm transition-shadow hover:shadow-md hover:border-border",
      )}
    >
      {renderSourceIcon()}
      {/* Header: Title & Crawler info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-semibold text-foreground group-hover:text-primary transition-colors truncate">
              {metadata.url ? (
                <a
                  href={metadata.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 hover:underline"
                >
                  <span className="truncate">{displayTitle}</span>
                </a>
              ) : (
                displayTitle
              )}
            </h3>
            {(metadata.source || metadata.author) && (
              <span className="inline-flex items-center gap-1.5 mt-1 text-muted-foreground max-w-full font-mono text-[11px]">
                {metadata.source && (
                  <span className="truncate">{metadata.source}</span>
                )}
                {metadata.source && metadata.author && (
                  <span aria-hidden="true">•</span>
                )}
                {metadata.author && (
                  <span className="truncate">{metadata.author}</span>
                )}
              </span>
            )}
          </div>
        </div>

        {/* Content Snippet */}
        <div className="text-sm text-muted-foreground leading-relaxed line-clamp-2 break-words mt-1">
          {content}
        </div>
      </div>
    </motion.article>
  );
};

export default SearchResultCard;
