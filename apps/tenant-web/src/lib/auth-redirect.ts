// Global 401 redirect utility — sends the browser to /login when a request
// comes back unauthorized and no silent refresh succeeds.

let isRedirecting = false;

export function redirectToLogin() {
  if (isRedirecting) return;
  isRedirecting = true;

  if (typeof window !== "undefined") {
    // Clear any persisted auth flag before bouncing to login.
    localStorage.removeItem("orbitahr-auth");
    window.location.href = "/login";
  }

  setTimeout(() => {
    isRedirecting = false;
  }, 1000);
}

export function resetRedirectFlag() {
  isRedirecting = false;
}
