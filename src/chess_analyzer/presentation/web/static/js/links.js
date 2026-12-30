// Addresses of saved reviews: "#review/12", or "#review/12/31" for one position.

export const reviewLink = (id, ply) => `#review/${id}${ply ? `/${ply}` : ""}`;

/** The review and position an address points to, or null. */
export function parseReviewLink(hash) {
  const match = /^#review\/(\d+)(?:\/(\d+))?$/.exec(hash);
  return match && { id: Number(match[1]), ply: Number(match[2] ?? 0) };
}
