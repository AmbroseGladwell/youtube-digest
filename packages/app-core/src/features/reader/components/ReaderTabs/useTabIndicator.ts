import { useLayoutEffect, useMemo, useRef, useState, type RefCallback } from "react";

export interface TabIndicator<Tab extends string> {
  tabRef: Record<Tab, RefCallback<HTMLButtonElement>>;
  offset: number;
  width: number;
}

// Labels differ in length, so the travelling indicator is measured off the buttons, not divided out.
export const useTabIndicator = <Tab extends string>(active: Tab, tabs: readonly Tab[]): TabIndicator<Tab> => {
  const buttons = useRef(new Map<Tab, HTMLButtonElement>());
  const [bounds, setBounds] = useState({ offset: 0, width: 0 });
  const tabKey = tabs.join("\n");

  const tabRef = useMemo(() => {
    const refs = {} as Record<Tab, RefCallback<HTMLButtonElement>>;
    for (const tab of tabs) {
      refs[tab] = (element) => {
        if (element) {
          buttons.current.set(tab, element);
        } else {
          buttons.current.delete(tab);
        }
      };
    }
    return refs;
  }, [tabKey]);

  useLayoutEffect(() => {
    const measure = () => {
      const element = buttons.current.get(active);
      setBounds(element ? { offset: element.offsetLeft, width: element.offsetWidth } : { offset: 0, width: 0 });
    };

    measure();
    const observer = new ResizeObserver(measure);
    for (const element of buttons.current.values()) {
      observer.observe(element);
    }
    return () => observer.disconnect();
  }, [active]);

  return { tabRef, offset: bounds.offset, width: bounds.width };
};
