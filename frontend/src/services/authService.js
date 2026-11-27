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
  return data; // { access_token, expires_in, driver }
}

export async function fetchCurrentDriver() {
  const { data } = await api.get("/api/auth/me");
  return data;
}