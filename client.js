/**
 * dsh-sidebar-keep：页面加载后，把左侧栏里不在白名单里的面板自动点「取消固定」，
 * 让它们落到「更多」菜单里（不是不加载）。
 *
 * 白名单默认：插件市场 / B站鱼塘 / Aurabot / 记忆星图。
 * 想自己改：localStorage 里 `dsh-sidebar-keep:keep` 存一个 JSON 数组（面板名）。
 * 「插件」是固定项，没有取消固定按钮，这里不会碰它。
 */
window.__ModuleLoader__.load({
  id: 'dsh-sidebar-keep',
  factory(require) {
    const PREFIX_ZH = '从侧边栏取消固定';
    const PREFIX_EN = 'Unpin ';
    const SUFFIX_EN = ' from sidebar';
    const STORAGE_KEY = 'dsh-sidebar-keep:keep';
    const DEFAULT_KEEP = ['插件市场', 'B站鱼塘', 'Aurabot', '记忆星图'];

    function keepList() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const value = JSON.parse(raw);
          if (Array.isArray(value)) return value;
        }
      } catch (error) {}
      return DEFAULT_KEEP;
    }

    function labelOf(button) {
      const aria = button.getAttribute('aria-label') || '';
      if (aria.startsWith(PREFIX_ZH)) return aria.slice(PREFIX_ZH.length).trim();
      if (aria.startsWith(PREFIX_EN) && aria.endsWith(SUFFIX_EN)) {
        return aria.slice(PREFIX_EN.length, -SUFFIX_EN.length).trim();
      }
      return null;
    }

    return {
      inject: [],
      apply(ctx) {
        ctx.effect(() => {
          const keep = new Set(keepList());
          const done = new Set();
          const sweep = () => {
            if (!document.body) return;
            for (const button of document.querySelectorAll('button[aria-label]')) {
              const label = labelOf(button);
              if (!label || keep.has(label) || done.has(label)) continue;
              done.add(label);
              button.click();
            }
          };
          const observer = new MutationObserver(sweep);
          observer.observe(document.body, { childList: true, subtree: true });
          sweep();
          return () => observer.disconnect();
        });
      }
    };
  }
});
