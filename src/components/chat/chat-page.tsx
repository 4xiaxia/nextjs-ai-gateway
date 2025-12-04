"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AuthDialogs } from "@/components/auth/auth-dialogs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ChatItem = {
  id: string;
  title: string;
};

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  model?: string | null;
};

type Me =
  | {
    authenticated: true;
    user: {
      id: string;
      email: string;
      nickname: string;
    };
  }
  | {
    authenticated: false;
  }
  | null;

const agentModels = [
  { value: "agent", label: "智能体" },
  { value: "gpt-4", label: "GPT-4" },
];

export const ChatPage = () => {
  const [me, setMe] = useState<Me>(null);
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [model, setModel] = useState(agentModels[0]?.value ?? "agent");
  const [loading, setLoading] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showRegister, setShowRegister] = useState(false);

  const currentChatTitle = useMemo(() => {
    if (!currentChatId) {
      return "新建对话";
    }

    const chat = chats.find((item) => item.id === currentChatId);
    return chat?.title ?? "会话";
  }, [chats, currentChatId]);

  useEffect(() => {
    const fetchMe = async () => {
      const response = await fetch("/api/auth/me");
      const data = (await response.json()) as Me;
      setMe(data);
    };

    void fetchMe();
  }, []);

  useEffect(() => {
    if (!me?.authenticated) {
      return;
    }

    const fetchChats = async () => {
      const response = await fetch("/api/chats");
      const data = (await response.json()) as { chats: ChatItem[] };
      setChats(data.chats);
    };

    void fetchChats();
  }, [me?.authenticated]);

  useEffect(() => {
    if (!currentChatId || !me?.authenticated) {
      startTransition(() => {
        setMessages([]);
      });
      return;
    }

    const fetchMessages = async () => {
      const response = await fetch(`/api/chats/${currentChatId}/messages`);
      const data = (await response.json()) as { messages: Message[] };
      setMessages(
        data.messages.map((item) => ({
          ...item,
          role: item.role === "assistant" ? "assistant" : "user",
        })),
      );
    };

    void fetchMessages();
  }, [currentChatId, me?.authenticated]);

  const handleNewChat = async () => {
    if (!me?.authenticated) {
      setShowLogin(true);
      return;
    }

    const response = await fetch("/api/chats", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: "新建对话",
      }),
    });

    if (!response.ok) {
      return;
    }

    const data = (await response.json()) as { chat: ChatItem };
    setChats((prev) => [data.chat, ...prev]);
    setCurrentChatId(data.chat.id);
    setMessages([]);
  };

  const handleSend = async () => {
    if (!input.trim() || loading) {
      return;
    }

    if (!me?.authenticated) {
      setShowLogin(true);
      return;
    }

    setLoading(true);

    let chatId = currentChatId;

    if (!chatId) {
      const response = await fetch("/api/chats", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: input.slice(0, 20) || "新建对话",
        }),
      });

      if (!response.ok) {
        setLoading(false);
        return;
      }

      const data = (await response.json()) as { chat: ChatItem };
      chatId = data.chat.id;
      setCurrentChatId(chatId);
      setChats((prev) => [data.chat, ...prev]);
    }

    const userMessage: Message = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: input,
      model,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");

    void fetch(`/api/chats/${chatId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        role: "user",
        content: userMessage.content,
        model,
      }),
    });

    if (model === "agent") {
      const response = await fetch("/api/agent/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chat_id: chatId,
          model,
          messages: [...messages, userMessage].map((item) => ({
            role: item.role,
            content: item.content,
          })),
        }),
      });

      if (!response.body) {
        setLoading(false);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let assistantContent = "";

      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: "",
        model,
      };

      setMessages((prev) => [...prev, assistantMessage]);

      const readStream = async () => {
        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            break;
          }

          const chunk = decoder.decode(value, { stream: true });
          assistantContent += chunk;

          setMessages((prev) =>
            prev.map((item) =>
              item.id === assistantMessage.id
                ? { ...item, content: assistantContent }
                : item,
            ),
          );
        }

        setLoading(false);
      };

      void readStream();
    } else {
      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: "这里可以调用大模型 SDK 返回结果。",
        model,
      };

      setMessages((prev) => [...prev, assistantMessage]);
      setLoading(false);
    }
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLInputElement> = (
    event,
  ) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  };

  const handleSelectChat = (id: string) => {
    setCurrentChatId(id);
  };

  return (
    <div className="flex h-screen bg-zinc-50">
      <AuthDialogs
        openLogin={showLogin}
        openRegister={showRegister}
        onCloseLogin={() => setShowLogin(false)}
        onCloseRegister={() => setShowRegister(false)}
        onSwitchToRegister={() => {
          setShowLogin(false);
          setShowRegister(true);
        }}
        onSwitchToLogin={() => {
          setShowRegister(false);
          setShowLogin(true);
        }}
        onAuthed={() => {
          void fetch("/api/auth/me")
            .then(async (response) => response.json())
            .then((data) => {
              setMe(data as Me);
            });
        }}
      />
      <aside className="flex h-full w-72 flex-col border-r bg-white">
        <div className="flex items-center justify-between px-4 py-3">
          <span className="text-lg font-semibold">AI Bot</span>
          <Button type="button" size="sm" onClick={handleNewChat}>
            新建对话
          </Button>
        </div>
        <Separator />
        <ScrollArea className="flex-1 px-2 py-2">
          {chats.map((chat) => (
            <button
              key={chat.id}
              type="button"
              className={`mb-1 w-full rounded px-3 py-2 text-left text-sm transition-colors ${chat.id === currentChatId
                ? "bg-zinc-900 text-white"
                : "hover:bg-zinc-100"
                }`}
              onClick={() => handleSelectChat(chat.id)}
            >
              {chat.title}
            </button>
          ))}
          {chats.length === 0 && (
            <p className="px-3 py-2 text-xs text-zinc-500">
              暂无历史会话，点击右上角「新建对话」开始聊天。
            </p>
          )}
        </ScrollArea>
        <Separator />
        <div className="flex flex-col gap-2 px-4 py-3 text-sm">
          {me?.authenticated ? (
            <>
              <div className="text-xs text-zinc-600">
                当前用户：
                <span className="font-medium">
                  {me.user.nickname}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  void fetch("/api/auth/logout", {
                    method: "POST",
                  }).finally(() => {
                    setMe({ authenticated: false });
                    setChats([]);
                    setCurrentChatId(null);
                    setMessages([]);
                  });
                }}
              >
                退出登录
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setShowLogin(true);
                  setShowRegister(false);
                }}
              >
                登录
              </Button>
              <button
                type="button"
                className="self-start text-xs text-blue-600 hover:underline"
                onClick={() => {
                  setShowRegister(true);
                  setShowLogin(false);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setShowRegister(true);
                    setShowLogin(false);
                  }
                }}
              >
                还没有账号？快速注册
              </button>
            </>
          )}
        </div>
      </aside>

      <main className="flex h-full flex-1 flex-col">
        <header className="flex items-center justify-between border-b bg-white px-6 py-3">
          <div className="flex flex-col">
            <span className="text-sm font-medium">
              {currentChatTitle}
            </span>
            <span className="text-xs text-zinc-500">
              选择左侧历史会话，或在下方输入开始新对话。
            </span>
          </div>
        </header>

        <section className="flex flex-1 flex-col px-6 py-4 overflow-hidden">
          <div className="flex-1 min-h-0">
            <ScrollArea className="h-full rounded-md border bg-white px-4 py-3">
              {messages.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-zinc-500">
                  {currentChatId
                    ? "此会话暂时没有消息，开始提问吧。"
                    : "欢迎使用 AI Bot，在下方输入你的问题开始新对话。"}
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${message.role === "user"
                        ? "justify-end"
                        : "justify-start"
                        }`}
                    >
                      <div
                        className={`max-w-[70%] rounded-lg px-3 py-2 text-sm ${message.role === "user"
                          ? "bg-zinc-900 text-white"
                          : "bg-zinc-100"
                          }`}
                      >
                        {message.role === "assistant" ? (
                          <div className="prose prose-sm max-w-none prose-invert prose-p:my-1 prose-pre:my-2">
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              rehypePlugins={[rehypeHighlight]}
                            >
                              {message.content}
                            </ReactMarkdown>
                          </div>
                        ) : (
                          <span>{message.content}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </div>

          <div className="mt-4 flex flex-col gap-2 rounded-md border bg-white px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500">
                  模式：
                </span>
                <Select
                  value={model}
                  onValueChange={(value) => setModel(value)}
                >
                  <SelectTrigger className="h-8 w-32 text-xs">
                    <SelectValue placeholder="选择模型" />
                  </SelectTrigger>
                  <SelectContent>
                    {agentModels.map((item) => (
                      <SelectItem
                        key={item.value}
                        value={item.value}
                        className="text-xs"
                      >
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-end gap-2">
              <Textarea
                placeholder="输入你的问题，回车发送，Shift + 回车换行…"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                disabled={loading}
                className="min-h-[44px] max-h-40 resize-none"
              />
              <Button
                type="button"
                onClick={() => {
                  void handleSend();
                }}
                disabled={loading}
              >
                {loading ? "发送中…" : "发送"}
              </Button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};


