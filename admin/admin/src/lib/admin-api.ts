const adminApiBaseUrl = process.env.ADMIN_API_BASE_URL?.replace(/\/$/, "")
const adminApiSecret = process.env.ADMIN_API_SECRET

export function hasRemoteAdminApi() {
  return Boolean(adminApiBaseUrl)
}

export async function proxyAdminApi(path: string, init?: RequestInit) {
  if (!adminApiBaseUrl) {
    throw new Error("ADMIN_API_BASE_URL is not configured")
  }

  const headers = new Headers(init?.headers)
  if (adminApiSecret) {
    headers.set("x-admin-api-key", adminApiSecret)
  }

  const response = await fetch(`${adminApiBaseUrl}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  })

  const text = await response.text()
  const contentType = response.headers.get("content-type") ?? "application/json"

  return new Response(text, {
    status: response.status,
    headers: { "content-type": contentType },
  })
}
