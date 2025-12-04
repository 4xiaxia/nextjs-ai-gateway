import { cookies } from "next/headers";
import * as bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { addMinutes } from "date-fns";
import { prisma } from "./prisma";

const SESSION_COOKIE = "session_token";
const SESSION_TTL_MINUTES = 60 * 24 * 7;
const VERIFICATION_CODE_TTL_MINUTES = 10;

type LoginResult =
  | { success: true }
  | { success: false; message: string };

export const getCurrentUser = async () => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!session) {
    return null;
  }

  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } });
    return null;
  }

  return session.user;
};

export const createSession = async (userId: string) => {
  const token = randomBytes(32).toString("hex");
  const expiresAt = addMinutes(new Date(), SESSION_TTL_MINUTES);

  await prisma.session.create({
    data: {
      userId,
      token,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
};

export const clearSession = async () => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (token) {
    await prisma.session.deleteMany({ where: { token } });
  }

  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });
};

export const hashPassword = (password: string) => {
  const salt = bcrypt.genSaltSync(10);
  return bcrypt.hashSync(password, salt);
};

export const verifyPassword = (password: string, hash: string) =>
  bcrypt.compareSync(password, hash);

export const registerWithEmailAndPassword = async (params: {
  email: string;
  password: string;
  nickname?: string;
}): Promise<LoginResult> => {
  const existing = await prisma.user.findUnique({
    where: { email: params.email },
  });

  if (existing?.passwordHash) {
    return { success: false, message: "账号已存在" };
  }

  const passwordHash = hashPassword(params.password);

  const user = await prisma.user.upsert({
    where: { email: params.email },
    update: {
      passwordHash,
      nickname: params.nickname ?? existing?.nickname,
    },
    create: {
      email: params.email,
      passwordHash,
      nickname: params.nickname,
    },
  });

  await createSession(user.id);

  return { success: true };
};

export const loginWithPassword = async (params: {
  email: string;
  password: string;
}): Promise<LoginResult> => {
  const user = await prisma.user.findUnique({
    where: { email: params.email },
  });

  if (!user?.passwordHash) {
    return { success: false, message: "账号或密码错误" };
  }

  const match = verifyPassword(params.password, user.passwordHash);

  if (!match) {
    return { success: false, message: "账号或密码错误" };
  }

  await createSession(user.id);

  return { success: true };
};

export const createVerificationCode = async (email: string) => {
  const code = randomBytes(3).toString("hex");
  const expiresAt = addMinutes(new Date(), VERIFICATION_CODE_TTL_MINUTES);

  await prisma.verificationCode.create({
    data: {
      email,
      code,
      expiresAt,
    },
  });

  return code;
};

export const verifyCodeLogin = async (params: {
  email: string;
  code: string;
}): Promise<LoginResult> => {
  const now = new Date();
  const record = await prisma.verificationCode.findFirst({
    where: {
      email: params.email,
      code: params.code,
      used: false,
      expiresAt: { gt: now },
    },
  });

  if (!record) {
    return { success: false, message: "验证码无效或已过期" };
  }

  await prisma.verificationCode.update({
    where: { id: record.id },
    data: { used: true },
  });

  let user = await prisma.user.findUnique({
    where: { email: params.email },
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        email: params.email,
      },
    });
  }

  await createSession(user.id);

  return { success: true };
};


