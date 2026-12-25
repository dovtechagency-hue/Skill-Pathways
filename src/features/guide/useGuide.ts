import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import type { GuideChapter } from "../../lib/guideTypes";

/** Published chapters, in order. Participants and the admin both see only published ones here. */
export function usePublishedChapters() {
  const [chapters, setChapters] = useState<GuideChapter[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    supabase
      .from("guide_chapters")
      .select("*")
      .eq("published", true)
      .order("position")
      .then(({ data, error: e }) => {
        if (!active) return;
        if (e) setError(true);
        else setChapters((data ?? []) as GuideChapter[]);
      });
    return () => {
      active = false;
    };
  }, []);
  return { chapters, error };
}

let cache: boolean | null = null;

/** True when at least one chapter is published. Used to show the Guide link. */
export function useGuideAvailable(): boolean {
  const [has, setHas] = useState<boolean>(cache ?? false);
  useEffect(() => {
    let active = true;
    supabase
      .from("guide_chapters")
      .select("id")
      .eq("published", true)
      .limit(1)
      .then(({ data }) => {
        if (!active) return;
        cache = (data ?? []).length > 0;
        setHas(cache);
      });
    return () => {
      active = false;
    };
  }, []);
  return has;
}

export function resetGuideCache() {
  cache = null;
}
