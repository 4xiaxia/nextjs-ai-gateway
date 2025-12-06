/**
 * 主题管理系统
 * 
 * 提供彩色主题和默认主题的切换功能
 * 彩色主题使用蓝色/紫色系，具有立体感和现代感
 */

/**
 * 主题类型
 */
export type Theme = "default" | "colorful";

/**
 * 应用彩色主题
 * 在 <html> 或 <body> 元素上添加 'theme-colorful' 类名
 */
export function applyColorfulTheme() {
  if (typeof document !== "undefined") {
    document.documentElement.classList.add("theme-colorful");
    // 保存到 localStorage
    localStorage.setItem("theme", "colorful");
  }
}

/**
 * 移除彩色主题，恢复默认主题
 */
export function removeColorfulTheme() {
  if (typeof document !== "undefined") {
    document.documentElement.classList.remove("theme-colorful");
    // 保存到 localStorage
    localStorage.setItem("theme", "default");
  }
}

/**
 * 切换主题
 */
export function toggleTheme() {
  if (typeof document !== "undefined") {
    const isColorful = document.documentElement.classList.contains("theme-colorful");
    if (isColorful) {
      removeColorfulTheme();
    } else {
      applyColorfulTheme();
    }
    return !isColorful;
  }
  return false;
}

/**
 * 获取当前主题
 */
export function getCurrentTheme(): Theme {
  if (typeof document !== "undefined") {
    return document.documentElement.classList.contains("theme-colorful")
      ? "colorful"
      : "default";
  }
  return "default";
}

/**
 * 初始化主题（从 localStorage 读取）
 */
export function initTheme() {
  if (typeof document !== "undefined") {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "colorful") {
      applyColorfulTheme();
    } else {
      removeColorfulTheme();
    }
  }
}

