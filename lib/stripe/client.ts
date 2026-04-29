import Stripe from 'stripe';

let client: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (!client) {
    client = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: '2024-12-18.acacia',
    });
  }
  return client;
}

export const PLANS = {
  starter: {
    name: 'Starter',
    price: 199,
    priceId: 'price_starter_monthly',
    features: [
      'Up to 500 transactions/month',
      'Document OCR processing',
      'Basic financial reports',
      'Email support',
    ],
  },
  growth: {
    name: 'Growth',
    price: 599,
    priceId: 'price_growth_monthly',
    features: [
      'Unlimited transactions',
      'Bank feed integration',
      'VAT returns',
      'Payroll (up to 25 employees)',
      'AI financial assistant',
      'Priority support',
    ],
  },
  enterprise: {
    name: 'Enterprise',
    price: 1500,
    priceId: 'price_enterprise_monthly',
    features: [
      'Everything in Growth',
      'Unlimited employees',
      'Multi-currency',
      'Custom integrations',
      'Dedicated account manager',
      'API access',
    ],
  },
} as const;
