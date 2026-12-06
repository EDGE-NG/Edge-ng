export const messages = {
  tradeSaved: "Trade saved to your journal.",
  readingChart: "Edge is reading your chart. This takes a few seconds.",
  saveRejected: "We could not save that. Try again.",
  saveFailed: "We could not save that. Check your connection and try again.",
  deletionCancelled: "Your account deletion was cancelled.",
  connectionRestored: "Connection restored. You can continue.",
  sessionExpired: "Your session expired. Sign in to continue.",
};

export function monthlyChecksUsed(used: number, limit: number) {
  return `You have used ${used} of ${limit} trade checks this month.`;
}
