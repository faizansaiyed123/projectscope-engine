import { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import App from "./App";
import styles from "./styles.css?inline";

const widgetStyles = `
  :host {
    display: block;
    width: 100%;
    min-width: 320px;
    color: #172033;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: #f4f6fa;
  }

  .projectscope-widget-root {
    width: 100%;
    min-height: 720px;
    --ink: #182239;
    --muted: #748097;
    --line: #e8ebf1;
    --accent: #536fe4;
    --accent-dark: #405bc9;
    --surface: #ffffff;
  }

  .projectscope-widget-root .app-shell {
    min-height: 720px;
  }

  ${styles}
`;

class ProjectScopeWidget extends HTMLElement {
  static get observedAttributes(): string[] {
    return ["config-id", "api-base-url"];
  }

  private reactRoot: Root | null = null;
  private mountNode: HTMLDivElement | null = null;

  connectedCallback(): void {
    const shadowRoot = this.shadowRoot ?? this.attachShadow({ mode: "open" });

    if (!this.mountNode) {
      const style = document.createElement("style");
      style.textContent = widgetStyles;

      this.mountNode = document.createElement("div");
      this.mountNode.className = "projectscope-widget-root";

      shadowRoot.append(style, this.mountNode);
      this.reactRoot = createRoot(this.mountNode);
    }

    this.renderWidget();
  }

  disconnectedCallback(): void {
    this.reactRoot?.unmount();
    this.reactRoot = null;
    this.mountNode = null;
  }

  attributeChangedCallback(): void {
    if (this.isConnected && this.reactRoot) {
      this.renderWidget();
    }
  }

  private renderWidget(): void {
    if (!this.reactRoot) {
      return;
    }

    const configurationId = this.getAttribute("config-id") || "cynbit";
    const apiBaseUrl = this.getAttribute("api-base-url") || undefined;

    this.reactRoot.render(
      <StrictMode>
        <App
          configurationId={configurationId}
          apiBaseUrl={apiBaseUrl}
        />
      </StrictMode>,
    );
  }
}

if (!customElements.get("projectscope-widget")) {
  customElements.define("projectscope-widget", ProjectScopeWidget);
}
