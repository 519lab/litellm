import type { ThemeConfig } from "antd";

type AntdToken = NonNullable<ThemeConfig["token"]>;

const shared: AntdToken = {
  fontFamily: "var(--font-inter), ui-sans-serif, system-ui, sans-serif",
  fontFamilyCode: "var(--font-jetbrains-mono), ui-monospace, monospace",
  borderRadius: 8,
};

const light: AntdToken = {
  ...shared,
  colorPrimary: "#6a4bff",
  colorLink: "#6a4bff",
  colorInfo: "#0b6fa3",
  colorSuccess: "#0a7d54",
  colorWarning: "#9a5f00",
  colorError: "#e0244a",
  colorBgLayout: "#f5f4ff",
  colorBgContainer: "#ffffff",
  colorBgElevated: "#ffffff",
  colorBorder: "#d9d6ef",
  colorBorderSecondary: "#e4e2f5",
  colorText: "#12122a",
  colorTextSecondary: "#55527a",
};

const dark: AntdToken = {
  ...shared,
  colorPrimary: "#6d4aff",
  colorLink: "#a594ff",
  colorInfo: "#38bdf8",
  colorSuccess: "#2bffa8",
  colorWarning: "#ffb020",
  colorError: "#ff4d6d",
  colorBgLayout: "#07080d",
  colorBgContainer: "#10121c",
  colorBgElevated: "#141625",
  colorBorder: "rgba(148, 163, 255, 0.2)",
  colorBorderSecondary: "rgba(148, 163, 255, 0.12)",
  colorText: "#eef0ff",
  colorTextSecondary: "#8f94b8",
};

export const antdTokens = (scheme: "light" | "dark"): AntdToken => (scheme === "dark" ? dark : light);
