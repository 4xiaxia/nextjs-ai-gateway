"use client";

import { useEffect } from "react";
import { applyColorfulTheme } from "@/lib/theme";

/**
 * 主题初始化组件
 * 在页面加载时直接应用彩色主题
 */
export const ThemeInit = () => {
  useEffect(() => {
    // 直接应用彩色主题
    applyColorfulTheme();
  }, []);

  return null;
};

