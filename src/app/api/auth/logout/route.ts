import { clearSession } from "@/lib/auth";

export const POST = async () => {
  await clearSession();
  return Response.json({ success: true });
};


