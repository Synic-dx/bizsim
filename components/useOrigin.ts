"use client";

import { useEffect, useState } from "react";

/** window.location.origin, read after mount so server and client render the same HTML. */
export function useOrigin() {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  return origin;
}
