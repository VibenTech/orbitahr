'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const documentHtml = '<!doctype html><html data-theme="orbitahr"><head><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>';

/** A real viewport keeps public media queries and root color-mode rules accurate. */
export function CmsIsolatedPreview({ children, viewport, dark }: { children: ReactNode; viewport: 'desktop' | 'tablet' | 'mobile'; dark: boolean }) {
  const [previewDocument, setPreviewDocument] = useState<Document | null>(null);
  useEffect(() => {
    if (!previewDocument) return;
    previewDocument.documentElement.className = document.documentElement.className;
    previewDocument.documentElement.classList.toggle('dark', dark);
    previewDocument.body.className = document.body.className;
  }, [previewDocument, dark]);
  return <iframe title="Draft article preview" className={`cms-preview-frame ${viewport}`} srcDoc={documentHtml} onLoad={event => {
    const target = event.currentTarget.contentDocument;
    if (!target) return;
    for (const style of document.head.querySelectorAll('style, link[rel="stylesheet"]')) target.head.appendChild(style.cloneNode(true));
    setPreviewDocument(target);
  }}>{previewDocument && createPortal(children, previewDocument.body)}</iframe>;
}
