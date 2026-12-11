import React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { KnowledgeBaseDetailPanel } from "../components/knowledge-base/KnowledgeBaseDetailPanel";
import ErrorMessage from "../components/ui/ErrorMessage";

export const KnowledgeBaseDetailPage: React.FC = () => {
  const { kbId } = useParams<{ kbId: string }>();
  const navigate = useNavigate();

  return (
    <div className="flex-1 p-6 md:p-8 space-y-6 max-w-6xl mx-auto w-full">
      <Link
        to="/knowledge-base"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Knowledge Base
      </Link>

      {kbId ? (
        <KnowledgeBaseDetailPanel
          kbId={kbId}
          onClose={() => navigate("/knowledge-base")}
        />
      ) : (
        <ErrorMessage message="Knowledge base ID is missing." />
      )}
    </div>
  );
};

export default KnowledgeBaseDetailPage;
