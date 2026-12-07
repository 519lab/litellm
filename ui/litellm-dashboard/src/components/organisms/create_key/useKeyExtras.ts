import { useState } from "react";
import { RouterSettingsAccordionValue } from "../../common_components/RouterSettingsAccordion";
import { BudgetWindowEntry } from "../../key_team_helpers/BudgetWindowsEditor";
import { TagRateLimitEntry } from "../../key_team_helpers/TagRateLimitEditor";
import { LoggingSetting } from "./types";

export interface KeyExtras {
  readonly loggingSettings: LoggingSetting[];
  readonly setLoggingSettings: (settings: LoggingSetting[]) => void;
  readonly disabledCallbacks: string[];
  readonly setDisabledCallbacks: (callbacks: string[]) => void;
  readonly modelAliases: Record<string, string>;
  readonly setModelAliases: (aliases: Record<string, string>) => void;
  readonly autoRotationEnabled: boolean;
  readonly setAutoRotationEnabled: (enabled: boolean) => void;
  readonly rotationInterval: string;
  readonly setRotationInterval: (interval: string) => void;
  readonly routerSettings: RouterSettingsAccordionValue | null;
  readonly setRouterSettings: (settings: RouterSettingsAccordionValue) => void;
  readonly routerSettingsKey: number;
  readonly budgetLimits: BudgetWindowEntry[];
  readonly setBudgetLimits: (limits: BudgetWindowEntry[]) => void;
  readonly tagRateLimits: TagRateLimitEntry[];
  readonly setTagRateLimits: (limits: TagRateLimitEntry[]) => void;
  readonly budgetFallbacks: Record<string, string[]>;
  readonly setBudgetFallbacks: (fallbacks: Record<string, string[]>) => void;
  readonly budgetFallbacksKey: number;
  readonly resetBudgetEditors: () => void;
  readonly resetAll: () => void;
}

export const useKeyExtras = (): KeyExtras => {
  const [loggingSettings, setLoggingSettings] = useState<LoggingSetting[]>([]);
  const [disabledCallbacks, setDisabledCallbacks] = useState<string[]>([]);
  const [modelAliases, setModelAliases] = useState<Record<string, string>>({});
  const [autoRotationEnabled, setAutoRotationEnabled] = useState<boolean>(false);
  const [rotationInterval, setRotationInterval] = useState<string>("30d");
  const [routerSettings, setRouterSettings] = useState<RouterSettingsAccordionValue | null>(null);
  const [routerSettingsKey, setRouterSettingsKey] = useState<number>(0);
  const [budgetLimits, setBudgetLimits] = useState<BudgetWindowEntry[]>([]);
  const [tagRateLimits, setTagRateLimits] = useState<TagRateLimitEntry[]>([]);
  const [budgetFallbacks, setBudgetFallbacks] = useState<Record<string, string[]>>({});
  const [budgetFallbacksKey, setBudgetFallbacksKey] = useState<number>(0);

  const resetBudgetEditors = () => {
    setBudgetLimits([]);
    setTagRateLimits([]);
    setBudgetFallbacks({});
    setBudgetFallbacksKey((k) => k + 1);
  };

  const resetAll = () => {
    setLoggingSettings([]);
    setDisabledCallbacks([]);
    setModelAliases({});
    setAutoRotationEnabled(false);
    setRotationInterval("30d");
    setRouterSettings(null);
    setRouterSettingsKey((prev) => prev + 1);
    resetBudgetEditors();
  };

  return {
    loggingSettings,
    setLoggingSettings,
    disabledCallbacks,
    setDisabledCallbacks,
    modelAliases,
    setModelAliases,
    autoRotationEnabled,
    setAutoRotationEnabled,
    rotationInterval,
    setRotationInterval,
    routerSettings,
    setRouterSettings,
    routerSettingsKey,
    budgetLimits,
    setBudgetLimits,
    tagRateLimits,
    setTagRateLimits,
    budgetFallbacks,
    setBudgetFallbacks,
    budgetFallbacksKey,
    resetBudgetEditors,
    resetAll,
  };
};
