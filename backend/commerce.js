import { createHmac, timingSafeEqual } from "node:crypto";

const env = process.env;
const whatsappSender = "919952499582";
export const paymentMode = env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET
  ? "razorpay" : env.NODE_ENV === "production" ? "unavailable" : "demo";

export function authentic(value, signature, secret = env.RAZORPAY_KEY_SECRET) {
  if (!secret || !/^[a-f\d]{64}$/i.test(signature || "")) return false;
  const mac = createHmac("sha256", secret).update(value).digest();
  return timingSafeEqual(mac, Buffer.from(signature, "hex"));
}

export async function gateway(path, payload) {
  const auth = Buffer.from(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET).toString("base64");
  const result = await fetch("https://api.razorpay.com/v1/" + path, {
    method: payload ? "POST" : "GET",
    headers: { Authorization: "Basic " + auth, "Content-Type": "application/json" },
    body: payload && JSON.stringify(payload), signal: AbortSignal.timeout(12000)
  });
  if (!result.ok) throw new Error("Razorpay request failed: " + result.status);
  return result.json();
}

// Approved utility template parameters: receiver, order ID, rice total, pickup counter.
export async function sendConfirmation(order) {
  if (!order.customer.whatsapp) return "declined";
  if (order.payment === "demo" || env.RAZORPAY_KEY_ID?.startsWith("rzp_test_")) return "demo";
  const { WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_TEMPLATE, WHATSAPP_GRAPH_VERSION } = env;
  if (!WHATSAPP_TOKEN || !WHATSAPP_PHONE_ID || !WHATSAPP_TEMPLATE || !WHATSAPP_GRAPH_VERSION) return "unconfigured";
  try {
    const phoneUrl = "https://graph.facebook.com/" + WHATSAPP_GRAPH_VERSION + "/" + WHATSAPP_PHONE_ID;
    const authorization = "Bearer " + WHATSAPP_TOKEN;
    // Meta uses an opaque phone ID. Check the registered number before sending buyer details.
    const lookup = await fetch(phoneUrl + "?fields=display_phone_number", {
      headers: { Authorization: authorization }, signal: AbortSignal.timeout(8000)
    });
    if (!lookup.ok) return "sender lookup failed";
    const { display_phone_number } = await lookup.json();
    if (display_phone_number?.replace(/\D/g, "") !== whatsappSender) return "sender mismatch";
    const result = await fetch(phoneUrl + "/messages", {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: { Authorization: authorization, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", to: "91" + order.customer.phone, type: "template",
        template: { name: WHATSAPP_TEMPLATE, language: { code: env.WHATSAPP_LANGUAGE || "en" },
          components: [{ type: "body", parameters: [order.customer.name, order.id, "₹" + order.total, order.hub.name]
            .map(text => ({ type: "text", text: text.replace(/\s+/g, " ") })) }] }
      })
    });
    return result.ok && (await result.json()).messages?.[0]?.id ? "accepted" : "failed";
  } catch { return "failed"; }
}
