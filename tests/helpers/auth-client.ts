import { auth } from "@/lib/auth/auth";

export { totpFromUri } from "./totp";

const BASE = "http://localhost:3000";

/** Minimal browser stand-in: calls the Better Auth handler directly and keeps cookies. */
export class TestBrowser {
  cookies = new Map<string, string>();

  private store(res: Response) {
    for (const raw of res.headers.getSetCookie()) {
      const [pair, ...attrs] = raw.split(";");
      const eq = pair!.indexOf("=");
      const name = pair!.slice(0, eq).trim();
      const value = pair!.slice(eq + 1).trim();
      const expired = attrs.some((a) => /max-age=0\b/i.test(a.trim())) || value === "";
      if (expired) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  hasSessionCookie() {
    return [...this.cookies.keys()].some((k) => k.endsWith("session_token"));
  }

  async request(path: string, init: { method?: string; body?: unknown } = {}) {
    const url = path.startsWith("http") ? path : `${BASE}/api/auth${path}`;
    const res = await auth.handler(
      new Request(url, {
        method: init.method ?? (init.body ? "POST" : "GET"),
        headers: {
          origin: BASE,
          "content-type": "application/json",
          cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
        },
        body: init.body ? JSON.stringify(init.body) : undefined,
        redirect: "manual",
      }),
    );
    this.store(res);
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    return {
      status: res.status,
      headers: res.headers,
      json: json as Record<string, unknown> | null,
    };
  }

  async session() {
    const res = await this.request("/get-session");
    return res.json as null | {
      user: { id: string; email: string; role: string; twoFactorEnabled: boolean };
      session: { createdAt: string };
    };
  }
}
