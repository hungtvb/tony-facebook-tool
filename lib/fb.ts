import { logger } from "./logger";

const FB_GRAPH_VERSION = "v20.0";
const FB_GRAPH_BASE = `https://graph.facebook.com/${FB_GRAPH_VERSION}`;

export class FbError extends Error {
  status: number;
  fbCode?: number;
  fbSubcode?: number;
  constructor(message: string, status: number, fbCode?: number, fbSubcode?: number) {
    super(message);
    this.status = status;
    this.fbCode = fbCode;
    this.fbSubcode = fbSubcode;
  }
}

type FbFetchOpts = {
  method?: "GET" | "POST" | "DELETE";
  params?: Record<string, string | number | boolean | undefined>;
  body?: Record<string, unknown>;
};

export async function fbFetch<T>(
  path: string,
  accessToken: string,
  opts: FbFetchOpts = {}
): Promise<T> {
  const method = opts.method ?? "GET";
  const url = new URL(`${FB_GRAPH_BASE}${path}`);
  url.searchParams.set("access_token", accessToken);

  if (method === "GET" && opts.params) {
    for (const [k, v] of Object.entries(opts.params)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }
  }

  const init: RequestInit = { method, cache: "no-store" };
  if (method !== "GET") {
    if (opts.params) {
      for (const [k, v] of Object.entries(opts.params)) {
        if (v !== undefined) url.searchParams.set(k, String(v));
      }
    }
    if (opts.body) {
      init.headers = { "Content-Type": "application/json" };
      init.body = JSON.stringify(opts.body);
    }
  }

  const res = await fetch(url.toString(), init);
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;

  if (!res.ok || (json as { error?: unknown }).error) {
    const err = (json.error ?? json) as Record<string, unknown>;
    const message = (err.message as string) ?? `FB API error ${res.status}`;
    const code = err.code as number | undefined;
    logger.warn("fb_api_error", { path, status: res.status, code, message });
    const subcode = err.error_subcode as number | undefined;
    throw new FbError(message, res.status, code, subcode);
  }
  return json as T;
}

// OAuth helpers
export async function exchangeLongLivedToken(shortLivedToken: string): Promise<{
  access_token: string;
  expires_in: number;
}> {
  const appId = process.env.FACEBOOK_APP_ID;
  const appSecret = process.env.FACEBOOK_APP_SECRET;
  if (!appId || !appSecret) throw new Error("FACEBOOK_APP_ID/SECRET not set");
  const url = new URL(`${FB_GRAPH_BASE}/oauth/access_token`);
  url.searchParams.set("grant_type", "fb_exchange_token");
  url.searchParams.set("client_id", appId);
  url.searchParams.set("client_secret", appSecret);
  url.searchParams.set("fb_exchange_token", shortLivedToken);
  const res = await fetch(url.toString(), { cache: "no-store" });
  const json = (await res.json()) as Record<string, unknown>;
  if (!res.ok || json.error) {
    const e = (json.error ?? json) as Record<string, unknown>;
    throw new FbError((e.message as string) ?? "exchange token failed", res.status);
  }
  return json as { access_token: string; expires_in: number };
}

export type FbMe = { id: string; name: string; email?: string; picture?: { data: { url: string } } };
export function getMe(token: string) {
  return fbFetch<FbMe>("/me", token, {
    params: { fields: "id,name,email,picture.type(large)" },
  });
}

export type FbPageAccount = {
  id: string;
  name: string;
  category: string;
  access_token: string;
  picture?: { data: { url: string } };
};
export function getAccounts(token: string) {
  return fbFetch<{ data: FbPageAccount[] }>("/me/accounts", token, {
    params: { fields: "id,name,category,access_token,picture.type(large)" },
  });
}

export type FbPost = {
  id: string;
  message?: string;
  story?: string;
  created_time: string;
  full_picture?: string;
  permalink_url?: string;
  type?: string;
  status_type?: string;
  is_published?: boolean;
};

export function getPagePosts(
  pageId: string,
  pageToken: string,
  opts: { limit?: number; after?: string; before?: string } = {}
) {
  return fbFetch<{ data: FbPost[]; paging?: { cursors: { before: string; after: string }; next?: string; previous?: string } }>(
    `/${pageId}/posts`,
    pageToken,
    {
      params: {
        fields: "id,message,story,created_time,full_picture,permalink_url,type,status_type,is_published",
        limit: opts.limit ?? 20,
        after: opts.after,
        before: opts.before,
      },
    }
  );
}

export function getPostDetail(postId: string, token: string) {
  return fbFetch<FbPost>(`/${postId}`, token, {
    params: { fields: "id,message,story,created_time,full_picture,permalink_url,type,status_type,is_published" },
  });
}

export function deletePost(postId: string, token: string) {
  return fbFetch<{ success: boolean }>(`/${postId}`, token, { method: "DELETE" });
}

export type FbCreatePostParams = {
  message?: string;
  link?: string;
  attached_media?: { media_fbid: string }[];
  published?: boolean;
  scheduled_publish_time?: number;
};

export function createPagePost(pageId: string, pageToken: string, params: FbCreatePostParams) {
  const body: Record<string, unknown> = {};
  if (params.message) body.message = params.message;
  if (params.link) body.link = params.link;
  if (params.attached_media) body.attached_media = params.attached_media;
  if (params.published === false) body.published = false;
  if (params.scheduled_publish_time) {
    body.published = false;
    body.scheduled_publish_time = params.scheduled_publish_time;
  }
  return fbFetch<{ id: string }>(`/${pageId}/feed`, pageToken, {
    method: "POST",
    body,
  });
}

export function getPageInsights(
  pageId: string,
  token: string,
  opts: { metric: string; period: string; since?: string; until?: string }
) {
  return fbFetch<{ data: { name: string; period: string; values: { value: number; end_time: string }[] }[] }>(
    `/${pageId}/insights`,
    token,
    { params: { metric: opts.metric, period: opts.period, since: opts.since, until: opts.until } }
  );
}
