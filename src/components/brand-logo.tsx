import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BrandMark } from "@/components/brand";

const cache = new Map<string, string>();

export function useLogoUrl(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(path ? cache.get(path) ?? null : null);
  useEffect(() => {
    if (!path) { setUrl(null); return; }
    const hit = cache.get(path);
    if (hit) { setUrl(hit); return; }
    let off = false;
    supabase.storage.from("branding").createSignedUrl(path, 60 * 60 * 12).then(({ data }) => {
      if (data?.signedUrl) { cache.set(path, data.signedUrl); if (!off) setUrl(data.signedUrl); }
    });
    return () => { off = true; };
  }, [path]);
  return url;
}

export function BrandLogo({ path, className = "size-9" }: { path: string | null | undefined; className?: string }) {
  const url = useLogoUrl(path);
  if (url) return <img src={url} alt="" className={`object-contain ${className}`} />;
  return <BrandMark className={className} />;
}
