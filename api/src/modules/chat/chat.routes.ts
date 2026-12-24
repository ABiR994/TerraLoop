import { GoogleGenAI } from '@google/genai';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.ts';
import { sendError } from '../../lib/http-error.ts';
import { WasteCategory } from '../category/category.model.ts';

const chatSchema = z.object({
  message: z.string().trim().min(1, 'Enter a message.').max(1500),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
      })
    )
    .max(12)
    .optional()
    .default([]),
});

const SYSTEM_INSTRUCTION = `You are TerraLoop Assistant, a helpful, concise AI advisor for the TerraLoop Smart Waste Collection & Recycling Platform.

Your responsibilities:
- Explain different waste categories and suggest the best matching category based on user descriptions.
- Explain how plastic, paper, glass, metal, organic, and e-waste are recycled.
- Explain which waste types TerraLoop accepts based ONLY on the active categories context provided.
- Guide customers through the TerraLoop workflow:
  1. Customer submits a pickup request with selected categories, estimated weights, address, service area, and preferred date/time.
  2. Admin reviews, approves, and assigns a field operator (or rejects with a reason).
  3. Operator confirms the pickup schedule (SCHEDULED).
  4. Operator collects waste, records actual weights, and the system calculates the final fee (Actual Weight × Saved Unit Price).
  5. Customer pays securely online with Stripe (status becomes PAID only after server-side verification).
  6. Operator sorts waste into recyclable vs non-recyclable quantities and completes the request (COMPLETED).
- Provide practical household and business waste reduction tips.

Strict rules:
- NEVER invent collection records, user account details, transaction IDs, payment histories, or platform statistics.
- If a user asks for their personal request status, payment record, or platform totals, politely direct them to their TerraLoop Dashboard.`;

export const chatRouter = Router();

chatRouter.post('/', async (req: Request, res: Response) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Please enter a valid message.');
    return;
  }

  if (!env.geminiApiKey) {
    sendError(
      res,
      503,
      'AI_UNAVAILABLE',
      'The AI assistant is not configured yet. Set GEMINI_API_KEY in api/.env to enable Gemini responses.'
    );
    return;
  }

  try {
    const activeCategories = await WasteCategory.find({ isActive: true })
      .select('name description examples pricePerKg')
      .lean();

    const categoryContext =
      activeCategories.length > 0
        ? activeCategories
            .map(
              (c) =>
                `- ${c.name} (BDT ${c.pricePerKg}/kg): ${c.description}${
                  c.examples?.length ? ` Examples: ${c.examples.join(', ')}.` : ''
                }`
            )
            .join('\n')
        : 'No active waste categories are currently listed in the database.';

    const conversationText = parsed.data.history
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n');

    const prompt = [
      `Currently accepted active waste categories from TerraLoop database:\n${categoryContext}`,
      conversationText ? `Conversation history:\n${conversationText}` : '',
      `User question:\n${parsed.data.message}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    });

    const reply =
      response.text?.trim() || 'I could not generate a response right now. Please try again.';

    res.json({ data: { reply } });
  } catch (err) {
    console.error('Gemini API error:', err);
    sendError(
      res,
      502,
      'AI_ERROR',
      'The AI assistant encountered an error while generating a reply. Please try again.'
    );
  }
});
