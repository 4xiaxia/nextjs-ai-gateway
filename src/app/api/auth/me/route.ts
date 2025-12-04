import { getCurrentUser } from "@/lib/auth";

export const GET = async () => {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ authenticated: false });
  }

  const nickname =
    user.nickname ??
    user.email.split("@")[0];

  return Response.json({
    authenticated: true,
    user: {
      id: user.id,
      email: user.email,
      nickname,
    },
  });
};


