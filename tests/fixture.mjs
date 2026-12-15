// Loopback-only protocol fixture for UI tests. Never used by the app at runtime.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const user = {
  id: crypto.randomUUID(),
  email: "friend@example.test",
  aud: "authenticated",
  role: "authenticated",
};
const record = (data) => ({
  id: crypto.randomUUID(),
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  data,
});
const tables = {
  foods: JSON.parse(readFileSync("src/data/usda.json")).map(record),
};
const token = "local-access";
createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1"),
    path = url.pathname;
  let text = "";
  for await (const chunk of req) text += chunk;
  const send = (v, code = 200) => {
    res.writeHead(code, {
      "Content-Type": "application/json",
      "X-Supabase-Api-Version": "2024-01-01",
    });
    res.end(JSON.stringify(v));
  };
  if (
    path === "/auth/v1/signup" &&
    JSON.parse(text).email === "limited@example.test"
  )
    return send(
      { code: "over_email_send_rate_limit", msg: "email rate limit exceeded" },
      429,
    );
  if (path === "/auth/v1/signup" || path === "/auth/v1/token")
    return send({
      access_token: token,
      refresh_token: "refresh",
      token_type: "bearer",
      expires_in: 3600,
      user,
    });
  if (path === "/auth/v1/recover") return send({});
  if (req.headers.authorization !== "Bearer " + token)
    return send({ message: "Invalid token" }, 401);
  if (path === "/auth/v1/user") return send(user);
  if (path === "/auth/v1/logout") return send({});
  const name = path.split("/").pop(),
    rows = (tables[name] ??= []),
    id = url.searchParams.get("id")?.slice(3);
  if (req.method === "GET") return send(rows);
  const body = text ? JSON.parse(text) : null;
  if (req.method === "POST") {
    const added = body.map((v) => record(v.data));
    rows.unshift(...added);
    return send(added, 201);
  }
  const index = rows.findIndex((r) => r.id === id);
  if (index < 0) return send({}, 404);
  if (req.method === "DELETE") return send(rows.splice(index, 1)[0]);
  rows[index].data = body.data;
  send([rows[index]]);
}).listen(3518, "127.0.0.1");
