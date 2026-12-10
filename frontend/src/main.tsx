import "@fontsource-variable/fraunces";
import "@fontsource-variable/manrope";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { IdentityPage } from "./identity/IdentityPage";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <IdentityPage />
  </StrictMode>,
);
