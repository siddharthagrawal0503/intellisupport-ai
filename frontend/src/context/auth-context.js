import { createContext } from "react";

// The context object lives in its own file so AuthContext.jsx only exports components
// (keeps Vite's fast refresh working).
export const AuthContext = createContext(null);
