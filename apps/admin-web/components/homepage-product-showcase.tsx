"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clock3, LayoutDashboard, Users, WalletCards } from "lucide-react";

const VIEWS = [
  { id: "overview", label: "Start with the whole picture", short: "Overview", description: "See your team’s dashboard and the work that needs attention.", icon: LayoutDashboard },
  { id: "people", label: "Keep your people connected", short: "People", description: "Search employee records in the tenant workspace.", icon: Users },
  { id: "attendance", label: "Make every workday clearer", short: "Attendance", description: "Review check-ins, status and attendance tools.", icon: Clock3 },
  { id: "payroll", label: "Get ready for payroll", short: "Payroll", description: "Explore payroll runs and preparation.", icon: WalletCards },
] as const;

type View = (typeof VIEWS)[number]["id"];

export function HomepageProductShowcase({ showcaseUrl }: { showcaseUrl: string }) {
  const [activeId, setActiveId] = useState<View>("overview");
  const frameRef = useRef<HTMLIFrameElement>(null);
  const active = VIEWS.find((view) => view.id === activeId) ?? VIEWS[0];
  let previewOrigin = "";
  try {
    if (showcaseUrl) previewOrigin = new URL(showcaseUrl).origin;
  } catch {
    /* An invalid URL shows the unavailable state below. */
  }
  const entryUrl = previewOrigin ? `${showcaseUrl.replace(/\/$/, "")}/showcase?view=${activeId}` : "";

  useEffect(() => {
    if (!previewOrigin) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== previewOrigin || event.source !== frameRef.current?.contentWindow || event.data?.type !== "orbita-showcase-view") return;
      if (VIEWS.some((view) => view.id === event.data.view)) setActiveId(event.data.view);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [previewOrigin]);

  function selectView(id: View) {
    setActiveId(id);
    frameRef.current?.contentWindow?.postMessage({ type: "orbita-showcase-view", view: id }, previewOrigin);
  }

  return <div className="workflow-tour">
    <div className="workflow-choices" role="group" aria-label="Choose a tenant workflow">
      <p className="workflow-kicker">EXPLORE A WORKDAY</p>
      {VIEWS.map((view, index) => { const Icon = view.icon; return <button type="button" key={view.id} className={activeId === view.id ? "is-active" : ""} aria-pressed={activeId === view.id} aria-controls="workflow-preview" onClick={() => selectView(view.id)}>
        <span className="workflow-choice-icon"><Icon size={19} aria-hidden="true" /></span>
        <span><small>0{index + 1} / {view.short}</small><strong>{view.label}</strong>{activeId === view.id && <span className="workflow-choice-description">{view.description}</span>}</span>
        <ArrowRight size={17} className="workflow-choice-arrow" aria-hidden="true" />
      </button>; })}
      {entryUrl && <Link href={entryUrl} target="_blank" rel="noopener noreferrer" className="workflow-explore">Open the full-size preview <ArrowUpRight size={16} aria-hidden="true" /></Link>}
    </div>
    <div className="workflow-live-preview" id="workflow-preview" role="region" aria-label={`${active.short} interactive OrbitaHR product preview`}>
      <div className="workflow-live-toolbar"><span className="workflow-live-status"><span aria-hidden="true" /> INTERACTIVE PRODUCT PREVIEW</span><span>Tenant UI · Sample data</span>{entryUrl && <Link href={entryUrl} target="_blank" rel="noopener noreferrer" aria-label="Open product preview in a new tab"><ArrowUpRight size={16} aria-hidden="true" /></Link>}</div>
      {entryUrl ? <iframe ref={frameRef} src={`${showcaseUrl.replace(/\/$/, "")}/showcase?view=overview`} title={`OrbitaHR interactive product preview — ${active.short}`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" onLoad={() => frameRef.current?.contentWindow?.postMessage({ type: "orbita-showcase-view", view: activeId }, previewOrigin)} /> : <div className="workflow-live-unavailable"><strong>The product preview is being prepared.</strong><p>Book a walkthrough to see your team’s workflows in OrbitaHR.</p><Link href="/demo">Book a demo <ArrowRight size={16} aria-hidden="true" /></Link></div>}
    </div>
  </div>;
}
