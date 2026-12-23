"use client";

import { useEffect, useRef, useState } from "react";

export const SECTIONS = [
  { id: "tra-tu", label: "Tra từ" },
  { id: "on-tap", label: "Ôn hôm nay" },
  { id: "danh-sach", label: "Danh sách từ" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];

const FLASH_MS = 1600;
const CLICK_LOCK_MS = 1500;

/** Làm phần vừa chuyển tới nháy viền xanh để mắt dễ bắt. */
function flash(el: HTMLElement) {
  el.classList.remove("nav-flash");
  void el.offsetWidth; // khởi động lại animation nếu bấm liên tục
  el.classList.add("nav-flash");
  window.setTimeout(() => el.classList.remove("nav-flash"), FLASH_MS);
}

/**
 * Phần đang xem = phần nằm trên "dòng đọc" (khoảng 1/3 màn hình, dưới thanh menu).
 * Nếu hai phần cùng nằm trên dòng đó (hai cột ở màn hình rộng), lấy phần đang hiện nhiều hơn.
 * Đúng cả khi các phần nằm cạnh nhau lẫn xếp chồng (điện thoại).
 */
function sectionInView(): SectionId {
  if (window.scrollY < 8) return SECTIONS[0].id; // ở đầu trang luôn là "Tra từ"
  const headerBottom = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
  const viewBottom = window.innerHeight;
  // cuộn tới cuối trang: phần thấp nhất mới là phần đang đọc
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  const readingLine = atBottom ? viewBottom - 1 : headerBottom + (viewBottom - headerBottom) * 0.33;

  let onLine: { id: SectionId; px: number } | null = null;
  let mostVisible: { id: SectionId; px: number } | null = null;
  for (const s of SECTIONS) {
    const r = document.getElementById(s.id)?.getBoundingClientRect();
    if (!r) continue;
    const px = Math.max(0, Math.min(r.bottom, viewBottom) - Math.max(r.top, headerBottom));
    if (r.top <= readingLine && r.bottom > readingLine && (!onLine || px > onLine.px)) onLine = { id: s.id, px };
    if (!mostVisible || px > mostVisible.px) mostVisible = { id: s.id, px };
  }
  return (onLine ?? mostVisible)?.id ?? SECTIONS[0].id;
}

export function useSectionNav() {
  const [active, setActive] = useState<SectionId>(SECTIONS[0].id);
  // vừa bấm tab: giữ tab đó, không để việc trang tự trượt làm đổi tab
  const clickLock = useRef(false);
  const lockTimer = useRef(0);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!clickLock.current) setActive(sectionInView());
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // bạn tự cuộn (chuột, cảm ứng): bỏ khóa, tab lại đi theo trang
    const onUserScroll = () => {
      clickLock.current = false;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("wheel", onUserScroll, { passive: true });
    window.addEventListener("touchstart", onUserScroll, { passive: true });
    frame = requestAnimationFrame(update); // tab đúng ngay lúc mở trang

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("wheel", onUserScroll);
      window.removeEventListener("touchstart", onUserScroll);
    };
  }, []);

  function goTo(id: SectionId) {
    const el = document.getElementById(id);
    if (!el) return;
    setActive(id);
    clickLock.current = true;
    window.clearTimeout(lockTimer.current);
    lockTimer.current = window.setTimeout(() => {
      clickLock.current = false;
    }, CLICK_LOCK_MS);

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
    flash(el);
    // chuyển focus theo để dùng bàn phím / trình đọc màn hình cũng đi đúng chỗ
    const target = id === "tra-tu" ? document.getElementById("q") : el;
    target?.focus({ preventScroll: true });
  }

  return { active, goTo };
}
