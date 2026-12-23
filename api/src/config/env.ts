import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT ?? 5000),
  mongodbUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/terraloop',
  clientHostUrl: process.env.CLIENT_HOST_URL ?? 'http://localhost:3000',
  serverHostUrl: process.env.SERVER_HOST_URL ?? 'http://localhost:5000',
  betterAuthUrl: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000',
  betterAuthSecret:
    process.env.BETTER_AUTH_SECRET ?? 'dev-terraloop-secret-change-in-production-32chars',
  trustedOrigins: (
    process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? 'http://localhost:3000'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
  sslcommerzStoreId: process.env.SSLCOMMERZ_STORE_ID ?? '',
  sslcommerzStorePass: process.env.SSLCOMMERZ_STORE_PASS ?? '',
  sslcommerzIsLive: process.env.SSLCOMMERZ_STORE_IS_LIVE === 'true',
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? '',
  // Charge currency sent to Stripe: 'bdt' (default) or 'usd'. For any non-BDT
  // currency, the BDT fee is divided by STRIPE_BDT_PER_USD to get the amount.
  stripeCurrency: (process.env.STRIPE_CURRENCY ?? 'bdt').toLowerCase(),
  stripeBdtPerUsd: Number(process.env.STRIPE_BDT_PER_USD ?? 122),
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_AI_MODEL ?? 'gemini-2.5-flash',
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME ?? '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY ?? '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET ?? '',
};
