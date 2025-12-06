"use client";

import { startTransition, useEffect, useMemo, useRef, useState } from "react";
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

type ModelConfig = {
  value: string;
  label: string;
  type: string;
  url: string;
  key: string | null;
};

export const ChatPage = () => {
  const [me, setMe] = useState<Me>(null);
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [models, setModels] = useState<ModelConfig[]>([]);
  const [model, setModel] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  // 用于存储当前正在生成的内容，以便在切换时保存
  const streamingContentRef = useRef<{
    content: string;
    chatId: string;
    model: string | null;
  } | null>(null);
  // 用于引用消息容器的底部，实现自动滚动
  const messagesEndRef = useRef<HTMLDivElement>(null);
  // 标记是否需要滚动到底部（仅在发送用户消息时设置为 true）
  const shouldScrollRef = useRef(false);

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
    const fetchModels = async () => {
      try {
        const response = await fetch("/api/models");
        const data = (await response.json()) as { models: ModelConfig[] };
        setModels(data.models);
        if (data.models.length > 0 && !model) {
          setModel(data.models[0].value);
        }
      } catch (error) {
        console.error("Failed to fetch models:", error);
      }
    };

    void fetchModels();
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
      // 加载历史消息后，滚动到底部以显示最新消息
      shouldScrollRef.current = true;
    };

    void fetchMessages();
  }, [currentChatId, me?.authenticated]);

  // 当消息更新时，仅在发送用户消息时自动滚动到底部
  useEffect(() => {
    if (shouldScrollRef.current && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
      shouldScrollRef.current = false; // 滚动后重置标记
    }
  }, [messages]);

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
          title: input.trim().slice(0, 15) || "新建对话",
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

    const isFirstMessage = messages.length === 0;
    const messageContent = input.trim();
    // 标记需要滚动到底部（仅在发送用户消息时）
    shouldScrollRef.current = true;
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
    }).then(() => {
      // 如果是第一个消息，更新 chat 的 title
      if (isFirstMessage && chatId) {
        const newTitle = messageContent.slice(0, 15) || "新建对话";
        setChats((prev) =>
          prev.map((chat) =>
            chat.id === chatId ? { ...chat, title: newTitle } : chat,
          ),
        );
      }
    });

    if (model) {
      // 创建新的 AbortController
      const abortController = new AbortController();
      abortControllerRef.current = abortController;
      setStreaming(true);

      try {
        // 调用后端 API，后端会根据模型配置转发请求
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
          signal: abortController.signal,
        });

        // 检查响应状态，如果不是成功状态，显示错误消息
        if (!response.ok) {
          const errorMessage: Message = {
            id: `assistant-${Date.now()}`,
            role: "assistant",
            content: "对不起，系统繁忙，无法回答您的问题",
            model,
          };
          setMessages((prev) => [...prev, errorMessage]);
          setLoading(false);
          setStreaming(false);
          abortControllerRef.current = null;
          return;
        }

        if (!response.body) {
          const errorMessage: Message = {
            id: `assistant-${Date.now()}`,
            role: "assistant",
            content: "对不起，系统繁忙，无法回答您的问题",
            model,
          };
          setMessages((prev) => [...prev, errorMessage]);
          setLoading(false);
          setStreaming(false);
          abortControllerRef.current = null;
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let assistantContent = "";

        // 初始化 streamingContentRef
        streamingContentRef.current = {
          content: "",
          chatId,
          model: model || null,
        };

        const assistantMessage: Message = {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: "",
          model,
        };

        setMessages((prev) => [...prev, assistantMessage]);

        const readStream = async () => {
          try {
            while (true) {
              const { done, value } = await reader.read();

              if (done) {
                if (assistantContent && chatId && !abortController.signal.aborted) {
                  await fetch(`/api/chats/${chatId}/messages`, {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      role: "assistant",
                      content: assistantContent,
                      model,
                    }),
                  });
                }
                break;
              }

              const chunk = decoder.decode(value, { stream: true });
              assistantContent += chunk;

              // 更新 streamingContentRef
              if (streamingContentRef.current) {
                streamingContentRef.current.content = assistantContent;
              }

              setMessages((prev) =>
                prev.map((item) =>
                  item.id === assistantMessage.id
                    ? { ...item, content: assistantContent }
                    : item,
                ),
              );
            }
          } catch (error) {
            if (error instanceof Error && error.name === "AbortError") {
              // 用户主动中断，保存已接收的内容
              if (assistantContent && chatId) {
                await fetch(`/api/chats/${chatId}/messages`, {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({
                    role: "assistant",
                    content: assistantContent,
                    model,
                  }),
                });
              }
            } else {
              // 其他错误，显示友好错误消息
              setMessages((prev) =>
                prev.map((item) =>
                  item.id === assistantMessage.id
                    ? { ...item, content: "对不起，系统繁忙，无法回答您的问题" }
                    : item,
                ),
              );
            }
          } finally {
            setLoading(false);
            setStreaming(false);
            abortControllerRef.current = null;
            streamingContentRef.current = null;
          }
        };

        void readStream();
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          // 请求被中断
          setLoading(false);
          setStreaming(false);
          abortControllerRef.current = null;
        } else {
          // 其他错误，显示友好错误消息
          const errorMessage: Message = {
            id: `assistant-${Date.now()}`,
            role: "assistant",
            content: "对不起，系统繁忙，无法回答您的问题",
            model,
          };
          setMessages((prev) => [...prev, errorMessage]);
          setLoading(false);
          setStreaming(false);
          abortControllerRef.current = null;
        }
      }
    } else {
      // 如果没有找到模型配置，提示错误
      setLoading(false);
      alert("模型配置不存在，请检查 .env 文件中的 MODELS 配置");
    }
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLTextAreaElement> = (
    event,
  ) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  };

  const handleSelectChat = async (id: string) => {
    // 如果当前有内容正在生成，先中断并等待保存完成
    if (streaming && abortControllerRef.current) {
      // 中断当前流（readStream 的 catch 块会自动保存内容）
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      
      // 等待 readStream 的 catch 块完成保存
      // 给足够的时间让保存操作完成（通常很快，但网络可能有延迟）
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    
    // 切换对话框
    setCurrentChatId(id);
  };

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setStreaming(false);
      setLoading(false);
      streamingContentRef.current = null;
    }
  };

  const handleDeleteChat = async (id: string) => {
    if (!me?.authenticated) {
      setShowLogin(true);
      return;
    }

    await fetch(`/api/chats/${id}`, {
      method: "DELETE",
    });

    setChats((prev) => prev.filter((chat) => chat.id !== id));

    if (currentChatId === id) {
      setCurrentChatId(null);
      setMessages([]);
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-zinc-50">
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
      <aside className="flex h-full w-72 min-w-72 flex-shrink-0 flex-col border-r bg-white sidebar-container">
        <div className="flex items-center justify-between px-4 py-3">
          <span className="text-lg font-semibold">智能百科</span>
          <Button type="button" size="sm" onClick={handleNewChat} className="btn-primary">
            新建对话
          </Button>
        </div>
        <Separator />
        <ScrollArea className="flex-1 px-2 py-2">
          {chats.map((chat) => (
            <div
              key={chat.id}
              className="mb-1 flex items-center gap-2 rounded px-1 py-1 transition-colors hover:bg-zinc-100"
            >
              <button
                type="button"
                className={`flex-1 rounded px-2 py-2 text-left text-sm transition-all ${
                  chat.id === currentChatId
                    ? "bg-zinc-900 text-white sidebar-item-active"
                    : "hover:bg-zinc-200"
                }`}
                onClick={() => handleSelectChat(chat.id)}
              >
                {chat.title}
              </button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={(event) => {
                  event.stopPropagation();
                  void handleDeleteChat(chat.id);
                }}
                aria-label="删除会话"
                className="btn-destructive"
              >
                ×
              </Button>
            </div>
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

      <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {!currentChatId || messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 py-4 animate-in fade-in duration-300">
            <div className="w-full max-w-2xl space-y-6">
              <h1 className="text-center text-2xl font-medium text-zinc-900">
                请问有什么可以帮助您
              </h1>
              <div className="flex flex-col gap-3 rounded-lg border bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-500">
                      模型：
                    </span>
                    <Select
                      value={model}
                      onValueChange={(value) => setModel(value)}
                    >
                      <SelectTrigger className="h-8 w-32 text-xs">
                        <SelectValue placeholder="选择模型" />
                      </SelectTrigger>
                      <SelectContent>
                        {models.map((item) => (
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
                    className="min-h-[120px] max-h-60 resize-none text-base"
                  />
                  <Button
                    type="button"
                    onClick={() => {
                      if (streaming) {
                        handleStop();
                      } else {
                        void handleSend();
                      }
                    }}
                    disabled={loading && !streaming}
                    className="btn-primary"
                  >
                    {streaming ? "停止" : loading ? "发送中…" : "发送"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-1 flex-col animate-in fade-in duration-300">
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
              <div className="flex-1 min-h-0 min-w-0 w-full">
                <ScrollArea className="h-full w-full rounded-md border bg-white px-4 py-3">
                  <div className="flex flex-col gap-4 w-full">
                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex w-full transition-all duration-300 ease-in-out ${message.role === "user"
                          ? "justify-end"
                          : "justify-start"
                          }`}
                      >
                        <div
                          className={`rounded-lg px-3 py-2 text-sm break-words ${
                            message.role === "user"
                              ? "bg-zinc-900 text-white message-user"
                              : "bg-zinc-100 message-assistant"
                          }`}
                          style={{ maxWidth: '65%', wordBreak: 'break-word', overflowWrap: 'anywhere' }}
                        >
                          {message.role === "assistant" ? (
                            <div className="prose prose-sm prose-invert prose-p:my-1 prose-pre:my-2 break-words overflow-wrap-anywhere" style={{ maxWidth: '100%', wordBreak: 'break-word' }}>
                              <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                rehypePlugins={[rehypeHighlight]}
                              >
                                {message.content}
                              </ReactMarkdown>
                            </div>
                          ) : (
                            <span className="break-words overflow-wrap-anywhere whitespace-pre-wrap">{message.content}</span>
                          )}
                        </div>
                      </div>
                    ))}
                    {/* 当正在等待回答时，预留空间显示第一行回答内容 */}
                    {streaming && (
                      <div className="h-48 flex-shrink-0" style={{ minHeight: '192px' }} aria-hidden="true" />
                    )}
                    {/* 用于自动滚动到底部的锚点 */}
                    <div ref={messagesEndRef} />
                  </div>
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
                        {models.map((item) => (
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
                      if (streaming) {
                        handleStop();
                      } else {
                        void handleSend();
                      }
                    }}
                    disabled={loading && !streaming}
                    className="btn-primary"
                  >
                    {streaming ? "停止" : loading ? "发送中…" : "发送"}
                  </Button>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};


