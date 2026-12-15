"use client";
import { useParams } from "next/navigation";
import { CommunicationModule } from "@/features/communication/communication";

/** Where message and channel notifications land: /communication/direct/:userId or /communication/groups/:groupId. */
export default function Page() {
  const { kind, id } = useParams<{ kind: string; id: string }>();
  return <CommunicationModule key={`${kind}/${id}`} open={{ kind: kind === "groups" ? "channel" : "dm", id }} />;
}
