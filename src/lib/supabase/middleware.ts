import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  let cookiesToSet: {
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }[] = [];

  const path = request.nextUrl.pathname;
  const protectedPrefixes = ["/favorites", "/dashboard", "/admin", "/subscribe", "/account"];
  const needsAuth = protectedPrefixes.some((p) => path.startsWith(p));
  const authUnavailable = (diagnostic: string) => {
    console.error("Supabase middleware authentication failed:", diagnostic);
    if (!needsAuth) return supabaseResponse;

    const response = NextResponse.json(
      { error: "Authentication service temporarily unavailable" },
      { status: 503 },
    );
    cookiesToSet.forEach(({ name, value, options }) =>
      response.cookies.set(name, value, options as never),
    );
    return response;
  };

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return authUnavailable(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be configured",
    );
  }

  let parsedSupabaseUrl: URL;
  try {
    parsedSupabaseUrl = new URL(supabaseUrl);
  } catch {
    return authUnavailable("NEXT_PUBLIC_SUPABASE_URL must be a valid HTTP or HTTPS URL");
  }
  if (
    (parsedSupabaseUrl.protocol !== "http:" && parsedSupabaseUrl.protocol !== "https:") ||
    !parsedSupabaseUrl.hostname
  ) {
    return authUnavailable("NEXT_PUBLIC_SUPABASE_URL must be a valid HTTP or HTTPS URL");
  }

  let isAuthenticated = false;
  try {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookies: typeof cookiesToSet) {
          cookiesToSet = cookies;
          cookies.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookies.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options as never),
          );
        },
      },
    });

    const {
      data: { user: authenticatedUser },
    } = await supabase.auth.getUser();
    isAuthenticated = Boolean(authenticatedUser);
  } catch (error) {
    return authUnavailable(
      `Supabase client or auth request failed (${error instanceof Error ? error.name : "unknown error"})`,
    );
  }

  if (needsAuth && !isAuthenticated) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    const response = NextResponse.redirect(url);
    cookiesToSet.forEach(({ name, value, options }) =>
      response.cookies.set(name, value, options as never),
    );
    return response;
  }

  return supabaseResponse;
}
