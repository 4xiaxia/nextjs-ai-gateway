import type { NextRequest } from "next/server";
import axios from "axios";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * 从环境变量解析模型配置
 */
function getModelConfig(modelName: string) {
  const modelsEnv = process.env.MODELS || "agent:agent:智能体:http://127.0.0.1:5000/api/agent/chat:null";
  
  const models = modelsEnv.split(",").map((entry) => {
    const trimmed = entry.trim();
    if (!trimmed) return null;
    
    const parts = trimmed.split(":");
    if (parts.length < 5) return null;
    
    const type = parts[0];
    const name = parts[1];
    const label = parts[2];
    const key = parts[parts.length - 1];
    const url = parts.slice(3, -1).join(":");
    
    return {
      value: name,
      label: label || name,
      type: type || "agent",
      url: url || "",
      key: key === "null" || !key ? null : key,
    };
  }).filter((model): model is NonNullable<typeof model> => model !== null);
  
  return models.find((m) => m.value === modelName);
}

export const POST = async (request: NextRequest) => {
  const encoder = new TextEncoder();
  const { chat_id: chatId, model, messages } = await request
    .json()
    .catch(() => ({}));

  if (!chatId || !Array.isArray(messages)) {
    return new Response(
      JSON.stringify({ message: "参数不合法" }),
      { status: 400 },
    );
  }

  const user = await getCurrentUser();

  if (!user) {
    return new Response(
      JSON.stringify({ message: "未登录" }),
      { status: 401 },
    );
  }

  const chat = await prisma.chat.findFirst({
    where: {
      id: chatId,
      userId: user.id,
    },
  });

  if (!chat) {
    return new Response(
      JSON.stringify({ message: "会话不存在" }),
      { status: 404 },
    );
  }

  // 根据模型名称获取配置
  const modelConfig = getModelConfig(model);
  
  if (!modelConfig) {
    return new Response(
      JSON.stringify({ message: "模型配置不存在" }),
      { status: 400 },
    );
  }

  // 创建 AbortController 来处理客户端中断
  const abortController = new AbortController();
  const signal = abortController.signal;

  // 监听客户端断开连接
  request.signal.addEventListener("abort", () => {
    abortController.abort();
  });

  // 构建请求体
  const requestBody: Record<string, unknown> = {
    chat_id: chatId,
    model,
    messages,
  };
  
  // 如果配置了 key，添加到请求体中
  if (modelConfig.key) {
    requestBody.key = modelConfig.key;
  }

  // 使用配置的 URL 访问后端，并把数据原样流给前端
  const backendResponse = await axios.post(
    modelConfig.url,
    requestBody,
    {
      responseType: "stream",
      signal: abortController.signal,
    },
  );

  const nodeStream: NodeJS.ReadableStream = backendResponse.data;

  // 用于在服务端累积完整的助手回复，方便在流结束后写入数据库
  let fullAssistantContent = "";
  let isAborted = false;

  // 监听中断信号
  signal.addEventListener("abort", () => {
    isAborted = true;
    if (nodeStream && typeof (nodeStream as any).destroy === "function") {
      (nodeStream as any).destroy();
    }
  });

  // 后端返回的数据类似：
  // {"type": "text-delta", "id": "agent-response", "delta": "阻力"} {"type": "text-delta", ...}
  // 这里解析每个 JSON，对其中的 delta 做拼接后以纯文本流的形式返回给前端。
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let textBuffer = "";

      nodeStream.on("data", (chunk: Buffer | string) => {
        // 如果已中断，停止处理
        if (isAborted || signal.aborted) {
          return;
        }

        const piece =
          typeof chunk === "string" ? chunk : chunk.toString("utf8");
        textBuffer += piece;

        let startIndex = 0;
        let depth = 0;

        for (let i = 0; i < textBuffer.length; i += 1) {
          const ch = textBuffer[i];

          if (ch === "{") {
            depth += 1;
          } else if (ch === "}") {
            depth -= 1;
          }

          // 找到一个完整的 JSON 对象
          if (depth === 0 && ch === "}") {
            const jsonStr = textBuffer.slice(startIndex, i + 1).trim();

            if (jsonStr) {
              try {
                const obj = JSON.parse(jsonStr) as {
                  delta?: unknown;
                };
                if (typeof obj.delta === "string") {
                  fullAssistantContent += obj.delta;
                  controller.enqueue(encoder.encode(obj.delta));
                }
              } catch (error) {
                console.error("Failed to parse agent chunk:", error, jsonStr);
              }
            }

            startIndex = i + 1;
          }
        }

        // 剩余的不完整部分留到下一次 data 事件中继续拼接
        textBuffer = textBuffer.slice(startIndex);
      });

      nodeStream.on("end", () => {
        if (!isAborted && !signal.aborted) {
          controller.close();

          // 流结束后，将完整的助手回复写入数据库，便于下次打开会话时回显
          if (fullAssistantContent.trim().length > 0) {
            void prisma.message.create({
              data: {
                chatId,
                role: "assistant",
                content: fullAssistantContent,
                model: typeof model === "string" ? model : undefined,
              },
            });
          }
        }
      });

      nodeStream.on("error", (error) => {
        if (!isAborted && !signal.aborted) {
          console.error("Agent stream error:", error);
          controller.error(error);
        }
      });
    },
    cancel() {
      isAborted = true;
      if (nodeStream && typeof (nodeStream as any).destroy === "function") {
        (nodeStream as any).destroy();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type":
        backendResponse.headers["content-type"] ??
        "text/plain; charset=utf-8",
      // 让前端按流的方式读取
      "Transfer-Encoding": "chunked",
    },
  });
};


