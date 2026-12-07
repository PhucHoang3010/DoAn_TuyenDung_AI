import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api.js";

// Gọi API khi mount / khi tham số đổi. Giữ dữ liệu cũ trong lúc tải lại (không nháy trang).
export function useApi(path, { query, enabled = true } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: enabled });
  const queryKey = JSON.stringify(query ?? {});
  const controllerRef = useRef(null);

  const load = useCallback(() => {
    if (!enabled || !path) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState((s) => ({ ...s, loading: true, error: null }));
    api(path, { query: JSON.parse(queryKey), signal: controller.signal })
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => {
        if (error.name !== "AbortError") setState((s) => ({ ...s, error, loading: false }));
      });
  }, [path, queryKey, enabled]);

  useEffect(() => {
    load();
    return () => controllerRef.current?.abort();
  }, [load]);

  return { ...state, reload: load, setData: (updater) => setState((s) => ({ ...s, data: updater(s.data) })) };
}

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · TalentMatch AI` : "TalentMatch AI — Tuyển dụng thông minh";
  }, [title]);
}
