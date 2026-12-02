"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, Heart, MessageCircle, Share2 } from "lucide-react";

export function ClubEngagement({
  clubId,
  clubName,
  signedIn,
  initialLiked,
  initialLikes,
  initialComments,
  initialShares,
  initialViewers,
}: {
  clubId: string;
  clubName: string;
  signedIn: boolean;
  initialLiked: boolean;
  initialLikes: number;
  initialComments: number;
  initialShares: number;
  initialViewers: number;
}) {
  const [liked, setLiked] = useState(initialLiked);
  const [likes, setLikes] = useState(initialLikes);
  const [comments, setComments] = useState(initialComments);
  const [shares, setShares] = useState(initialShares);
  const [viewers, setViewers] = useState(initialViewers);
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  useEffect(() => {
    let key = localStorage.getItem("ziyawa-viewer-key");
    if (!key) {
      key = typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem("ziyawa-viewer-key", key);
    }
    fetch(`/api/clubs/${clubId}/view`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ viewerKey: key }),
    })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        if (result?.viewers !== undefined) setViewers(result.viewers);
      })
      .catch(() => undefined);
  }, [clubId]);

  useEffect(() => {
    const onComment = () => setComments((value) => value + 1);
    window.addEventListener("ziyawa:comment-added", onComment);
    return () => window.removeEventListener("ziyawa:comment-added", onComment);
  }, []);

  function toggleLike() {
    if (!signedIn) {
      router.push(`/login?next=/clubs/${clubId}`);
      return;
    }
    startTransition(async () => {
      const res = await fetch(`/api/clubs/${clubId}/favorite`, { method: liked ? "DELETE" : "POST" });
      if (res.ok) {
        setLiked(!liked);
        setLikes((value) => liked ? Math.max(0, value - 1) : value + 1);
        router.refresh();
      }
    });
  }

  async function share(platform: string, url: string) {
    const res = await fetch(`/api/clubs/${clubId}/share`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform }),
    });
    const result = await res.json();
    if (res.ok) setShares(result.shares);
  }

  function openSocial(url: string, platform: string) {
    void share(platform, url);
    window.open(url, "_blank", "noopener,noreferrer,width=720,height=520");
  }

  async function copyLink() {
    const url = window.location.href;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    await share("copy", url);
    window.setTimeout(() => setCopied(false), 1600);
  }

  async function nativeShare() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: clubName, url });
        await share("native", url);
      } catch {
        // User cancelled the native share sheet.
      }
    } else {
      setShareOpen(true);
    }
  }

  const url = typeof window === "undefined" ? "" : window.location.href;
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(`${clubName} on Ziyawa`);

  return (
    <div className="club-engagement">
      <span className="club-engagement-stat"><Eye aria-hidden /><strong>{viewers}</strong><span>viewers</span></span>
      <button type="button" className={liked ? "club-engagement-stat is-liked" : "club-engagement-stat"} onClick={toggleLike} disabled={pending}>
        <Heart aria-hidden /><strong>{likes}</strong><span>{likes === 1 ? "like" : "likes"}</span>
      </button>
      <a className="club-engagement-stat" href="#comments">
        <MessageCircle aria-hidden /><strong>{comments}</strong><span>{comments === 1 ? "comment" : "comments"}</span>
      </a>
      <div className="club-share-wrap">
        <button type="button" className="club-engagement-stat" onClick={nativeShare} aria-expanded={shareOpen}>
          <Share2 aria-hidden /><strong>{shares}</strong><span>share</span>
        </button>
        {shareOpen && (
          <div className="club-share-menu" role="menu">
            <button type="button" role="menuitem" onClick={() => openSocial(`https://wa.me/?text=${encodedTitle}%20${encodedUrl}`, "whatsapp")}>WhatsApp</button>
            <button type="button" role="menuitem" onClick={() => openSocial(`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`, "facebook")}>Facebook</button>
            <button type="button" role="menuitem" onClick={() => openSocial(`https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`, "x")}>X / Twitter</button>
            <button type="button" role="menuitem" onClick={() => openSocial(`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`, "linkedin")}>LinkedIn</button>
            <button type="button" role="menuitem" onClick={copyLink}>{copied ? "Copied!" : "Copy link"}</button>
          </div>
        )}
      </div>
    </div>
  );
}
