"use client";
import { useFormAction } from "@/lib/use-form-action";
import { useState } from "react";
import { submitReviewAction } from "@/app/(site)/pedido/actions";
import { Button } from "@/components/ui/button";
import { Textarea, Checkbox } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { GoogleReviewPrompt } from "./google-review-prompt";

export function ReviewForm({ token, googleReviewUrl, googleDirect = true }: { token: string; googleReviewUrl?: string; googleDirect?: boolean }) {
  const [state, action, pending] = useFormAction(submitReviewAction, null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  if (state?.ok)
    return (
      <>
        <Alert tone="success">{state.message}</Alert>
        {googleReviewUrl && <GoogleReviewPrompt url={googleReviewUrl} comment={comment.trim()} direct={googleDirect} />}
      </>
    );
  return (
    <form onSubmit={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="rating" value={rating} />
      <div role="radiogroup" aria-label="Nota" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} estrela${n > 1 ? "s" : ""}`} onClick={() => setRating(n)} className={cn("text-4xl transition-transform hover:scale-110", n <= rating ? "text-amber-500" : "text-ink-200")}>
            ★
          </button>
        ))}
      </div>
      <Textarea name="comment" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={600} placeholder="Conte como foi sua experiência (opcional)" rows={3} aria-label="Comentário" />
      <Checkbox name="showName" defaultChecked label="Exibir meu primeiro nome na avaliação" />
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Button type="submit" loading={pending} disabled={!rating}>
        Enviar avaliação
      </Button>
    </form>
  );
}
