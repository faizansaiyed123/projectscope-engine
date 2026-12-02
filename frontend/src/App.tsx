import { useEffect, useState } from "react";
import { getHealthStatus } from "./services/health";

type ApiState = "checking" | "connected" | "unavailable";

const statusLabels: Record<ApiState, string> = {
  checking: "Checking backend connection",
  connected: "Backend connected",
  unavailable: "Backend unavailable",
};

function App() {
  const [apiState, setApiState] = useState<ApiState>("checking");

  useEffect(() => {
    const controller = new AbortController();

    getHealthStatus(controller.signal)
      .then(() => setApiState("connected"))
      .catch(() => {
        if (!controller.signal.aborted) {
          setApiState("unavailable");
        }
      });

    return () => controller.abort();
  }, []);

  return (
    <main className="page-shell">
      <section className="status-panel" aria-labelledby="page-title">
        <p className="eyebrow">PROJECT DISCOVERY, MADE CLEARER</p>
        <div className="brand-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <h1 id="page-title">ProjectScope</h1>
        <p className="intro">
          A reusable project discovery engine for software companies, agencies,
          and product studios.
        </p>
        <div
          className={`connection-status connection-status--${apiState}`}
          role="status"
          aria-live="polite"
        >
          <span className="status-indicator" aria-hidden="true" />
          <span>{statusLabels[apiState]}</span>
        </div>
        <p className="footnote">
          The foundation is in place. Discovery capabilities are being built
          incrementally.
        </p>
      </section>
    </main>
  );
}

export default App;
