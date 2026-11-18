import { useDocumentLanguage, useT } from '../i18n/useT';

/** Friendly static page when the browser cannot run the 3D forest. */
export function NoWebGL() {
  const t = useT();
  useDocumentLanguage();
  return (
    <div className="static-page" data-testid="no-webgl">
      <h1>{t('app.title')}</h1>
      <p>{t('boot.noWebgl')}</p>
    </div>
  );
}
