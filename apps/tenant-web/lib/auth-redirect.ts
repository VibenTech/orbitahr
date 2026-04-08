// Global 401 redirect utility
// This utility handles automatic redirection to login page when API calls return 401

let isRedirecting = false;

export function redirectToLogin() {
  // Prevent multiple redirects
  if (isRedirecting) return;
  
  isRedirecting = true;
  
  // Only redirect if we're in the browser
  if (typeof window !== 'undefined') {
    // Clear any existing auth state
    localStorage.removeItem('worksyncpro-auth');
    
    // Redirect to login page
    window.location.href = '/login';
  }
  
  // Reset the flag after a short delay
  setTimeout(() => {
    isRedirecting = false;
  }, 1000);
}

export function resetRedirectFlag() {
  isRedirecting = false;
}
