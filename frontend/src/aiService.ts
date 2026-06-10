import OpenAI from 'openai';
import type { ToolCall, ToolResult, ToolInfo } from './tools';
import { executeTool, getToolDefinitions } from './tools';

export interface AISettings {
  provider: 'openai' | 'azure' | 'anthropic' | 'custom';
  apiKey: string;
  apiBase: string;
  model: string;
  azureApiVersion: string;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
}

export interface AgentResponse {
  answer: string;
  toolEvents: Array<{
    name: string;
    input: Record<string, unknown>;
    output: unknown;
  }>;
  error?: string;
}

export interface StreamCallbacks {
  onToken: (token: string) => void;
  onToolEvent: (event: { name: string; input: Record<string, unknown>; output: unknown }) => void;
}

const SYSTEM_PROMPT = `你是一个学习型 AI Agent 聊天应用里的助手。
你需要用中文回答用户问题。遇到计算、时间、文本统计等任务时，优先调用工具。
如果用户启用了 Skills，要把这些 Skill 当作本轮回答的工作方式。
回答要清晰、简洁，并在必要时说明你调用了什么工具。`;

export async function callAgentStream(
  message: string,
  settings: AISettings,
  enabledSkills: Array<{ id: string; name: string; instructions: string }>,
  tools: ToolInfo[],
  chatHistory: ChatMessage[],
  callbacks: StreamCallbacks
): Promise<AgentResponse> {
  const { apiKey, apiBase, model } = settings;
  
  if (!apiKey) {
    return {
      answer: '请先在设置中配置 API Key',
      toolEvents: [],
    };
  }

  try {
    const client = new OpenAI({
      apiKey,
      baseURL: apiBase || undefined,
      dangerouslyAllowBrowser: true,
    });

    const skillContext = enabledSkills.length > 0
      ? `已启用 Skills：${enabledSkills.map(s => s.name).join('、')}。\n${enabledSkills.map(s => s.instructions).join('\n')}`
      : '';

    const messages: ChatMessage[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...chatHistory,
      {
        role: 'user',
        content: skillContext ? `${skillContext}\n\n用户消息：${message}` : message,
      },
    ];

    const toolDefinitions = tools.length > 0 ? getToolDefinitions(tools.map(t => t.name)) : [];
    const toolEvents: AgentResponse['toolEvents'] = [];
    const MAX_TOOL_ITERATIONS = 5;
    let iteration = 0;
    let answer = '';

    while (iteration < MAX_TOOL_ITERATIONS) {
      iteration++;

      // 使用流式调用
      const stream = await client.chat.completions.create({
        model: model || 'gpt-4o',
        messages: messages as any,
        tools: (toolDefinitions.length > 0 ? toolDefinitions : undefined) as any,
        tool_choice: toolDefinitions.length > 0 ? 'auto' : undefined,
        temperature: 0.2,
        stream: true,
      });

      let currentContent = '';
      let toolCalls: Array<{ id: string; type: string; function: { name: string; arguments: string } }> = [];

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta;
        
        if (delta?.content) {
          currentContent += delta.content;
          callbacks.onToken(delta.content);
        }
        
        if (delta?.tool_calls) {
          for (const tc of delta.tool_calls) {
            if (tc.index !== undefined) {
              if (!toolCalls[tc.index]) {
                toolCalls[tc.index] = {
                  id: tc.id || '',
                  type: 'function',
                  function: { name: '', arguments: '' },
                };
              }
              if (tc.id) toolCalls[tc.index].id = tc.id;
              if (tc.function?.name) toolCalls[tc.index].function.name = tc.function.name;
              if (tc.function?.arguments) toolCalls[tc.index].function.arguments += tc.function.arguments;
            }
          }
        }
      }

      answer = currentContent;

      if (toolCalls.length > 0) {
        // 将 assistant 的 tool_calls 消息加入上下文
        messages.push({
          role: 'assistant',
          content: currentContent,
          tool_calls: toolCalls.map(tc => ({
            id: tc.id,
            type: tc.type,
            function: {
              name: tc.function.name,
              arguments: JSON.parse(tc.function.arguments),
            },
          })) as unknown as ToolCall[],
        });

        const parsedToolCalls: ToolCall[] = toolCalls.map(tc => ({
          id: tc.id,
          type: tc.type,
          function: {
            name: tc.function.name,
            arguments: JSON.parse(tc.function.arguments),
          },
        }));

        const toolResults: ToolResult[] = await Promise.all(
          parsedToolCalls.map((tc) => executeTool(tc))
        );

        // 将 tool 结果消息加入上下文
        for (const result of toolResults) {
          const toolCall = parsedToolCalls.find((tc) => tc.id === result.toolCallId);
          const event = {
            name: result.name,
            input: toolCall?.function.arguments || {},
            output: result.output,
          };
          toolEvents.push(event);
          callbacks.onToolEvent(event);
          messages.push({
            role: 'tool' as const,
            content: JSON.stringify(result.output),
            tool_call_id: result.toolCallId,
          });
        }
        
        // 继续循环获取最终回答
        answer = '';
      } else {
        break;
      }
    }

    return { answer, toolEvents };
  } catch (error) {
    console.error('AI API error:', error);
    return {
      answer: '',
      toolEvents: [],
      error: error instanceof Error ? error.message : '未知错误',
    };
  }
}

