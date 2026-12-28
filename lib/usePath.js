"use client";

// The page's address. Next's own answer, but for one case: when the server makes the lobby again (it does every hour), it
// is told "/index", and what it then writes doesn't match what the browser expects.
import { usePathname } from "next/navigation";

export const usePath = () => {
  const path = usePathname();
  return path === "/index" ? "/" : path;
};
