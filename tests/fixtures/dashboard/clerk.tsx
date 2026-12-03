export function useOrganization() {
  return { organization: { id: "org_fixture", name: "Studio North" } };
}

export function useUser() {
  return { user: { id: "user_fixture" } };
}

export function useAuth() {
  return { getToken: async () => "isolated-browser-test-token" };
}

export function OrganizationSwitcher() {
  return <span className="fs-button fs-secondary">Studio North</span>;
}

export function UserButton() {
  return <span className="brand-mark" aria-label="Test user">JD</span>;
}
