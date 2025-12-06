"use client";

import { useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const emailSchema = z.string().email();

type Props = {
  openLogin: boolean;
  openRegister: boolean;
  onCloseLogin: () => void;
  onCloseRegister: () => void;
  /** 登录弹窗中“还没有账号？快速注册”点击时触发 */
  onSwitchToRegister?: () => void;
  /** 注册弹窗中“已有账号？快速登录”点击时触发 */
  onSwitchToLogin?: () => void;
  onAuthed: () => void;
};

export const AuthDialogs = ({
  openLogin,
  openRegister,
  onCloseLogin,
  onCloseRegister,
  onSwitchToRegister,
  onSwitchToLogin,
  onAuthed,
}: Props) => {
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginCode, setLoginCode] = useState("");
  const [loginTab, setLoginTab] = useState<"password" | "code">(
    "password",
  );
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerCode, setRegisterCode] = useState("");
  const [registerNickname, setRegisterNickname] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [registerCodeSent, setRegisterCodeSent] = useState(false);
  const [loginCodeSent, setLoginCodeSent] = useState(false);

  const handleLogin = async () => {
    setMessage(null);

    if (!emailSchema.safeParse(loginEmail).success) {
      setMessage("请输入正确的邮箱地址");
      return;
    }

    setLoading(true);

    try {
      const endpoint =
        loginTab === "password"
          ? "/api/auth/login/password"
          : "/api/auth/login/code/verify";

      const body =
        loginTab === "password"
          ? {
            email: loginEmail,
            password: loginPassword,
          }
          : {
            email: loginEmail,
            code: loginCode,
          };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = (await response.json()) as {
        success?: boolean;
        message?: string;
      };

      if (!response.ok || !data.success) {
        setMessage(data.message ?? "登录失败");
        return;
      }

      onAuthed();
      onCloseLogin();
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSendCode = async () => {
    setMessage(null);

    if (!emailSchema.safeParse(registerEmail).success) {
      setMessage("请输入正确的邮箱地址");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/login/code/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: registerEmail }),
      });

      const data = (await response.json()) as {
        success?: boolean;
        code?: string;
        message?: string;
      };

      if (!response.ok || !data.success) {
        setMessage(data.message ?? "发送验证码失败");
        return;
      }

      setRegisterCodeSent(true);
      setRegisterCode(data.code ?? "");
      setMessage("验证码已发送（开发环境直接返回在输入框中）");
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSendCode = async () => {
    setMessage(null);

    if (!emailSchema.safeParse(loginEmail).success) {
      setMessage("请输入正确的邮箱地址");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/login/code/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail }),
      });

      const data = (await response.json()) as {
        success?: boolean;
        code?: string;
        message?: string;
      };

      if (!response.ok || !data.success) {
        setMessage(data.message ?? "发送验证码失败");
        return;
      }

      setLoginCodeSent(true);
      setLoginCode(data.code ?? "");
      setMessage("验证码已发送（开发环境直接返回在输入框中）");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    setMessage(null);

    if (!emailSchema.safeParse(registerEmail).success) {
      setMessage("请输入正确的邮箱地址");
      return;
    }

    if (!registerPassword) {
      setMessage("请输入密码");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: registerEmail,
          password: registerPassword,
          nickname: registerNickname || undefined,
        }),
      });

      const data = (await response.json()) as {
        success?: boolean;
        message?: string;
      };

      if (!response.ok || !data.success) {
        setMessage(data.message ?? "注册失败");
        return;
      }

      onAuthed();
      onCloseRegister();
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {openLogin ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-lg card">
            <h2 className="mb-4 text-lg font-semibold">登录</h2>
            <div className="mb-3 flex gap-2 text-xs">
              <button
                type="button"
                className={`rounded px-2 py-1 transition-all ${
                  loginTab === "password"
                    ? "bg-zinc-900 text-white btn-primary"
                    : "bg-zinc-100"
                }`}
                onClick={() => setLoginTab("password")}
              >
                邮箱 + 密码
              </button>
              <button
                type="button"
                className={`rounded px-2 py-1 transition-all ${
                  loginTab === "code"
                    ? "bg-zinc-900 text-white btn-primary"
                    : "bg-zinc-100"
                }`}
                onClick={() => setLoginTab("code")}
              >
                邮箱 + 验证码
              </button>
            </div>
            <div className="mb-3 space-y-2">
              <label className="block text-xs text-zinc-600">
                邮箱
              </label>
              <Input
                type="email"
                autoComplete="email"
                value={loginEmail}
                onChange={(event) =>
                  setLoginEmail(event.target.value)
                }
              />
            </div>
            {loginTab === "password" ? (
              <div className="mb-3 space-y-2">
                <label className="block text-xs text-zinc-600">
                  密码
                </label>
                <Input
                  type="password"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(event) =>
                    setLoginPassword(event.target.value)
                  }
                />
              </div>
            ) : (
              <div className="mb-3 space-y-2">
                <label className="block text-xs text-zinc-600">
                  验证码
                </label>
                <div className="flex gap-2">
                  <Input
                    value={loginCode}
                    onChange={(event) =>
                      setLoginCode(event.target.value)
                    }
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={loading}
                    onClick={() => {
                      void handleLoginSendCode();
                    }}
                  >
                    {loginCodeSent ? "重新发送" : "发送验证码"}
                  </Button>
                </div>
              </div>
            )}
            {message ? (
              <p className="mb-3 text-xs text-red-500">{message}</p>
            ) : null}
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                className="self-start text-xs text-blue-600 hover:underline transition-all"
                onClick={() => {
                  onCloseLogin();
                  onSwitchToRegister?.();
                }}
              >
                还没有账号？快速注册
              </button>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onCloseLogin}
                >
                  取消
                </Button>
                <Button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    void handleLogin();
                  }}
                  className="btn-primary"
                >
                  登录
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {openRegister ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-lg card">
            <h2 className="mb-4 text-lg font-semibold">注册</h2>
            <div className="mb-3 space-y-2">
              <label className="block text-xs text-zinc-600">
                邮箱
              </label>
              <Input
                type="email"
                autoComplete="email"
                value={registerEmail}
                onChange={(event) =>
                  setRegisterEmail(event.target.value)
                }
              />
            </div>
            <div className="mb-3 space-y-2">
              <label className="block text-xs text-zinc-600">
                密码
              </label>
              <Input
                type="password"
                autoComplete="new-password"
                value={registerPassword}
                onChange={(event) =>
                  setRegisterPassword(event.target.value)
                }
              />
            </div>
            <div className="mb-3 space-y-2">
              <label className="block text-xs text-zinc-600">
                昵称（可选）
              </label>
              <Input
                value={registerNickname}
                onChange={(event) =>
                  setRegisterNickname(event.target.value)
                }
              />
            </div>
            <div className="mb-3 space-y-2">
              <label className="block text-xs text-zinc-600">
                验证码（当前仅作展示）
              </label>
              <div className="flex gap-2">
                <Input
                  value={registerCode}
                  onChange={(event) =>
                    setRegisterCode(event.target.value)
                  }
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  onClick={() => {
                    void handleRegisterSendCode();
                  }}
                >
                  {registerCodeSent ? "重新发送" : "发送验证码"}
                </Button>
              </div>
            </div>
            {message ? (
              <p className="mb-3 text-xs text-red-500">{message}</p>
            ) : null}
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                className="self-start text-xs text-blue-600 hover:underline transition-all"
                onClick={() => {
                  onCloseRegister();
                  onSwitchToLogin?.();
                }}
              >
                已有账号？快速登录
              </button>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onCloseRegister}
                >
                  取消
                </Button>
                <Button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    void handleRegister();
                  }}
                  className="btn-primary"
                >
                  注册
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
};


