import api from "./api";

export async function registerDriver({ fullName, email, phone, password }) {
  const { data } = await api.post("/api/auth/register", {
    full_name: fullName,
    email,
    phone,
    password,
  });
  return data;
}

export async function loginDriver({ email, password, rememberMe }) {
  const { data } = await api.post("/api/auth/login", {
    email,
    password,
    remember_me: rememberMe,
  });
  return data; // { expires_in, driver }; the token itself arrives as an httpOnly cookie
}

export async function logoutDriver() {
  await api.post("/api/auth/logout"); // the server clears the cookie
}

export async function fetchCurrentDriver() {
  const { data } = await api.get("/api/auth/me");
  return data;
}