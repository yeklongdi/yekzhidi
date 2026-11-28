"use client";

import { IS_STATIC_DEMO } from "@/lib/base-path";
import { handleStaticDemoRequest } from "@/lib/static-demo-store";

export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  if (IS_STATIC_DEMO) {
    return handleStaticDemoRequest(input, init);
  }
  return fetch(input, init);
}
