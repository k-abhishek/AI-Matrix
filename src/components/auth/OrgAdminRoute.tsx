import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthContext } from '../../context/AuthContext';
import { isOrgAdmin } from '../../utils/agentHelpers';
import LoadingSpinner from '../ui/LoadingSpinner';

interface OrgAdminRouteProps {
  children: React.ReactNode;
}

/**
 * Route guard that restricts access strictly to organization admins (org:admin).
 */
export const OrgAdminRoute: React.FC<OrgAdminRouteProps> = ({ children }) => {
  const { isLoaded, isOrganization, orgRole } = useAuthContext();

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <LoadingSpinner />
      </div>
    );
  }

  if (!isOrgAdmin({ isOrganization, orgRole })) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

export default OrgAdminRoute;
