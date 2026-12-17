/**
 * dsh-sidebar-keep：在设置里挑要收进「更多」的面板，之后每次加载自动取消固定。
 *
 * 默认什么都没设（没预设任何插件），所以装上去不会动别人的侧边栏。
 * 规则只在「侧边栏保留」设置页里改。
 */
window.__ModuleLoader__.load({
  id: 'dsh-sidebar-keep',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback } = React;

    const PREFIX_ZH = '从侧边栏取消固定';
    const PREFIX_EN = 'Unpin ';
    const SUFFIX_EN = ' from sidebar';
    const STATE_KEY = 'dsh-sidebar-keep:state';

    const ZH = (() => {
      try {
        return (navigator.language || '').toLowerCase().startsWith('zh');
      } catch (error) {
        return false;
      }
    })();
    const text = (zh, en) => (ZH ? zh : en);

    function readState() {
      try {
        const raw = window.localStorage.getItem(STATE_KEY);
        if (raw) {
          const value = JSON.parse(raw);
          if (value && typeof value === 'object') {
            return {
              unpin: Array.isArray(value.unpin) ? value.unpin.filter((x) => typeof x === 'string') : [],
              known: Array.isArray(value.known) ? value.known.filter((x) => typeof x === 'string') : []
            };
          }
        }
      } catch (error) {}
      return { unpin: [], known: [] };
    }

    function writeState(state) {
      try {
        window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
      } catch (error) {}
    }

    function panelName(button) {
      const aria = button.getAttribute('aria-label') || '';
      if (aria.startsWith(PREFIX_ZH)) return aria.slice(PREFIX_ZH.length).trim();
      if (aria.startsWith(PREFIX_EN) && aria.endsWith(SUFFIX_EN)) {
        return aria.slice(PREFIX_EN.length, -SUFFIX_EN.length).trim();
      }
      return null;
    }

    function scanKnown() {
      const names = new Set();
      if (typeof document === 'undefined') return [];
      for (const button of document.querySelectorAll('button[aria-label]')) {
        const name = panelName(button);
        if (name) names.add(name);
      }
      return Array.from(names);
    }

    function rememberKnown() {
      const state = readState();
      const merged = Array.from(new Set([...state.known, ...scanKnown()]));
      if (merged.length !== state.known.length) {
        state.known = merged;
        writeState(state);
      }
      return state;
    }

    function sweepNow() {
      if (typeof document === 'undefined' || !document.body) return;
      const state = readState();
      const unpin = new Set(state.unpin);
      if (!unpin.size) return;
      const seen = new Set();
      for (const button of document.querySelectorAll('button[aria-label]')) {
        const name = panelName(button);
        if (!name || !unpin.has(name) || seen.has(name)) continue;
        seen.add(name);
        button.click();
      }
    }

    function SettingsPanel() {
      const [known, setKnown] = useState(() => readState().known);
      const [unpin, setUnpin] = useState(() => new Set(readState().unpin));
      const [saved, setSaved] = useState('');

      useEffect(() => {
        const state = rememberKnown();
        setKnown(state.known);
        setUnpin(new Set(state.unpin));
      }, []);

      const toggle = useCallback((name, keep) => {
        setUnpin((previous) => {
          const next = new Set(previous);
          if (keep) next.delete(name);
          else next.add(name);
          return next;
        });
        setSaved('');
      }, []);

      const save = useCallback(() => {
        const state = readState();
        writeState({ unpin: Array.from(unpin), known: state.known.length ? state.known : known });
        sweepNow();
        setSaved(text('已保存，立即生效', 'Saved'));
      }, [unpin, known]);

      const rowStyle = {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 12px', border: '1px solid rgba(127,127,127,.25)', borderRadius: 8,
        marginBottom: 8
      };
      const checkboxStyle = { width: 16, height: 16, accentColor: 'var(--dsh-accent, #5b9cf5)' };

      return h('div', { style: { padding: '4px 2px', maxWidth: 640 } },
        h('h2', { style: { margin: '0 0 6px', fontSize: 18, fontWeight: 600 } },
          text('侧边栏保留', 'Sidebar keep')),
        h('p', { style: { margin: '0 0 14px', opacity: 0.7, fontSize: 13, lineHeight: 1.6 } },
          text(
            '勾选「留在侧边栏」的面板会固定在侧边栏，其余收进「更多」。保存后立刻生效，并在每次页面加载时自动应用。',
            'Checked panels stay pinned in the sidebar; the rest move into More. Changes apply immediately and on every page load.'
          )),
        known.length === 0
          ? h('p', { style: { opacity: 0.7, fontSize: 13 } },
              text('还没发现可取消固定的面板。打开一次侧边栏后再回来。', 'No sidebar panels found yet. Open the sidebar and come back.'))
          : h('div', null,
              known.map((name) => h('label', { key: name, style: rowStyle },
                h('span', { style: { fontSize: 13 } }, name),
                h('span', { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 } },
                  h('span', { style: { opacity: 0.7 } }, text('留在侧边栏', 'Keep in sidebar')),
                  h('input', {
                    type: 'checkbox',
                    style: checkboxStyle,
                    checked: !unpin.has(name),
                    onChange: (event) => toggle(name, event.target.checked)
                  })
                )
              ))
            ),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 } },
          h('button', {
            type: 'button',
            onClick: save,
            style: {
              padding: '6px 14px', borderRadius: 6, border: '1px solid rgba(127,127,127,.35)',
              background: 'transparent', color: 'inherit', fontSize: 13, cursor: 'pointer'
            }
          }, text('保存', 'Save')),
          saved ? h('span', { style: { fontSize: 12, opacity: 0.7 } }, saved) : null
        )
      );
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        // 1) 页面加载时自动把该收的面板收进「更多」，并记住见过的面板名
        ctx.effect(() => {
          let timer = null;
          const run = () => {
            rememberKnown();
            sweepNow();
          };
          const schedule = () => {
            if (timer) return;
            timer = window.setTimeout(() => {
              timer = null;
              run();
            }, 80);
          };
          const observer = new MutationObserver(schedule);
          if (document.body) observer.observe(document.body, { childList: true, subtree: true });
          run();
          return () => {
            observer.disconnect();
            if (timer) window.clearTimeout(timer);
          };
        }, 'dsh-sidebar-keep: sweep');

        // 2) 设置页入口（设置左侧导航 + 插件页里都会出现）
        const slots = (typeof ctx.get === 'function' ? ctx.get('slots') : undefined) || ctx.slots;
        if (!slots) return;
        slots.inject('settings.section', () =>
          slots.register(
            {
              name: 'settings.section',
              id: 'sidebar-keep',
              order: 40,
              label: text('侧边栏保留', 'Sidebar keep')
            },
            () => h(SettingsPanel)
          )
        );
      }
    };
  }
});
