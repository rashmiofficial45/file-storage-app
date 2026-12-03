export function useAuth() {
  return {
    isLoaded: true,
    orgId: "org_fixture",
    userId: "user_fixture",
    getToken: async () => "isolated-browser-test-token",
  };
}

export function OrganizationSwitcher() {
  return <span className="fs-button fs-secondary">Studio North</span>;
}

export function UserButton() {
  return <span className="brand-mark" aria-label="Test user">JD</span>;
}
