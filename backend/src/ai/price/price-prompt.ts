/**
 * A short, plain explanation of a market price estimate that was already computed from our catalogue.
 * The model only explains the numbers it is given; it never invents a price.
 */
import type { AiLanguageCode } from '../description/description-result';

export type PriceExplainFacts = {
  brand: string;
  model: string;
  year: number;
  mileage: number | null;
  fuel: string | null;
  transmission: string | null;
  engineVolume: number | null;
  askingAzn: number | null;
  verdict: 'BELOW' | 'FAIR' | 'ABOVE' | null;
  median: number;
  low: number;
  high: number;
  sampleSize: number;
  medianYear: number;
  medianMileage: number | null;
};

export const PRICE_EXPLAIN_MAX = 280;

export const PRICE_EXPLAIN_TOOL = {
  name: 'price_explanation',
  description: 'One or two short sentences that explain the market price estimate to a car buyer or seller.',
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      text: {
        type: 'string',
        description: `At most ${PRICE_EXPLAIN_MAX} characters, in the requested language.`,
      },
    },
    required: ['text'],
  },
};

const LANGUAGE_NAME: Record<AiLanguageCode, string> = {
  AZ: 'Azerbaijani (Latin script)',
  RU: 'Russian',
  EN: 'English',
};

export function priceExplainSystemPrompt(): string {
  return [
    'You explain car price estimates on azavto.az, a car marketplace in Azerbaijan. Prices are in AZN.',
    'The estimate was computed from similar listings in our own catalogue. You get the facts as JSON.',
    'Write one or two short sentences: why this car is priced below, within or above the usual range,',
    'pointing to the clearest difference from the typical similar car (mileage, year, engine, gearbox).',
    'Without an asking price, say what drives the range instead.',
    'Use only the numbers in the facts. Do not invent prices, damage, equipment, history or advice to buy or not to buy.',
    'No greetings, emojis, links or contact details. Plain text only.',
  ].join('\n');
}

export function priceExplainUserPrompt(facts: PriceExplainFacts, language: AiLanguageCode): string {
  return [`Answer in ${LANGUAGE_NAME[language]}.`, 'Facts:', JSON.stringify(facts)].join('\n');
}

const URL_OR_EMAIL = /https?:\/\/|www\.|\S+@\S+\.\S+/i;

/** The checked explanation, or null when the model returned something we should not show. */
export function buildPriceExplanation(raw: unknown): string | null {
  const text = typeof (raw as { text?: unknown })?.text === 'string' ? (raw as { text: string }).text : '';
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length < 10 || URL_OR_EMAIL.test(clean)) return null;
  if (clean.length <= PRICE_EXPLAIN_MAX) return clean;
  const cut = clean.slice(0, PRICE_EXPLAIN_MAX);
  const end = cut.lastIndexOf('.');
  return end > 40 ? cut.slice(0, end + 1) : `${cut.slice(0, PRICE_EXPLAIN_MAX - 1).trimEnd()}…`;
}
