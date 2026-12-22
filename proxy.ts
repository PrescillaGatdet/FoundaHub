import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// 1. Keeps the Supabase session fresh: when the access token has expired, this
//    swaps the refresh token for a new pair and writes it back as cookies
//    before any page renders.
// 2. Sends signed-out visitors on app pages to sign-in. This is the optimistic
//    check only; every read and write is still authorized in the data layer.

const PUBLIC = [/^\/$/, /^\/(sign-in|sign-up|pricing|about|privacy|terms|blog)(\/|$)/, /^\/auth\//, /^\/api\//];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // Lets the signed-in layout send people back where they were after sign-in.
  request.headers.set("x-pathname", pathname + search);
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          for (const { name, value } of toSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();

  if (!data?.claims && !PUBLIC.some((re) => re.test(pathname))) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(url);
    // Carry any cookie changes (e.g. a cleared session) onto the redirect.
    for (const c of response.cookies.getAll()) redirect.cookies.set(c);
    return redirect;
  }

  return response;
}

export const config = {
  // Skip static files and images; run on pages, actions and API routes.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)"],
};
