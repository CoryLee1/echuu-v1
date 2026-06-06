import { useEffect, useRef } from 'react';
import { registerSiteChromeActions, type SiteChromeActions } from '../lib/siteChromeActions';

/** 子页面注册顶栏 About / Profile 等行为（卸载时自动清除） */
export function useRegisterSiteChromeActions(actions: SiteChromeActions) {
  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  useEffect(() => {
    registerSiteChromeActions(actionsRef.current);
    return () => registerSiteChromeActions({});
  }, []);
}
