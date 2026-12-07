import { useEffect, useState } from "react";
import { tagListCall } from "@/components/networking";
import type { Tag } from "@/components/tag_management/types";
import type { EntityList } from "../components/EntityUsage/EntityUsage";

export function useTagOptions(accessToken: string | null, startTime: Date | null, endTime: Date | null) {
  const [tags, setTags] = useState<EntityList[]>([]);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    tagListCall(accessToken, startTime, endTime)
      .then((result: Record<string, Tag>) => {
        if (cancelled) return;
        setTags(Object.values(result).map((tag) => ({ label: tag.name, value: tag.name })));
      })
      .catch((error: unknown) => {
        if (!cancelled) console.error("Failed to fetch tag list", error);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, startTime, endTime]);

  return tags;
}
