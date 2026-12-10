import { useEffect } from "react";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

/**
 * Traps keyboard focus inside `ref` element while active.
 * Restores focus to the previously focused element on cleanup.
 */
export function useFocusTrap(ref, active = true) {
  useEffect(() => {
    if (!active || !ref.current) return;

    const container = ref.current;
    const previouslyFocused = document.activeElement;

    // Focus first focusable element inside the container
    const focusable = Array.from(container.querySelectorAll(FOCUSABLE));
    if (focusable.length) focusable[0].focus();

    const handleKeyDown = (e) => {
      if (e.key !== "Tab") return;
      const elements = Array.from(container.querySelectorAll(FOCUSABLE));
      if (!elements.length) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };

    const handleEscape = (e) => {
      if (e.key === "Escape") {
        // Bubble up — let the dialog's own onClose handle it
        container.dispatchEvent(new CustomEvent("focustrap-escape", { bubbles: true }));
      }
    };

    container.addEventListener("keydown", handleKeyDown);
    container.addEventListener("keydown", handleEscape);

    return () => {
      container.removeEventListener("keydown", handleKeyDown);
      container.removeEventListener("keydown", handleEscape);
      // Restore focus to the element that opened the dialog
      if (previouslyFocused && typeof previouslyFocused.focus === "function") {
        previouslyFocused.focus();
      }
    };
  }, [ref, active]);
}
