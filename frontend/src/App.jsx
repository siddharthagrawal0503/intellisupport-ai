import { useState } from "react";
import { loginDriver } from "./services/authService";
import { fetchDashboard } from "./services/dashboardService";
import { saveToken } from "./services/tokenStorage";

function App() {
  const [result, setResult] = useState("Not run yet");

  async function runTest(password) {
    setResult("Running...");
    try {
      const login = await loginDriver({ email: "sam@example.com", password, rememberMe: false });
      saveToken(login.access_token, false);
      const dash = await fetchDashboard();
      setResult(`✅ Logged in as ${login.driver.full_name}. Open tickets: ${dash.open_tickets}, conversations: ${dash.total_conversations}`);
    } catch (err) {
      setResult(`❌ ${err.status}: ${err.message}`);
    }
  }

  return (
    <div style={{ padding: 40, display: "grid", gap: 12, maxWidth: 520 }}>
      <h1>API layer test</h1>
      <button onClick={() => runTest("Passw0rd")}>Test correct password</button>
      <button onClick={() => runTest("wrong")}>Test wrong password</button>
      <p>{result}</p>
    </div>
  );
}

export default App;