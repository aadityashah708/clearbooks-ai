import { createServiceClient } from '@/lib/supabase/server';
import { getClaudeClient, DOCUMENT_EXTRACTION_PROMPT } from '@/lib/claude/client';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { document_id } = body;

  if (!document_id) {
    return NextResponse.json(
      { error: 'document_id required' },
      { status: 400 }
    );
  }

  const supabase = await createServiceClient();

  // Fetch document
  const { data: doc, error: fetchError } = await supabase
    .from('documents')
    .select('*')
    .eq('id', document_id)
    .single();

  if (fetchError || !doc) {
    return NextResponse.json(
      { error: 'Document not found' },
      { status: 404 }
    );
  }

  try {
    // Download file from storage
    const { data: fileData } = await supabase.storage
      .from('documents')
      .download(doc.file_path);

    if (!fileData) {
      throw new Error('Failed to download file');
    }

    // For images, send directly to Claude; for PDFs, extract text first
    // In production, use AWS Textract for OCR
    const claude = getClaudeClient();

    const startTime = Date.now();

    // Convert file to base64 for Claude vision
    const buffer = Buffer.from(await fileData.arrayBuffer());
    const base64 = buffer.toString('base64');
    const mediaType = doc.file_path.endsWith('.pdf')
      ? 'application/pdf'
      : doc.file_path.endsWith('.png')
        ? 'image/png'
        : 'image/jpeg';

    const response = await claude.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: mediaType as 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp',
                data: base64,
              },
            },
            {
              type: 'text',
              text: DOCUMENT_EXTRACTION_PROMPT,
            },
          ],
        },
      ],
    });

    const latency = Date.now() - startTime;
    console.log(`Claude API call: ${latency}ms`, {
      document_id,
      model: 'claude-sonnet-4-20250514',
    });

    const textContent = response.content.find((c) => c.type === 'text');
    if (!textContent || textContent.type !== 'text') {
      throw new Error('No text response from Claude');
    }

    const extractedData = JSON.parse(textContent.text);

    // Update document with extracted data
    await supabase
      .from('documents')
      .update({
        extracted_data: extractedData,
        status: 'processed',
      })
      .eq('id', document_id);

    // Auto-create transaction from extracted data
    const { data: accounts } = await supabase
      .from('accounts')
      .select('id, code')
      .eq('company_id', doc.company_id);

    const matchedAccount = accounts?.find(
      (a) => a.code === extractedData.suggested_account_code
    );

    // Find the bank/cash account
    const bankAccount = accounts?.find((a) => a.code === '1000');

    if (matchedAccount && bankAccount) {
      const { data: txn } = await supabase
        .from('transactions')
        .insert({
          company_id: doc.company_id,
          date: extractedData.date,
          description: extractedData.vendor_name ?? extractedData.notes ?? 'Document transaction',
          reference: extractedData.reference_number,
          source: 'document',
          document_id,
          status: 'pending',
        })
        .select()
        .single();

      if (txn) {
        // Debit expense, credit bank (for purchases)
        await supabase.from('transaction_lines').insert([
          {
            transaction_id: txn.id,
            account_id: matchedAccount.id,
            debit: extractedData.net_amount,
            credit: 0,
            description: extractedData.notes,
            vat_rate: extractedData.vat_rate,
            vat_amount: extractedData.vat_amount,
          },
          {
            transaction_id: txn.id,
            account_id: bankAccount.id,
            debit: 0,
            credit: extractedData.total_amount,
            description: extractedData.notes,
          },
        ]);

        // Link transaction to document
        await supabase
          .from('documents')
          .update({ transaction_id: txn.id })
          .eq('id', document_id);
      }
    }

    return NextResponse.json({ success: true, extracted_data: extractedData });
  } catch (error) {
    console.error('Document processing error:', error);

    await supabase
      .from('documents')
      .update({ status: 'failed' })
      .eq('id', document_id);

    return NextResponse.json(
      { error: 'Processing failed' },
      { status: 500 }
    );
  }
}
