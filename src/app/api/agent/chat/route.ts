import type { NextRequest } from "next/server";
import axios from "axios";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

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

  // 使用 axios 访问你已有的流式后端，并把数据原样流给前端
  const backendResponse = await axios.post(
    "http://127.0.0.1:5000/api/agent/chat",
    {
      chat_id: chatId,
      model,
      messages,
    },
    {
      responseType: "stream",
    },
  );

  const nodeStream: NodeJS.ReadableStream = backendResponse.data;

  // 用于在服务端累积完整的助手回复，方便在流结束后写入数据库
  let fullAssistantContent = "";

  // 后端返回的数据类似：
  // {"type": "text-delta", "id": "agent-response", "delta": "阻力"} {"type": "text-delta", ...}
  // 这里解析每个 JSON，对其中的 delta 做拼接后以纯文本流的形式返回给前端。
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let textBuffer = "";

      nodeStream.on("data", (chunk: Buffer | string) => {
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
      });

      nodeStream.on("error", (error) => {
        console.error("Agent stream error:", error);
        controller.error(error);
      });
    },
    cancel() {
      if (typeof nodeStream.destroy === "function") {
        nodeStream.destroy();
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


