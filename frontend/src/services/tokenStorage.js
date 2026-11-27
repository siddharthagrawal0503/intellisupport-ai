const KEY = "intellisupport_token";

// "Remember me" → localStorage (survives closing the browser).
// Otherwise → sessionStorage (cleared when the tab is closed).
export function saveToken(token, remember) {
  clearToken();
  (remember ? localStorage : sessionStorage).setItem(KEY, token);
}

export function getToken() {
  return localStorage.getItem(KEY) || sessionStorage.getItem(KEY);
}

export function clearToken() {
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
}