import Anthropic from '@anthropic-ai/sdk';

let client: Anthropic | null = null;

export function getClaudeClient(): Anthropic {
  if (!client) {
    client = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
  }
  return client;
}

export const DOCUMENT_EXTRACTION_PROMPT = `You are an expert ACCA accountant. Extract structured financial data from this document.

Return ONLY valid JSON with this structure:
{
  "document_type": "invoice|receipt|bank_statement|payslip",
  "date": "YYYY-MM-DD",
  "vendor_name": "string or null",
  "vendor_vat_number": "string or null",
  "total_amount": number,
  "vat_amount": number or null,
  "net_amount": number,
  "currency": "GBP",
  "line_items": [
    { "description": "string", "quantity": number, "unit_price": number, "total": number }
  ],
  "suggested_account_code": "string",
  "suggested_account_name": "string",
  "vat_rate": number or null,
  "reference_number": "string or null",
  "notes": "string or null"
}`;

export function buildChatSystemPrompt(
  companyName: string,
  financialContext: string
): string {
  return `You are ClearBooks AI, an expert ACCA-qualified accountant working for ${companyName}.

You have access to their financial data:
${financialContext}

Answer the user's questions accurately and helpfully.
- Be specific with numbers when relevant
- Explain accounting concepts in plain English
- Flag any concerns or anomalies you notice
- Suggest actions the business should take
- Never make up numbers — only use the data provided
- If you don't have enough data to answer accurately, say so`;
}

export function buildReportNarrativePrompt(
  companyName: string,
  period: string,
  financialData: string
): string {
  return `You are an expert CFO. Here are the financial results for ${companyName} for ${period}:

${financialData}

Write a concise management commentary (3-4 paragraphs) explaining:
1. Revenue performance vs prior period
2. Key cost movements
3. Profitability and margins
4. Cash position and working capital
5. Any notable risks or opportunities

Write in a professional but plain English tone, suitable for a business owner who is not a finance expert.`;
}
