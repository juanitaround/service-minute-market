import { useEffect, useState } from "react";
import { Shirt } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const cache = new Map<string, string>();

export function ArticleImage({ path, className = "" }: { path: string | null | undefined; className?: string }) {
  const [url, setUrl] = useState<string | null>(path ? cache.get(path) ?? null : null);
  useEffect(() => {
    if (!path) { setUrl(null); return; }
    const hit = cache.get(path);
    if (hit) { setUrl(hit); return; }
    let off = false;
    supabase.storage.from("article-images").createSignedUrl(path, 60 * 60 * 6).then(({ data }) => {
      if (data?.signedUrl) { cache.set(path, data.signedUrl); if (!off) setUrl(data.signedUrl); }
    });
    return () => { off = true; };
  }, [path]);
  if (url) return <img src={url} alt="" loading="lazy" className={`object-cover ${className}`} />;
  return <div className={`flex items-center justify-center bg-muted text-muted-foreground ${className}`}><Shirt className="size-1/2" /></div>;
}
