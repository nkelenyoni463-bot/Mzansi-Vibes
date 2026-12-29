import { createServerClient, type SetAllCookies } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function callbackFailure(origin: string, isPasswordRecovery: boolean) {
  const destination = isPasswordRecovery
    ? new URL("/auth/update-password?error=link", origin)
    : new URL("/login?error=auth", origin);
  return NextResponse.redirect(destination);
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") || "/";
  const isPasswordRecovery = next === "/auth/update-password";

  if (!code) return callbackFailure(url.origin, isPasswordRecovery);

  const pendingNext = new URL(next, url.origin);
  if (pendingNext.origin !== url.origin || !next.startsWith("/") || next.startsWith("//")) {
    pendingNext.pathname = "/";
    pendingNext.search = "";
    pendingNext.hash = "";
  }

  const response = NextResponse.redirect(pendingNext);
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: Parameters<SetAllCookies>[0]) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  try {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return callbackFailure(url.origin, isPasswordRecovery);
    return response;
  } catch (error) {
    console.error(
      "Supabase auth callback failed:",
      error instanceof Error ? error.name : "unknown error",
    );
    return callbackFailure(url.origin, isPasswordRecovery);
  }
}
