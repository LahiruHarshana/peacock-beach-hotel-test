/**
 * Synthetic e2e-only staff accounts (isolated peacock_beach_e2e). Not for production.
 */
export const E2E_ROLE_PASSWORD = "e2e-role-password-not-for-production-01";

export const E2E_EDITOR_EMAIL = "editor-role@peacock-e2e.invalid";
export const E2E_EDITOR_PASSWORD = E2E_ROLE_PASSWORD;
export const E2E_GUEST_RELATIONS_EMAIL = "guest-relations-role@peacock-e2e.invalid";
export const E2E_GUEST_RELATIONS_PASSWORD = E2E_ROLE_PASSWORD;
export const E2E_REVIEW_MODERATOR_EMAIL = "review-moderator-role@peacock-e2e.invalid";
export const E2E_REVIEW_MODERATOR_PASSWORD = E2E_ROLE_PASSWORD;

export const E2E_RESTAURANT_MANAGER_EMAIL = "restaurant-manager@peacock-e2e.invalid";
export const E2E_RESTAURANT_HOST_EMAIL = "restaurant-host@peacock-e2e.invalid";
export const E2E_RESTAURANT_KITCHEN_EMAIL = "restaurant-kitchen@peacock-e2e.invalid";
export const E2E_RESTAURANT_SERVICE_EMAIL = "restaurant-service@peacock-e2e.invalid";
export const E2E_RESTAURANT_ROLE_PASSWORD = E2E_ROLE_PASSWORD;

export function applyE2eRoleEnvDefaults() {
  process.env.E2E_EDITOR_EMAIL ??= E2E_EDITOR_EMAIL;
  process.env.E2E_EDITOR_PASSWORD ??= E2E_ROLE_PASSWORD;
  process.env.E2E_GUEST_RELATIONS_EMAIL ??= E2E_GUEST_RELATIONS_EMAIL;
  process.env.E2E_GUEST_RELATIONS_PASSWORD ??= E2E_ROLE_PASSWORD;
  process.env.E2E_REVIEW_MODERATOR_EMAIL ??= E2E_REVIEW_MODERATOR_EMAIL;
  process.env.E2E_REVIEW_MODERATOR_PASSWORD ??= E2E_ROLE_PASSWORD;
}