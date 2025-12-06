import type { NextRequest } from "next/server";

/**
 * 获取模型配置
 * 从环境变量读取配置
 */
export const GET = async (_request: NextRequest) => {
  // 从环境变量读取配置
  // 格式：MODELS=type:name:label:url:key,type:name:label:url:key,...
  // 注意：URL 中可能包含冒号，所以需要特殊处理
  const modelsEnv = process.env.MODELS || "agent:agent:智能体:http://127.0.0.1:5000/api/agent/chat:null";
  

  const models = modelsEnv.split(",").map((entry) => {
    const trimmed = entry.trim();
    if (!trimmed) return null;

    
    // 使用正则表达式分割，但保留 URL 中的冒号
    // 格式：type:name:label:url:key
    // 我们需要找到前3个冒号（type, name, label），然后剩余的是 url:key
    const parts = trimmed.split(":");
    
    if (parts.length < 5) {
      console.warn(`Invalid model config: ${trimmed}`);
      return null;
    }
    
    const type = parts[0];
    const name = parts[1];
    const label = parts[2];
    
    // URL 是 parts[3] 到倒数第二个之间，用冒号重新连接
    // key 是最后一个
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

  return Response.json({ models });
};

