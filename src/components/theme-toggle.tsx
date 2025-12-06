"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  applyColorfulTheme,
  getCurrentTheme,
  initTheme,
  removeColorfulTheme,
  toggleTheme,
  type Theme,
} from "@/lib/theme";

/**
 * 主题切换按钮组件
 * 提供一键切换主题的功能
 */
export const ThemeToggle = () => {
  const [theme, setTheme] = useState<Theme>("default");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // 初始化主题
    initTheme();
    setTheme(getCurrentTheme());
    setMounted(true);
  }, []);

  const handleToggle = () => {
    const newTheme = toggleTheme();
    setTheme(newTheme ? "colorful" : "default");
  };

  // 避免 hydration 不匹配
  if (!mounted) {
    return null;
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleToggle}
      className="theme-toggle-btn"
      title={theme === "colorful" ? "切换到默认主题" : "切换到彩色主题"}
    >
      {theme === "colorful" ? "🎨 默认" : "🌈 彩色"}
    </Button>
  );
};

