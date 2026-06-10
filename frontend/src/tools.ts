import * as math from 'mathjs';

export type ToolCall = {
  id: string;
  type: string;
  function: {
    name: string;
    arguments: Record<string, unknown>;
  };
};

export type ToolResult = {
  toolCallId: string;
  name: string;
  output: unknown;
};

export interface ToolInfo {
  name: string;
  description: string;
  args_schema: Record<string, unknown>;
}

const ALLOWED_FUNCTIONS: Record<string, (args: Record<string, unknown>) => unknown> = {
  calculator,
  current_time,
  text_stats,
};

export const BUILTIN_TOOLS: ToolInfo[] = [
  {
    name: 'calculator',
    description: '计算一个简单的数学表达式，例如: 12 * (3 + 4)。',
    args_schema: {
      type: 'object',
      properties: {
        expression: {
          type: 'string',
          description: '要计算的数学表达式',
        },
      },
      required: ['expression'],
    },
  },
  {
    name: 'current_time',
    description: '查询指定 IANA 时区的当前时间，例如 Asia/Shanghai 或 America/New_York。',
    args_schema: {
      type: 'object',
      properties: {
        timezone: {
          type: 'string',
          description: 'IANA 时区名称',
          default: 'Asia/Shanghai',
        },
      },
      required: [],
    },
  },
  {
    name: 'text_stats',
    description: '统计文本长度、单词数和非空行数。',
    args_schema: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: '要统计的文本',
        },
      },
      required: ['text'],
    },
  },
];

export function calculator(args: Record<string, unknown>): string {
  const expression = String(args.expression || '');
  try {
    const result = math.evaluate(expression);
    if (typeof result === 'number' && Number.isInteger(result)) {
      return String(Math.round(result));
    }
    return String(result);
  } catch {
    throw new Error(`无法计算表达式: ${expression}`);
  }
}

export function current_time(args: Record<string, unknown>): string {
  const timezone = String(args.timezone || 'Asia/Shanghai');
  try {
    return new Date().toLocaleString('zh-CN', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    throw new Error(`无效的时区: ${timezone}`);
  }
}

export function text_stats(args: Record<string, unknown>): Record<string, number> {
  const text = String(args.text || '');
  const lines = text.split('\n').filter((line) => line.trim());
  return {
    characters: text.length,
    words: text.split(/\s+/).filter(Boolean).length,
    non_empty_lines: lines.length,
  };
}

export async function executeTool(toolCall: ToolCall): Promise<ToolResult> {
  const { name, arguments: args } = toolCall.function;
  const fn = ALLOWED_FUNCTIONS[name];
  
  if (!fn) {
    return {
      toolCallId: toolCall.id,
      name,
      output: `未知工具: ${name}`,
    };
  }
  
  try {
    const result = fn(args);
    return {
      toolCallId: toolCall.id,
      name,
      output: result,
    };
  } catch (error) {
    return {
      toolCallId: toolCall.id,
      name,
      output: `工具执行错误: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export function getToolDefinitions(enabledToolNames?: string[]): Record<string, unknown>[] {
  const tools = enabledToolNames 
    ? BUILTIN_TOOLS.filter((t) => enabledToolNames.includes(t.name))
    : BUILTIN_TOOLS;
  
  return tools.map((tool) => ({
    type: 'function' as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.args_schema,
    },
  }));
}
