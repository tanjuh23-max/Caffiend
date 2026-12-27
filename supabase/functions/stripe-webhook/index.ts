import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Stripe from 'https://esm.sh/stripe@14?target=deno';

// NOTE: deployed with verify_jwt = false. Stripe cannot send a Supabase JWT;
// authenticity is enforced below by verifying the Stripe signature.

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2024-06-20',
  httpClient: Stripe.createFetchHttpClient(),
});

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const WEBHOOK_SECRET = Deno.env.get('STRIPE_WEBHOOK_SECRET')!;

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const body = await req.text();
  const sig = req.headers.get('stripe-signature');

  if (!sig) {
    return new Response('Missing stripe-signature header', { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, sig, WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    return new Response(`Webhook Error: ${err}`, { status: 400 });
  }

  console.log(`Processing Stripe event: ${event.type}`);

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
          console.log(`Session ${session.id} not paid yet (${session.payment_status}); waiting.`);
          break;
        }
        const email = session.customer_details?.email ?? session.customer_email;
        if (!email) {
          console.error('No email found in checkout session', session.id);
          break;
        }

        const normalEmail = email.toLowerCase().trim();
        const isLifetime = session.mode === 'payment';
        const periodEnd = isLifetime
          ? new Date('2099-12-31T23:59:59Z').toISOString()
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

        const { error: subErr } = await supabase.from('subscribers').upsert({
          email: normalEmail,
          stripe_customer_id: (session.customer as string) ?? session.id,
          stripe_subscription_id: isLifetime ? `lifetime_${session.id}` : (session.subscription as string),
          stripe_price_id: null,
          status: 'active',
          current_period_end: periodEnd,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'email' });
        if (subErr) throw subErr;

        const { error: caErr } = await supabase
          .from('checkout_attempts')
          .update({ converted_at: new Date().toISOString() })
          .eq('email', normalEmail)
          .is('converted_at', null);
        if (caErr) console.error('Could not mark checkout attempts converted:', caErr);

        console.log(`Pro activated for ${normalEmail} (${isLifetime ? 'lifetime' : 'subscription'})`);
        break;
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice;
        const email = invoice.customer_email;
        const sub = invoice.subscription as string;
        if (!email || !sub) break;

        const normalEmail = email.toLowerCase().trim();
        const subscription = await stripe.subscriptions.retrieve(sub);

        const { error } = await supabase.from('subscribers').upsert({
          email: normalEmail,
          stripe_customer_id: invoice.customer as string,
          stripe_subscription_id: sub,
          stripe_price_id: subscription.items.data[0]?.price.id ?? null,
          status: 'active',
          current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
          updated_at: new Date().toISOString(),
        }, { onConflict: 'email' });
        if (error) throw error;

        console.log(`Subscription renewed for ${normalEmail}`);
        break;
      }

      case 'customer.subscription.deleted':
      case 'invoice.payment_failed': {
        const obj = event.data.object as Stripe.Subscription | Stripe.Invoice;
        const customerId = 'customer' in obj ? obj.customer as string : null;
        if (!customerId) break;

        const customer = await stripe.customers.retrieve(customerId) as Stripe.Customer;
        const email = customer.email;
        if (!email) break;

        await supabase
          .from('subscribers')
          .update({ status: 'cancelled', updated_at: new Date().toISOString() })
          .eq('email', email.toLowerCase().trim());

        console.log(`Pro cancelled for ${email}`);
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }
  } catch (err) {
    console.error('Error processing webhook:', err);
    return new Response(`Handler error: ${err}`, { status: 500 });
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
