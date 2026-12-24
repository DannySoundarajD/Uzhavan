import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHmac} from "node:crypto";
import {once} from "node:events";

test("MSS checkout validates, charges only rice, and fulfils captured payments once", async t => {
  const dir = await mkdtemp(join(tmpdir(), "uzhavan-test-"));
  Object.assign(process.env, {
    PORT:"0", STORE_DATA_DIR:dir, ADMIN_ACCESS_CODE:"test-only", NODE_ENV:"production",
    RAZORPAY_KEY_ID:"mock", RAZORPAY_KEY_SECRET:"mocksecret", RAZORPAY_WEBHOOK_SECRET:"hook",
    WHATSAPP_TOKEN:"mock", WHATSAPP_PHONE_ID:"123", WHATSAPP_TEMPLATE:"confirmation", WHATSAPP_GRAPH_VERSION:"vTest"
  });
  const {server} = await import("./server.js");
  if (!server.listening) await once(server,"listening");
  const url = "http://127.0.0.1:" + server.address().port;
  const http = globalThis.fetch;
  t.after(async () => {
    globalThis.fetch = http;
    server.close();
    await rm(dir,{recursive:true,force:true});
  });
  let amount;
  let sender = "+91 99524 99582";
  const sent = [];
  const payment = {id:"pay_mock", order_id:"order_mock",status:"captured",currency:"INR"};
  globalThis.fetch = async (path, options) => {
    if (path === "https://api.razorpay.com/v1/orders") {
      amount = JSON.parse(options.body).amount;
      return Response.json({id:payment.order_id});
    }
    if (path === "https://api.razorpay.com/v1/payments/pay_mock") return Response.json({...payment,amount});
    if (path === "https://graph.facebook.com/vTest/123?fields=display_phone_number") {
      return Response.json({display_phone_number:sender});
    }
    if (path === "https://graph.facebook.com/vTest/123/messages") {
      sent.push(JSON.parse(options.body));
      return Response.json({messages:[{id:"mock"}]});
    }
    throw new Error("Unexpected service");
  };
  const post = (path,body,headers={}) => http(url+"/api/"+path,{method:"POST",body:JSON.stringify(body),
    headers:{"Content-Type":"application/json",...headers}});
  const store = () => http(url+"/api/store").then(r=>r.json());
  const {products:[rice],hubs:[hub]} = await store();
  const data = {customer:{name:"Test Receiver", phone:"9000000000",whatsapp:true},
    hubId:hub.id,freight:hub.freight,items:[{productId:rice.id,quantity:2}],subtotal:rice.price*2};
  assert.equal((await post("orders",data)).status,403);
  assert.equal((await post("admin/hubs",{})).status,401);
  for (const change of [{freight:0},{subtotal:1},{hubId:"invalid"},{customer:{phone:"123"}}]) {
    assert.equal((await post("payment/start",{...data,...change})).status,change.subtotal ? 409 : 400);
  }
  assert.equal((await post("payment/start",data)).status,200);
  assert.equal(amount, rice.price*200);
  assert.equal((await store()).products[0].stock,rice.stock);
  const sign = (text,key) => createHmac("sha256",key).update(text).digest("hex");
  const verify = {razorpay_order_id:payment.order_id,razorpay_payment_id:payment.id,
    razorpay_signature:sign("order_mock|pay_mock","mocksecret")};
  assert.equal((await post("payment/verify",{...verify,razorpay_signature:"bad"})).status,400);
  payment.status="authorized";
  assert.equal((await post("payment/verify",verify)).status,409);
  assert.equal(sent.length,0);
  payment.status="captured";
  const event = {event:"payment.captured",payload:{payment:{entity:{...payment,amount}}}};
  assert.equal((await post("razorpay/webhook",event)).status,403);
  const hook = await post("razorpay/webhook",event,{"x-razorpay-signature":sign(JSON.stringify(event),"hook")});
  assert.equal(hook.status,204);
  const order = await (await post("payment/verify",verify)).json();
  assert.equal(order.certificate.customerName, data.customer.name);
  assert.equal(order.certificate.orderId, order.id);
  assert.equal(order.freight,218);
  assert.equal(order.total,data.subtotal);
  assert.equal((await store()).products[0].stock,rice.stock-2);
  assert.equal(sent.length,1);
  assert.equal(sent[0].to,"91"+data.customer.phone);
  assert.equal(sent[0].template.components[0].parameters[1].text,order.id);
  const {sendConfirmation} = await import("./commerce.js");
  sender = "+91 90000 00001";
  assert.equal(await sendConfirmation(order), "sender mismatch");
  assert.equal(sent.length, 1);
  const login = await post("admin/login",{accessCode:"test-only"});
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const resp = await http(url+"/api/admin/orders/"+order.id+"/tracking",{method:"PUT",
    headers:{cookie,"Content-Type":"application/json"},body:JSON.stringify({gc:"QA123"})});
  assert.equal(resp.status,200);
  assert.deepEqual(await http(url+"/api/tracking/"+order.trackingToken).then(r=>r.json()),{gc:"QA123"});
});
