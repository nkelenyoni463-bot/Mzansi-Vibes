"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageCircle, Send } from "lucide-react";

type Comment = {
  id: string;
  author_name: string;
  body: string;
  created_at: string;
};

export function ClubComments({
  clubId,
  signedIn,
  initialComments,
}: {
  clubId: string;
  signedIn: boolean;
  initialComments: Comment[];
}) {
  const [comments, setComments] = useState(initialComments);
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/clubs/${clubId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Could not post your comment.");
      setComments((value) => [result.comment, ...value]);
      setBody("");
      window.dispatchEvent(new Event("ziyawa:comment-added"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not post your comment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="club-comments">
      {signedIn ? (
        <form className="club-comment-form" onSubmit={submit}>
          <label htmlFor={`comment-${clubId}`}>Add a comment</label>
          <div>
            <textarea
              id={`comment-${clubId}`}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Share your experience..."
            />
            <button type="submit" disabled={saving || !body.trim()} aria-label="Post comment">
              <Send aria-hidden />
            </button>
          </div>
          {error && <p className="auth-error" role="alert">{error}</p>}
        </form>
      ) : (
        <p className="club-comments-signin">
          <Link href={`/login?next=/clubs/${clubId}`}>Sign in</Link> to join the conversation.
        </p>
      )}
      <div className="club-comment-list">
        {comments.length === 0 ? (
          <p className="club-comments-empty"><MessageCircle aria-hidden /> Be the first to leave a comment.</p>
        ) : comments.map((comment) => (
          <article key={comment.id} className="club-comment">
            <div className="club-comment-avatar">{comment.author_name.slice(0, 1).toUpperCase()}</div>
            <div>
              <div className="club-comment-meta">
                <strong>{comment.author_name}</strong>
                <time dateTime={comment.created_at}>
                  {new Date(comment.created_at).toLocaleDateString("en-ZA", {
                    day: "numeric",
                    month: "short",
                  })}
                </time>
              </div>
              <p>{comment.body}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
