import "server-only";
import { cache } from "react";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export const getReviewStats = cache(async () => {
  const [r] = await db
    .select({ count: sql<number>`count(*)::int`, avg: sql<number>`coalesce(avg(${schema.reviews.rating}), 0)::float` })
    .from(schema.reviews)
    .where(eq(schema.reviews.status, "approved"));
  return { count: Number(r?.count ?? 0), average: Number(r?.avg ?? 0) };
});

export async function getApprovedReviews(limit = 12, offset = 0) {
  return db
    .select({ id: schema.reviews.id, displayName: schema.reviews.displayName, rating: schema.reviews.rating, comment: schema.reviews.comment, reply: schema.reviews.reply, createdAt: schema.reviews.createdAt })
    .from(schema.reviews)
    .where(eq(schema.reviews.status, "approved"))
    .orderBy(desc(schema.reviews.createdAt))
    .limit(limit)
    .offset(offset);
}
