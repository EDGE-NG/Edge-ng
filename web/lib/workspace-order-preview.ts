import "server-only";

export const WORKSPACE_ORDER_PREVIEW_PATH = "/app/workspace/order-preview";

export function isWorkspaceOrderPreviewEnabled() {
  return process.env.WORKSPACE_ORDER_PREVIEW === "1";
}
