"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clock3, LayoutDashboard, Users, WalletCards } from "lucide-react";

const VIEW_ICONS = { overview: LayoutDashboard, people: Users, attendance: Clock3, payroll: WalletCards } as const;
type View = keyof typeof VIEW_ICONS;

type CmsView = { id: string; label: string; short: string; description: string };

export function HomepageProductShowcase({ showcaseUrl, views: cmsViews, copy = {} }: { showcaseUrl: string; views?: CmsView[]; copy?: Record<string, string> }) {
  const views = useMemo(() => {
    return (cmsViews ?? []).flatMap((item) => item.id in VIEW_ICONS ? [{ ...item, id: item.id as View }] : []);
  }, [cmsViews]);
  const [activeId, setActiveId] = useState<View>("overview");
  const frameRef = useRef<HTMLIFrameElement>(null);
  const active = views.find((view) => view.id === activeId) ?? views[0];
  let previewOrigin = "";
  try {
    if (showcaseUrl) previewOrigin = new URL(showcaseUrl).origin;
  } catch {
    /* An invalid URL shows the unavailable state below. */
  }
  const entryUrl = previewOrigin && active ? `${showcaseUrl.replace(/\/$/, "")}/showcase?view=${active.id}` : "";

  useEffect(() => {
    if (!previewOrigin) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== previewOrigin || event.source !== frameRef.current?.contentWindow || event.data?.type !== "orbita-showcase-view") return;
      if (views.some((view) => view.id === event.data.view)) setActiveId(event.data.view);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [previewOrigin, views]);

  function selectView(id: View) {
    setActiveId(id);
    frameRef.current?.contentWindow?.postMessage({ type: "orbita-showcase-view", view: id }, previewOrigin);
  }

  if (!active) return null;

  return <div className="workflow-tour">
    <div className="workflow-choices" role="group" aria-label={copy.workflowChooserLabel}>
      <p className="workflow-kicker">{copy.workflowEyebrow}</p>
      {views.map((view, index) => { const Icon = VIEW_ICONS[view.id]; return <button type="button" key={view.id} className={activeId === view.id ? "is-active" : ""} aria-pressed={activeId === view.id} aria-controls="workflow-preview" onClick={() => selectView(view.id)}>
        <span className="workflow-choice-icon"><Icon size={19} aria-hidden="true" /></span>
        <span><small>0{index + 1} / {view.short}</small><strong>{view.label}</strong>{activeId === view.id && <span className="workflow-choice-description">{view.description}</span>}</span>
        <ArrowRight size={17} className="workflow-choice-arrow" aria-hidden="true" />
      </button>; })}
      {entryUrl && <Link href={entryUrl} target="_blank" rel="noopener noreferrer" className="workflow-explore">{copy.workflowOpenLabel} <ArrowUpRight size={16} aria-hidden="true" /></Link>}
    </div>
    <div className="workflow-live-preview" id="workflow-preview" role="region" aria-label={`${active.short} ${copy.workflowPreviewLabel}`}>
      <div className="workflow-live-toolbar"><span className="workflow-live-status"><span aria-hidden="true" /> {copy.workflowPreviewStatus}</span><span>{copy.workflowPreviewNote}</span>{entryUrl && <Link href={entryUrl} target="_blank" rel="noopener noreferrer" aria-label={copy.workflowOpenNewTabLabel}><ArrowUpRight size={16} aria-hidden="true" /></Link>}</div>
      {entryUrl ? <iframe ref={frameRef} src={`${showcaseUrl.replace(/\/$/, "")}/showcase?view=${active.id}`} title={`${copy.workflowIframeTitle} — ${active.short}`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" onLoad={() => frameRef.current?.contentWindow?.postMessage({ type: "orbita-showcase-view", view: activeId }, previewOrigin)} /> : <div className="workflow-live-unavailable"><strong>{copy.workflowUnavailableTitle}</strong><p>{copy.workflowUnavailableBody}</p><Link href={copy.workflowUnavailableHref}>{copy.heroPrimaryCtaLabel} <ArrowRight size={16} aria-hidden="true" /></Link></div>}
    </div>
  </div>;
}
