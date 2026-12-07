import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./app/App";
import "./styles/index.css";
import "@site-styles";
const root = document.getElementById("root")!;
const app = (
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
if (root.hasChildNodes()) hydrateRoot(root, app);
else createRoot(root).render(app);
