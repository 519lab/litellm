import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type ViewMode = "table" | "chart";

interface ViewModeTabsProps {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
}

export function ViewModeTabs({ value, onChange }: ViewModeTabsProps) {
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next === "chart" ? "chart" : "table")}>
      <TabsList>
        <TabsTrigger value="table">Table View</TabsTrigger>
        <TabsTrigger value="chart">Chart View</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
