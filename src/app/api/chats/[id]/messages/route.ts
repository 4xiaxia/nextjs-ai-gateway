import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const createMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1),
  model: z.string().optional(),
});

export const GET = async (
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) => {
  const { id } = await context.params;
  const user = await getCurrentUser();

  if (!user) {
    return Response.json(
      { message: "未登录" },
      { status: 401 },
    );
  }

  const chat = await prisma.chat.findFirst({
    where: {
      id,
      userId: user.id,
    },
  });

  if (!chat) {
    return Response.json(
      { message: "会话不存在" },
      { status: 404 },
    );
  }

  const messages = await prisma.message.findMany({
    where: { chatId: id },
    orderBy: { createdAt: "asc" },
  });

  return Response.json({ messages });
};

export const POST = async (
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) => {
  const { id } = await context.params;
  const user = await getCurrentUser();

  if (!user) {
    return Response.json(
      { message: "未登录" },
      { status: 401 },
    );
  }

  const chat = await prisma.chat.findFirst({
    where: {
      id,
      userId: user.id,
    },
  });

  if (!chat) {
    return Response.json(
      { message: "会话不存在" },
      { status: 404 },
    );
  }

  const data = await request.json().catch(() => null);
  const parsed = createMessageSchema.safeParse(data);

  if (!parsed.success) {
    return Response.json(
      { message: "参数不合法" },
      { status: 400 },
    );
  }

  // 检查是否是第一个消息
  const existingMessagesCount = await prisma.message.count({
    where: { chatId: id },
  });

  const message = await prisma.message.create({
    data: {
      chatId: id,
      role: parsed.data.role,
      content: parsed.data.content,
      model: parsed.data.model,
    },
  });

  // 如果是第一个消息且是用户消息，更新 chat 的 title
  const updateData: { updatedAt: Date; title?: string } = {
    updatedAt: new Date(),
  };

  if (existingMessagesCount === 0 && parsed.data.role === "user") {
    const title = parsed.data.content.trim().slice(0, 15) || "新建对话";
    updateData.title = title;
  }

  await prisma.chat.update({
    where: { id },
    data: updateData,
  });

  return Response.json({ message });
};


