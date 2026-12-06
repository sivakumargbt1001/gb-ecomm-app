import type {
  CreateReviewInput,
  MyReview,
  Review,
  ReviewEligibility,
  ReviewList,
  UpdateReviewInput,
} from "@geekbase-labs/shared-types";

import { apiFetch } from "./api-client";

export function listReviews(
  productId: string,
  query: { page: number; pageSize: number },
): Promise<ReviewList> {
  return apiFetch<ReviewList>(
    `/api/reviews/${encodeURIComponent(productId)}?page=${query.page}&pageSize=${query.pageSize}`,
  );
}

// Whether this shopper may review is the server's answer to give: it depends on
// their order history, which the public list deliberately says nothing about.
export function getReviewEligibility(
  productId: string,
): Promise<ReviewEligibility> {
  return apiFetch<ReviewEligibility>(
    `/api/reviews/${encodeURIComponent(productId)}/me`,
  );
}

export async function createReview(input: CreateReviewInput): Promise<Review> {
  const data = await apiFetch<{ review: Review }>("/api/reviews", {
    method: "POST",
    body: input,
  });
  return data.review;
}

export async function updateReview(
  reviewId: string,
  input: UpdateReviewInput,
): Promise<Review> {
  const data = await apiFetch<{ review: Review }>(
    `/api/reviews/${encodeURIComponent(reviewId)}`,
    { method: "PATCH", body: input },
  );
  return data.review;
}

// The signed-in shopper's own reviews, each with the product it was about.
export async function listMyReviews(): Promise<MyReview[]> {
  const data = await apiFetch<{ items: MyReview[] }>("/api/reviews/mine");
  return data.items;
}
