import type { NextRequest } from "next/server";
import { z } from "zod";
import { registerWithEmailAndPassword } from "@/lib/auth";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  nickname: z.string().min(1).max(50).optional(),
});

export const POST = async (request: NextRequest) => {
  try {
    const data = await request.json().catch(() => null);

    const parsed = bodySchema.safeParse(data);

    if (!parsed.success) {
      return Response.json(
        { success: false, message: "参数不合法" },
        { status: 400 },
      );
    }

    const result = await registerWithEmailAndPassword(parsed.data);

    if (!result.success) {
      return Response.json(
        { success: false, message: result.message },
        { status: 400 },
      );
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error("Register error:", error);
    return Response.json(
      { success: false, message: "服务器错误" },
      { status: 500 },
    );
  }
};


