import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function renderSwaggerHtml(): string {
  return `<!doctype html>
<html lang="en" style="background:#0b0907;color:#f7f1e8;color-scheme:dark">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="dark" />
    <title>The House — OpenAPI / Swagger UI</title>
    <style>
      :root {
        color-scheme: dark;
      }
      html, body {
        margin: 0;
        padding: 0;
        background: #0b0907;
        color: #f7f1e8;
        font-family: Inter, system-ui, -apple-system, sans-serif;
      }
    </style>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui.css" crossorigin="anonymous" />
    <style>
      .house-sw-bar {
        position: sticky;
        top: 0;
        z-index: 20;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 24px;
        background: rgba(18, 14, 11, 0.92);
        backdrop-filter: blur(12px);
        border-bottom: 1px solid rgba(241, 218, 201, 0.16);
      }
      .house-sw-brand {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        font-weight: 700;
        font-size: 15px;
        color: #f7f1e8;
        text-decoration: none;
      }
      .house-sw-badge {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        padding: 3px 9px;
        border-radius: 999px;
        color: #ff9640;
        border: 1px solid rgba(255, 150, 64, 0.4);
        background: rgba(255, 150, 64, 0.12);
      }
      .house-sw-links {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .house-sw-links a {
        color: #e6d7c7;
        text-decoration: none;
        font-size: 13px;
        padding: 6px 12px;
        border-radius: 999px;
        border: 1px solid rgba(241, 218, 201, 0.18);
        background: rgba(255, 255, 255, 0.03);
      }
      .house-sw-links a:hover {
        color: #fff;
        border-color: rgba(255, 150, 64, 0.55);
      }
      .house-sw-links a.primary {
        color: #16100a;
        background: #ff9640;
        border-color: #ff9640;
        font-weight: 600;
      }
      #swagger-ui {
        max-width: 1240px;
        margin: 0 auto;
        padding: 20px 24px 64px;
      }
      .swagger-ui, .swagger-ui .info .title, .swagger-ui .opblock-tag,
      .swagger-ui .opblock .opblock-summary-path,
      .swagger-ui .opblock .opblock-summary-description,
      .swagger-ui .tab li, .swagger-ui label, .swagger-ui table thead tr td,
      .swagger-ui table thead tr th, .swagger-ui .parameter__name,
      .swagger-ui .response-col_status, .swagger-ui .response-col_description,
      .swagger-ui .model-title, .swagger-ui .prop-name {
        color: #f2e8dc !important;
      }
      .swagger-ui .info p, .swagger-ui .info li, .swagger-ui .markdown p,
      .swagger-ui .opblock-description-wrapper p, .swagger-ui .parameter__type {
        color: #c9b8a6 !important;
      }
      .swagger-ui .scheme-container, .swagger-ui .opblock-section-header {
        background: #14100d !important;
        box-shadow: none !important;
        border-color: rgba(241, 218, 201, 0.14) !important;
      }
      .swagger-ui .opblock {
        background: rgba(22, 17, 14, 0.9) !important;
        border-color: rgba(241, 218, 201, 0.16) !important;
      }
      .swagger-ui input[type="text"], .swagger-ui textarea, .swagger-ui select {
        background: #0d0a08 !important;
        color: #f7f1e8 !important;
        border-color: rgba(241, 218, 201, 0.24) !important;
      }
      .swagger-ui .topbar { display: none !important; }
    </style>
  </head>
  <body>
    <header class="house-sw-bar">
      <div style="display:flex;align-items:center;gap:10px;">
        <a class="house-sw-brand" href="/">The House<span style="color:#ff9640">.</span></a>
        <span class="house-sw-badge">OpenAPI 3.0.3 · Swagger UI</span>
      </div>
      <nav class="house-sw-links" aria-label="Documentation links">
        <a href="/docs">← Documentation</a>
        <a href="/api/docs/json">OpenAPI JSON</a>
        <a href="/sdk-mcp">SDK / MCP</a>
        <a class="primary" href="/">Workspace</a>
      </nav>
    </header>
    <main id="swagger-ui">
      <noscript>
        <p style="padding:24px;">JavaScript is required for interactive Swagger UI. Download the machine-readable specification at <a href="/api/docs/json" style="color:#ff9640;">/api/docs/json</a>.</p>
      </noscript>
    </main>
    <script src="https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-bundle.js" crossorigin="anonymous"></script>
    <script>
      window.addEventListener("DOMContentLoaded", function () {
        if (typeof window.SwaggerUIBundle === "function") {
          window.SwaggerUIBundle({
            url: "/api/docs/json",
            dom_id: "#swagger-ui",
            deepLinking: true,
            docExpansion: "list",
            tryItOutEnabled: true,
            persistAuthorization: true
          });
        } else {
          document.getElementById("swagger-ui").innerHTML =
            '<div style="padding:24px;border:1px solid rgba(255,150,64,0.35);border-radius:12px;">Unable to load Swagger UI bundle from CDN. Open <a href="/api/docs/json" style="color:#ff9640;">/api/docs/json</a> directly.</div>';
        }
      });
    </script>
  </body>
</html>`;
}

export function GET() {
  return new NextResponse(renderSwaggerHtml(), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
