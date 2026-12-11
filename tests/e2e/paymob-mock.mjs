// Local stand-in for Paymob KSA, used by e2e only when no real sandbox keys are configured.
// Implements the two calls the app makes: POST /v1/intention/ and the Unified Checkout page.
// The test itself plays Paymob's callbacks (signed webhook + signed return), as it must with the
// real sandbox too, because Paymob cannot reach localhost.
import { createServer } from "node:http";

const port = Number(process.env.PAYMOB_MOCK_PORT ?? 3998);
const secretKey = process.env.PAYMOB_MOCK_SECRET_KEY ?? "sk_test_mock";
let counter = 0;

createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${port}`);
  if (req.method === "POST" && url.pathname === "/v1/intention/") {
    if (req.headers.authorization !== `Token ${secretKey}`) {
      res.writeHead(401, { "content-type": "application/json" });
      return res.end(JSON.stringify({ detail: "Invalid token" }));
    }
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const input = JSON.parse(body);
      const itemsTotal = input.items.reduce((a, i) => a + i.amount, 0);
      if (itemsTotal !== input.amount || !input.billing_data?.phone_number) {
        res.writeHead(400, { "content-type": "application/json" });
        return res.end(JSON.stringify({ detail: "items/amount mismatch or missing phone" }));
      }
      counter += 1;
      res.writeHead(201, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          id: `pi_test_${Date.now()}_${counter}`,
          client_secret: `csk_test_${Date.now()}_${counter}`,
          intention_order_id: 700000 + counter,
          special_reference: input.special_reference,
        }),
      );
    });
    return;
  }
  if (req.method === "GET" && url.pathname === "/") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    return res.end(
      `<!doctype html><title>Mock Paymob checkout</title><h1>Mock Paymob checkout</h1><p data-client-secret="${url.searchParams.get("clientSecret") ?? ""}">${url.searchParams.get("publicKey") ?? ""}</p>`,
    );
  }
  res.writeHead(404).end();
}).listen(port, () => console.log(`paymob mock on :${port}`));
