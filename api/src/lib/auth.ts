import { betterAuth } from 'better-auth';
import { jwt } from 'better-auth/plugins';
import { mongodbAdapter } from '@better-auth/mongo-adapter';
import { db, mongoClient } from '../config/db.ts';
import { env } from '../config/env.ts';

const socialProviders =
  env.googleClientId && env.googleClientSecret
    ? {
        google: {
          clientId: env.googleClientId,
          clientSecret: env.googleClientSecret,
        },
      }
    : undefined;

export const auth = betterAuth({
  appName: 'TerraLoop',
  baseURL: env.betterAuthUrl,
  secret: env.betterAuthSecret,
  database: mongodbAdapter(db, { client: mongoClient }),
  trustedOrigins: env.trustedOrigins,
  advanced: {
    ipAddress: {
      ipAddressHeaders: ['x-forwarded-for'],
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  ...(socialProviders ? { socialProviders } : {}),
  plugins: [
    jwt({
      jwt: {
        expirationTime: '7d',
        definePayload: ({ user }) => ({
          sub: user.id,
          id: user.id,
          email: user.email,
          name: user.name,
          role: (user as { role?: string }).role ?? 'CUSTOMER',
        }),
      },
    }),
  ],
  user: {
    additionalFields: {
      role: {
        type: ['ADMIN', 'OPERATOR', 'CUSTOMER'],
        required: true,
        defaultValue: 'CUSTOMER',
        input: false,
      },
      phone: {
        type: 'string',
        required: false,
        defaultValue: '',
      },
      address: {
        type: 'string',
        required: false,
        defaultValue: '',
      },
      isActive: {
        type: 'boolean',
        required: true,
        defaultValue: true,
        input: false,
      },
    },
  },
});
