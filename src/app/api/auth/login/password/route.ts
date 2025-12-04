import type { NextRequest } from "next/server";
import { z } from "zod";
import { loginWithPassword } from "@/lib/auth";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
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

  const result = await loginWithPassword(parsed.data);

  if (!result.success) {
    return Response.json(
      { success: false, message: result.message },
      { status: 400 },
    );
  }

  return Response.json({ success: true });
};


