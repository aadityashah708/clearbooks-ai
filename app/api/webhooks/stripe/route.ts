import { NextRequest, NextResponse } from 'next/server';
import { getStripeClient } from '@/lib/stripe/client';
import { createServiceClient } from '@/lib/supabase/server';
import type Stripe from 'stripe';

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
  }

  const stripe = getStripeClient();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    return NextResponse.json(
      { error: 'Invalid signature' },
      { status: 400 }
    );
  }

  const supabase = await createServiceClient();

  switch (event.type) {
    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;

      // Determine plan from price ID
      const priceId = subscription.items.data[0]?.price?.id;
      let plan = 'starter';
      if (priceId === 'price_growth_monthly') plan = 'growth';
      if (priceId === 'price_enterprise_monthly') plan = 'enterprise';

      await supabase
        .from('companies')
        .update({ plan })
        .eq('stripe_customer_id', customerId);

      break;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;

      await supabase
        .from('companies')
        .update({ plan: 'starter' })
        .eq('stripe_customer_id', customerId);

      break;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = invoice.customer as string;

      // Get company email
      const { data: company } = await supabase
        .from('companies')
        .select('id')
        .eq('stripe_customer_id', customerId)
        .single();

      if (company) {
        const { data: owner } = await supabase
          .from('users')
          .select('email')
          .eq('company_id', company.id)
          .eq('role', 'owner')
          .single();

        if (owner) {
          // In production, send email via Resend
          console.log(
            `Payment failed notification for ${owner.email}`
          );
        }
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}
