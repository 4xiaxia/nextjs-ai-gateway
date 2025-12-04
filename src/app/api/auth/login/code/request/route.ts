import type { NextRequest } from "next/server";
import { z } from "zod";
import { createVerificationCode } from "@/lib/auth";

const bodySchema = z.object({
  email: z.string().email(),
});

export const POST = async (request: NextRequest) => {
  const data = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(data);

  if (!parsed.success) {
    return Response.json(
      { success: false, message: "参数不合法" },
      { status: 400 },
    );
  }

  const code = await createVerificationCode(parsed.data.email);

  // 在实际生产环境，这里应该发送邮件。
  // 为方便开发，直接返回验证码。

  return Response.json({ success: true, code });
};


