# AI 大模型网关

一个专为 AI 大模型设计的网关系统，让模型开发者能够专注于模型开发，通过简单的配置文件即可将自己的模型快速对接上线。

## 项目简介

本项目是一个 AI 大模型网关平台，提供统一的接口管理和用户交互界面。模型开发者无需关心前端界面、用户管理、会话管理等复杂功能，只需专注于模型本身的开发，然后通过配置文件即可将模型接入网关系统。

### 核心特性

- 🚀 **快速接入**：通过配置文件即可对接模型，无需修改核心代码
- 🎨 **现代化 UI**：提供完整的聊天界面，支持流式传输、消息历史等功能
- 👥 **用户系统**：内置用户注册、登录、会话管理
- 💾 **数据持久化**：使用 SQLite 数据库存储会话和消息历史
- 🔄 **流式传输**：支持流式响应，提供良好的用户体验
- 🎯 **专注开发**：开发者只需关注模型逻辑，其他功能开箱即用

## 技术栈

- **框架**：Next.js 16
- **数据库**：SQLite + Prisma ORM
- **UI 组件**：Radix UI + Tailwind CSS
- **认证**：基于 Session 的认证系统
- **流式传输**：支持 Server-Sent Events (SSE)

## 环境要求

- **Node.js**: v22.20.0 或更高版本
- **npm**: 随 Node.js 一起安装

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 初始化数据库

使用 Prisma 初始化数据库并生成客户端：

```bash
# 运行数据库迁移
npx prisma migrate dev --name init

# 生成 Prisma 客户端
npx prisma generate
```

### 3. 启动开发服务器

```bash
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000) 查看应用。

## 项目结构

```
next-ai-gateway/
├── src/
│   ├── app/              # Next.js App Router
│   │   ├── api/          # API 路由
│   │   │   ├── agent/    # 模型代理接口
│   │   │   ├── auth/     # 认证相关接口
│   │   │   └── chats/    # 会话管理接口
│   │   └── page.tsx      # 主页面
│   ├── components/       # React 组件
│   │   ├── chat/         # 聊天相关组件
│   │   ├── auth/         # 认证相关组件
│   │   └── ui/           # UI 基础组件
│   └── lib/              # 工具函数
│       ├── auth.ts       # 认证逻辑
│       ├── prisma.ts     # Prisma 客户端
│       └── theme.ts      # 主题管理
├── prisma/
│   ├── schema.prisma     # 数据库模型定义
│   └── migrations/       # 数据库迁移文件
└── public/               # 静态资源
```

## 模型对接

模型开发者可以通过配置文件将自己的模型接入系统。详细的对接文档请参考项目文档（待补充）。

## 开发说明

### 数据库管理

```bash
# 查看数据库
npx prisma studio

# 创建新的迁移
npx prisma migrate dev --name your_migration_name

# 重置数据库（开发环境）
npx prisma migrate reset
```

### 环境变量

项目使用环境变量管理配置，请创建 `.env` 文件并配置模型信息。

#### 模型配置

在 `.env` 文件中添加 `MODELS` 配置，格式如下：

```env
# 格式：MODELS=type:name:label:url:key,type:name:label:url:key,...
# type: agent 或 model（类别）
# name: 模型名称（用于标识）
# label: 显示名称（在界面上显示）
# url: 模型服务的 URL 地址
# key: API 密钥，如果没有则写 null

# 示例配置
MODELS=agent:my-agent:我的智能体:http://127.0.0.1:5000/api/agent/chat:null,model:gpt-4:GPT-4:https://api.openai.com/v1/chat/completions:sk-xxx

# 默认配置（如果未设置 MODELS）
# MODELS=agent:agent:智能体:http://127.0.0.1:5000/api/agent/chat:null
```

**配置说明：**
- 多个模型用逗号 `,` 分隔
- 每个模型的配置用冒号 `:` 分隔
- `key` 如果不需要认证，写 `null`
- 如果配置了 `key`，会在请求头中添加 `Authorization: Bearer {key}`

## 许可证

MIT License
