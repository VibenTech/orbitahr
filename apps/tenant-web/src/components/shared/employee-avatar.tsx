"use client";

import * as React from "react";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { useEmployeeDirectory } from "@/hooks/use-entities";

/* ----------------------------------------------------------------------------
 * EmployeeAvatar — drop-in replacement for <Avatar> wherever the subject is a
 * person in this workspace. Most list rows (leave, payroll, attendance, …)
 * only carry a display name, so this resolves the profile photo from the
 * cached employee directory (by employee id, linked user id, email, or full
 * name) and falls back to <Avatar>'s initials when no photo exists or the
 * caller can't see the directory.
 * -------------------------------------------------------------------------- */

type Lookup = {
  byId: Map<string, string>;
  byUserId: Map<string, string>;
  byEmail: Map<string, string>;
  byName: Map<string, string>;
};

const EMPTY: Lookup = { byId: new Map(), byUserId: new Map(), byEmail: new Map(), byName: new Map() };

/** Directory-backed avatar-url lookup, memoized per fetch. */
export function useEmployeeAvatarLookup(): (opts: {
  employeeId?: string | null;
  userId?: string | null;
  email?: string | null;
  name?: string | null;
}) => string | undefined {
  const { items } = useEmployeeDirectory();

  const lookup = React.useMemo<Lookup>(() => {
    if (!items.length) return EMPTY;
    const byId = new Map<string, string>();
    const byUserId = new Map<string, string>();
    const byEmail = new Map<string, string>();
    const byName = new Map<string, string>();
    for (const e of items as Array<Record<string, unknown>>) {
      const url = e.avatarUrl as string | null | undefined;
      if (!url) continue;
      if (typeof e.id === "string") byId.set(e.id, url);
      if (typeof e.userId === "string") byUserId.set(e.userId, url);
      if (typeof e.email === "string") byEmail.set(e.email.toLowerCase(), url);
      if (typeof e.name === "string") byName.set(e.name.trim().toLowerCase(), url);
    }
    return { byId, byUserId, byEmail, byName };
  }, [items]);

  return React.useCallback(
    ({ employeeId, userId, email, name }) =>
      (employeeId ? lookup.byId.get(employeeId) : undefined) ??
      (userId ? lookup.byUserId.get(userId) : undefined) ??
      (email ? lookup.byEmail.get(email.toLowerCase()) : undefined) ??
      (name ? lookup.byName.get(name.trim().toLowerCase()) : undefined),
    [lookup],
  );
}

export function EmployeeAvatar({
  name,
  src,
  employeeId,
  userId,
  email,
  ...rest
}: React.ComponentProps<typeof Avatar> & {
  employeeId?: string | null;
  userId?: string | null;
  email?: string | null;
}) {
  const resolve = useEmployeeAvatarLookup();
  const resolved = src ?? resolve({ employeeId, userId, email, name });
  return <Avatar name={name} src={resolved} {...rest} />;
}

/** AvatarGroup that resolves each member's photo from the directory by name. */
export function EmployeeAvatarGroup({ names, ...rest }: React.ComponentProps<typeof AvatarGroup>) {
  const resolve = useEmployeeAvatarLookup();
  const withSrc = React.useMemo(
    () => names.map((n) => ({ ...n, src: n.src ?? resolve({ name: n.name }) })),
    [names, resolve],
  );
  return <AvatarGroup names={withSrc} {...rest} />;
}
