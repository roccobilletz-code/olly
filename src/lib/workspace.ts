import { cookies } from "next/headers";
import { newId } from "./ids";
import { ensureWorkspace } from "./seed";

export const WORKSPACE_COOKIE = "sp_ws";

export async function getWorkspaceId(): Promise<string> {
  const jar = await cookies();
  const existing = jar.get(WORKSPACE_COOKIE)?.value;
  if (existing && /^[0-9a-f-]{36}$/i.test(existing)) {
    await ensureWorkspace(existing);
    return existing;
  }
  const id = newId();
  try {
    jar.set(WORKSPACE_COOKIE, id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  } catch {
    // Server Components cannot always set cookies; middleware covers page visits.
  }
  await ensureWorkspace(id);
  return id;
}

export async function readWorkspaceId(): Promise<string | null> {
  const jar = await cookies();
  const existing = jar.get(WORKSPACE_COOKIE)?.value;
  if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing;
  return null;
}
