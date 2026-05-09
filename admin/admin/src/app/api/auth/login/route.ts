import { verifyCredentials, createSession, COOKIE_NAME, MAX_AGE } from "@/lib/auth";

export async function POST(request: Request) {
  const body = await request.json() as { username?: string; password?: string };
  const { username, password } = body;

  if (!username || !password) {
    return Response.json({ error: "Введите логин и пароль" }, { status: 400 });
  }

  if (!verifyCredentials(username, password)) {
    return Response.json({ error: "Неверный логин или пароль" }, { status: 401 });
  }

  const token = await createSession();

  const response = Response.json({ success: true });
  response.headers.set(
    "Set-Cookie",
    `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`
  );

  return response;
}
