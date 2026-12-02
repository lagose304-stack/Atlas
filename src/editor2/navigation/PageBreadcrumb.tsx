import React from 'react';
import { Link } from 'react-router-dom';
import { EDITOR2_HOME_PATH, sectionPath, workspacePath } from '../services/pageIndex';

interface PageBreadcrumbProps {
  section?: string;
  parentTitle?: string;
  parentPageKey?: string;
  pageTitle?: string;
  onNavigate?: React.MouseEventHandler<HTMLAnchorElement>;
}

export const PageBreadcrumb: React.FC<PageBreadcrumbProps> = ({
  section,
  parentTitle,
  parentPageKey,
  pageTitle,
  onNavigate,
}) => (
  <nav className="e2-breadcrumb" aria-label="Ruta de navegación">
    <Link to={EDITOR2_HOME_PATH} onClick={onNavigate}>Páginas</Link>
    {section && (
      <>
        <span aria-hidden="true">/</span>
        <Link to={sectionPath(section)} onClick={onNavigate}>{section}</Link>
      </>
    )}
    {parentTitle && (
      <>
        <span aria-hidden="true">/</span>
        {parentPageKey
          ? <Link to={workspacePath(parentPageKey)} onClick={onNavigate}>{parentTitle}</Link>
          : <span>{parentTitle}</span>}
      </>
    )}
    {pageTitle && (
      <>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{pageTitle}</span>
      </>
    )}
  </nav>
);

export default PageBreadcrumb;