export async function callAgent(
  message: string,
  settings: AISettings,
  enabledSkills: Array<{ id: string; name: string; instructions: string }>,
  tools: ToolInfo[],
  chatHistory: ChatMessage[]
): Promise<AgentResponse> {
  const { apiKey, apiBase, model } = settings;
  
  if (!apiKey) {
    return {
      answer: '请先在设置中配置 API Key',
      toolEvents: [],
    };
  }

  try {
    const client = new OpenAI({
      apiKey,
      baseURL: apiBase || undefined,
      dangerouslyAllowBrowser: true,
    });

    const skillContext = enabledSkills.length > 0
      ? `已启用 Skills：${enabledSkills.map(s => s.name).join('、')}。\n${enabledSkills.map(s => s.instructions).join('\n')}`
      : '';

    const messages: ChatMessage[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...chatHistory,
      {
        role: 'user',
        content: skillContext ? `${skillContext}\n\n用户消息：${message}` : message,
      },
    ];

    const toolDefinitions = tools.length > 0 ? getToolDefinitions(tools.map(t => t.name)) : [];
    const toolEvents: AgentResponse['toolEvents'] = [];
    const MAX_TOOL_ITERATIONS = 5;
    let iteration = 0;
    let answer = '';

    while (iteration < MAX_TOOL_ITERATIONS) {
      iteration++;

      const response = await client.chat.completions.create({
        model: model || 'gpt-4o',
        messages: messages as any,
        tools: (toolDefinitions.length > 0 ? toolDefinitions : undefined) as any,
        tool_choice: toolDefinitions.length > 0 ? 'auto' : undefined,
        temperature: 0.2,
      });

      const responseMessage = response.choices[0].message;

      if (responseMessage.tool_calls && responseMessage.tool_calls.length > 0) {
        // 将 assistant 的 tool_calls 消息加入上下文
        messages.push({
          role: 'assistant',
          content: responseMessage.content || '',
          tool_calls: responseMessage.tool_calls as unknown as ToolCall[],
        });

        const rawToolCalls = responseMessage.tool_calls as unknown as ToolCall[];
        const toolResults: ToolResult[] = await Promise.all(
          rawToolCalls.map((tc) => executeTool(tc))
        );

        // 将 tool 结果消息加入上下文
        for (const result of toolResults) {
          const toolCall = rawToolCalls.find((tc) => tc.id === result.toolCallId);
          toolEvents.push({
            name: result.name,
            input: toolCall?.function.arguments || {},
            output: result.output,
          });
          messages.push({
            role: 'tool' as const,
            content: JSON.stringify(result.output),
            tool_call_id: result.toolCallId,
          });
        }
      } else {
        answer = responseMessage.content || '';
        break;
      }
    }

    return { answer, toolEvents };
  } catch (error) {
    console.error('AI API error:', error);
    return {
      answer: '',
      toolEvents: [],
      error: error instanceof Error ? error.message : '未知错误',
    };
  }
}

export async function fetchModels(settings: AISettings): Promise<string[]> {
  const { apiKey, apiBase } = settings;
  
  if (!apiKey) {
    throw new Error('API Key 不能为空');
  }

  try {
    const client = new OpenAI({
      apiKey,
      baseURL: apiBase || undefined,
      dangerouslyAllowBrowser: true,
    });

    const response = await client.models.list();
    return response.data.map((model) => model.id);
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : '获取模型列表失败');
  }
}
