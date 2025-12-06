import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export const DELETE = async (
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) => {
  const { id } = await context.params;
  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ message: "未登录" }, { status: 401 });
  }

  const chat = await prisma.chat.findFirst({
    where: {
      id,
      userId: user.id,
    },
  });

  if (!chat) {
    return Response.json({ message: "会话不存在" }, { status: 404 });
  }

  await prisma.message.deleteMany({ where: { chatId: id } });
  await prisma.chat.delete({ where: { id } });

  return Response.json({ message: "删除成功" });
};


