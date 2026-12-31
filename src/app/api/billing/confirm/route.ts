import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { sessionUserIdFromRequest } from "@/lib/caller";
import { verifyRazorpayOrderSignature } from "@/lib/payments/signature";
import { fetchRazorpayPayment } from "@/lib/payments/razorpay";
import { getBillingOrder, grantPassForPaidOrder, markBillingOrderFailed } from "@/lib/payments/billingOrders";
import { getSubscription, subscriptionAllowsAccess } from "@/lib/subscriptionStore";

export const dynamic = "force-dynamic";

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Confirms a Razorpay Orders checkout after the modal succeeds.
 * The signature must be HMAC SHA256(order_id|payment_id, key secret), the order
 * must belong to the signed-in user, and Razorpay must report the payment as
 * captured or authorized for that same order and amount.
 */
export async function POST(request: Request) {
  const userId = sessionUserIdFromRequest(request);
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });

  const body = await readJsonObjectBody(request, 4_096);
  if (body instanceof Response) return body;
  const orderId = str(body.razorpay_order_id);
  const paymentId = str(body.razorpay_payment_id);
  const signature = str(body.razorpay_signature);
  if (!orderId || !paymentId || !signature) {
    return Response.json({ error: "Missing payment details.", premium: false }, { status: 400 });
  }

  const order = getBillingOrder(orderId);
  if (!order || order.userId !== userId) {
    return Response.json({ error: "This payment does not match your account.", premium: false }, { status: 404 });
  }

  const secret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";
  if (!verifyRazorpayOrderSignature({ orderId, paymentId, signature, secret })) {
    return Response.json(
      { error: "We could not verify this payment. If money was debited, it will be reconciled automatically.", premium: false },
      { status: 400 },
    );
  }

  if (order.status === "paid") {
    const subscription = getSubscription(userId);
    return Response.json({ ok: true, premium: subscriptionAllowsAccess(subscription), subscription, alreadyPaid: true });
  }

  const payment = await fetchRazorpayPayment(paymentId);
  if (!payment) {
    return Response.json({ error: "Could not confirm the payment with Razorpay. Try again.", premium: false }, { status: 502 });
  }
  const paid = payment.status === "captured" || payment.status === "authorized";
  const matches =
    payment.order_id === orderId &&
    Number(payment.amount) === order.amountPaise &&
    String(payment.currency).toUpperCase() === order.currency.toUpperCase();
  if (!paid || !matches) {
    if (payment.status === "failed") markBillingOrderFailed(orderId);
    return Response.json(
      { error: "The payment was not completed. You have not been charged for this pass.", premium: false },
      { status: 402 },
    );
  }

  const grant = grantPassForPaidOrder(orderId, paymentId);
  if (grant?.introAlreadyUsed) {
    return Response.json(
      {
        error: "The starter offer was already used on this account, so this payment did not add time. Contact support for a refund.",
        code: "intro_used",
        premium: subscriptionAllowsAccess(getSubscription(userId)),
      },
      { status: 409 },
    );
  }
  const subscription = getSubscription(userId);
  return Response.json({
    ok: Boolean(grant?.granted),
    premium: subscriptionAllowsAccess(subscription),
    subscription,
  });
}
