import { createClient } from '@/lib/supabase/server';
import { getClaudeClient, buildChatSystemPrompt } from '@/lib/claude/client';
import { NextRequest } from 'next/server';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
    });
  }

  const { data: profile } = await supabase
    .from('users')
    .select('company_id, companies(name)')
    .eq('id', user.id)
    .single();

  if (!profile?.company_id) {
    return new Response(JSON.stringify({ error: 'No company found' }), {
      status: 400,
    });
  }

  const body = await request.json();
  const { conversation_id, message } = body;

  // Build financial context
  const threeMonthsAgo = new Date();
  threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

  const [transactionsRes, accountsRes] = await Promise.all([
    supabase
      .from('transaction_lines')
      .select('*, account:accounts(*), transaction:transactions!inner(*)')
      .gte(
        'transaction.date',
        threeMonthsAgo.toISOString().split('T')[0]
      ),
    supabase.from('accounts').select('*'),
  ]);

  // Summarize financial context
  const lines = transactionsRes.data ?? [];
  const accounts = accountsRes.data ?? [];

  const summary: Record<string, number> = {};
  for (const line of lines) {
    const accountName = line.account?.name ?? 'Unknown';
    const net = Number(line.debit) - Number(line.credit);
    summary[accountName] = (summary[accountName] ?? 0) + net;
  }

  const financialContext = JSON.stringify(
    {
      period: `Last 3 months (${threeMonthsAgo.toISOString().split('T')[0]} to today)`,
      account_summaries: summary,
      total_accounts: accounts.length,
      total_transactions: lines.length,
    },
    null,
    2
  );

  // Load or create conversation
  let conversationMessages: Array<{ role: string; content: string }> = [];
  let convId = conversation_id;

  if (convId) {
    const { data: conv } = await supabase
      .from('ai_conversations')
      .select('messages')
      .eq('id', convId)
      .single();

    if (conv) {
      conversationMessages = conv.messages as Array<{
        role: string;
        content: string;
      }>;
    }
  }

  conversationMessages.push({
    role: 'user',
    content: message,
  });

  const companyRecord = profile.companies as unknown as { name: string };
  const companyName = companyRecord?.name ?? 'Company';

  // Stream response from Claude
  const claude = getClaudeClient();
  const startTime = Date.now();

  const stream = claude.messages.stream({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 2000,
    system: buildChatSystemPrompt(companyName, financialContext),
    messages: conversationMessages.map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    })),
  });

  const encoder = new TextEncoder();
  let fullResponse = '';

  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (
            event.type === 'content_block_delta' &&
            event.delta.type === 'text_delta'
          ) {
            const text = event.delta.text;
            fullResponse += text;
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ text })}\n\n`)
            );
          }
        }

        console.log(`Claude chat: ${Date.now() - startTime}ms`);

        // Save conversation
        conversationMessages.push({
          role: 'assistant',
          content: fullResponse,
        });

        if (convId) {
          await supabase
            .from('ai_conversations')
            .update({
              messages: conversationMessages,
              updated_at: new Date().toISOString(),
            })
            .eq('id', convId);
        } else {
          const { data: newConv } = await supabase
            .from('ai_conversations')
            .insert({
              company_id: profile.company_id,
              user_id: user.id,
              messages: conversationMessages,
            })
            .select('id')
            .single();

          convId = newConv?.id;
        }

        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ done: true, conversation_id: convId })}\n\n`
          )
        );
        controller.close();
      } catch (error) {
        console.error('Stream error:', error);
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ error: 'Stream failed' })}\n\n`
          )
        );
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
