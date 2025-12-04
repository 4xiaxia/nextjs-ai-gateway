import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const createChatSchema = z.object({
  title: z.string().min(1).max(100),
});

export const GET = async () => {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ chats: [] });
  }

  const chats = await prisma.chat.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return Response.json({ chats });
};

export const POST = async (request: NextRequest) => {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json(
      { message: "未登录" },
      { status: 401 },
    );
  }

  const data = await request.json().catch(() => null);
  const parsed = createChatSchema.safeParse(data);

  if (!parsed.success) {
    return Response.json(
      { message: "参数不合法" },
      { status: 400 },
    );
  }

  const chat = await prisma.chat.create({
    data: {
      title: parsed.data.title,
      userId: user.id,
    },
  });

  return Response.json({ chat });
};


